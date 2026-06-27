# Nozel — Architecture Reference

A whole-system map of the Nozel codebase: data ingestion, compliance engine, retrieval-augmented copilot, payroll adapters, billing, and the UI surfaces that sit on top. Intended for engineers new to the project.

---

## 1. What Nozel Is

California-only payroll compliance SaaS. A user uploads a payroll CSV (or connects a payroll system through Merge.dev), Nozel runs the records through a hardcoded California Labor Code rules engine, packages the resulting violations as corrections in the user's payroll-system format, and exposes an LLM-powered copilot for legal questions and bulk-fix workflows.

The product is sold as Enterprise Pro, billed through Dodo Payments, gated by Clerk auth, with a Resend-driven monthly report cron.

---

## 2. Top-Level System Diagram

```mermaid
graph TB
    User([HR Manager / Owner])

    subgraph Frontend [app/ + components/]
        Dashboard[Dashboard / KPIs / Recent Checks]
        Upload[CSV Upload + Review Modal]
        Results[Results Surface + Violations Table]
        Chat[Compliance Copilot Chat]
        Settings[Settings / Notifications / Billing]
    end

    subgraph Backend [app/api/]
        UploadAPI[/upload + upload-batch/]
        AnalyzeAPI[/analyze/]
        ChatAPI[/chat/ + copilot/]
        CorrectionsAPI[/corrections/]
        MergeSync[/payroll/merge/sync/]
        CronAPI[/cron/monthly-report/]
        Webhooks[/webhooks/clerk + webhooks/dodo/]
    end

    subgraph Engine [lib/]
        Compliance[compliance/ — Rule Engine]
        Analyzer[compliance-analyzer.ts — 3-phase orchestrator]
        RAG[rag/ — Retrieval-Augmented Generation]
        Copilot[copilot/ — Intent parser, correction workflow]
        Adapters[payroll-adapters/ — Gusto / ADP / Rippling / QuickBooks]
        Merge[payroll-adapters/merge-input-adapter.ts]
    end

    subgraph External [External]
        MergeAPI[Merge.dev Unified HRIS API]
        OpenAI[OpenAI GPT-4o + Embeddings]
        Supabase[(Supabase Postgres + pgvector)]
        Resend[Resend Email]
        Dodo[Dodo Payments]
        Clerk[Clerk Auth]
    end

    User --> Frontend
    Frontend --> Backend
    UploadAPI --> Analyzer
    AnalyzeAPI --> Compliance
    MergeSync --> Merge
    Merge --> MergeAPI
    Merge --> Compliance
    Compliance --> Supabase
    ChatAPI --> RAG
    ChatAPI --> Copilot
    Copilot --> Compliance
    RAG --> OpenAI
    RAG --> Supabase
    ChatAPI --> OpenAI
    CorrectionsAPI --> Adapters
    CronAPI --> Resend
    Webhooks --> Dodo
    Webhooks --> Clerk
    Frontend --> Clerk
    Backend --> Clerk
```

---

## 3. Data Ingestion — Two Paths

### 3.1 CSV Upload (manual)

`components/csv-upload.tsx` is the gated entry point. The user drops a file, sees it staged in a card, and clicks **Upload file** before any server request fires.

```mermaid
sequenceDiagram
    participant U as User
    participant W as csv-upload.tsx
    participant P as lib/csv-parser.ts
    participant A as /api/upload
    participant E as Compliance Engine

    U->>W: Drop CSV
    W->>W: Stage in state, no server call
    U->>W: Click "Upload file"
    W->>P: parseCSV(file) — client-side
    alt Clean parse
        P-->>W: success
        W->>A: POST /api/upload (multipart)
        A->>E: Run rule engine synchronously
        E-->>A: ComplianceCheck + Violations[]
        A-->>W: { checkId }
        W-->>U: Fullscreen Nozel loader → router.push to /dashboard/results/[id]
    else Issues found
        P-->>W: { success: false, warnings, dataIssues }
        W->>A: POST /api/upload (creates tempUpload for recovery)
        A-->>W: { previewId }
        W-->>U: CSVMappingPreview modal opens
        U->>W: Edit cells / Run auto-fix / Apply mappings
        W->>A: POST /api/csv/confirm-upload
        A->>E: Run rule engine
        E-->>A: ComplianceCheck + Violations[]
        A-->>W: { checkId }
        W-->>U: → /dashboard/results/[id]
    end
```

**Why the gating matters:** Without it, the server round-trip starts on `drop` even for malformed files. The user stares at a 2–3 second spinner with no feedback that anything is happening. The gating + fullscreen Nozel logo (replacing the in-Card progress spinner) makes the upload feel deliberate and visible.

**Why two passes through /api/upload:** The first call exists only to create a `tempUpload` record so the user's in-progress edits survive a page refresh. The second call (`/api/csv/confirm-upload`) is what actually runs the engine. This separation lets the modal be a stateless "edit client-side, then ship the final blob" flow.

### 3.2 Merge.dev Sync (unified HRIS)

For users who don't want to export CSVs, Merge.dev offers a single OAuth-style hosted flow that connects ADP, Gusto, Rippling, QuickBooks, and 20+ other payroll systems.

```mermaid
sequenceDiagram
    participant U as User
    participant FE as components/sync-payroll-button.tsx
    participant MA as /api/auth/merge/link-token
    participant MD as Merge.dev Hosted Link
    participant EX as /api/auth/merge/exchange
    participant SY as /api/payroll/merge/sync
    participant MI as merge-input-adapter.ts
    participant E as Compliance Engine

    U->>FE: Click "Connect payroll"
    FE->>MA: POST (creates Merge Link Token)
    MA-->>FE: { linkToken }
    FE->>MD: Open hosted Link UI
    U->>MD: Select payroll system, OAuth flow
    MD-->>U: Redirect with publicToken
    U->>EX: POST publicToken
    EX->>MD: Exchange publicToken → accountToken
    EX->>Supabase: Encrypt + store accountToken
    U->>FE: Trigger sync
    FE->>SY: POST /api/payroll/merge/sync
    SY->>MI: Decrypt token, fetch employees/payroll-runs/earnings
    MI->>MD: GET /api/hris/v1/* (cursor pagination, 429 backoff)
    MI-->>SY: EmployeeRecord[] (canonical shape)
    SY->>E: Run rule engine
    E-->>SY: ComplianceCheck + Violations[]
    SY-->>FE: { checkId }
    FE-->>U: → /dashboard/results/[id]
```

**Defaults that matter:** When upstream Merge data omits `state` or `classification`, `merge-input-adapter.ts` defaults to `state: "CA"` and `classification: "non-exempt"`. Nozel is CA-only by design, so this is correct today — but it's a footgun for any future multi-state expansion and is called out in the code's doc comments.

---

## 4. Compliance Engine — `lib/compliance/`

The heart of the product. Rule-based, deterministic, self-aware of its own confidence ceiling.

### 4.1 Rule Interface

```ts
interface ComplianceRule {
  name: string;
  description: string;
  state: "CA";
  severity: ViolationSeverity; // critical | high | medium | low
  run(employee: EmployeeRecord): ViolationResult[];
  citations: LawCitation[];
  confidence: number; // 95–98 — the engine's self-assessed accuracy ceiling
}
```

The `confidence: 95–98` floor is a quiet act of engineering honesty. Most rule engines either claim 100% (false) or don't quantify confidence at all. Encoding the engine's own accuracy ceiling in the type signature tells every reader: "this is a rule, not an oracle."

### 4.2 Eight Rules

| Rule | Path | Notable Encodings |
|---|---|---|
| MinimumWage | `minimum-wage/` | CA state min wage 2024–2026 table, city-level table (LA, SF, San Jose, Berkeley, Emeryville, Santa Monica, Pasadena, Long Beach, Oakland, San Diego) |
| Overtime | `overtime/` | Daily 8 / Double 12 / Weekly 40, alternative workweek (4×10 / 3×12), fluctuating workweek detection (CA prohibits), 7th consecutive day |
| MealBreak | `meal-break/` | Brinker v. DLSE compliance — first meal by 5 hours, second by 10, auto-deduct prohibition |
| Paystub | `paystub/` | Labor Code §226 itemization requirements |
| WaitingTime | `waiting-time/` | Labor Code §201/202/203 final paycheck penalties |
| Classification | `classification/` | Exempt vs non-exempt thresholds, IWC wage order mapping by industry (manufacturing→1, tech→4, hospitality→5…) |
| Deductions | `deductions/` | Itemized deduction validation, minimum wage impact check |
| SickLeave | `sick-leave/` | Labor Code §245 accrual and usage |

### 4.3 Legal Constants — `shared/citations.ts`

The single source of truth for CA labor law facts. Putting these in one file (rather than scattered through each rule) is the right call — when the legislature passes a new minimum wage or the DLSE publishes a new opinion, there's exactly one file to update.

### 4.4 PAGA Exposure — `shared/penalties.ts`

Private Attorneys General Act calculation. Returns `totalExposure`, `lwdaShare` (75%), `employeeShare` (25%), `byViolationType`, with a 4-year statute of limitations. The PAGA formula is implemented: $100 first violation × pay periods, $200 subsequent.

---

## 5. Compliance Analyzer — `lib/compliance-analyzer.ts`

The three-phase orchestrator that ties the rule engine to a pattern cache.

```mermaid
graph LR
    A[Phase 0: Pattern Cache] --> B{95%+ match?}
    B -->|Yes| C[Use cached violations]
    B -->|No| D[Phase 1: Run rules engine]
    D --> E[SHA-256 employee fingerprint]
    D --> F[Combo detection]
    F --> G[Phase 3: Pattern learning]
    G --> H[(compliance_patterns table)]
```

**Why SHA-256 fingerprints:** Re-running analysis on the same employee after minor data tweaks (a raise, a schedule change) is essentially free — the heavy rules engine only fires for genuinely new patterns. This is the kind of caching that's expensive to retrofit; catching it at design time pays off forever.

**Combo detection:** Some violations only become severe in combination. Misclassification + overtime → `misclassification_with_overtime` (escalated severity). The system models this in code rather than letting it surface as two separate medium-severity items the user has to mentally combine.

**Progress reporting:** 2-second debounce, 5% threshold — the user sees real updates during long analyses instead of either a static spinner or a chatty progress bar that re-renders on every record.

---

## 6. RAG / Retrieval — `lib/rag/`

Retrieval-augmented generation for legal Q&A. The copilot uses this when answering questions about CA Labor Code.

```mermaid
graph LR
    Q[User question] --> ID[intent-detector.ts<br/>GPT-4o classify]
    ID -->|legal_explanation /<br/>violation_detail /<br/>fix_guidance| R[ca-retriever.ts]
    ID -->|product_help /<br/>generic_question| S[Skip retrieval]
    R --> E[OpenAI text-embedding-3-small]
    E --> V[(Supabase pgvector<br/>match_ca_law_chunks)]
    V --> T[Top 6 chunks]
    T --> G[GPT-4o completion<br/>with chunks + context]
```

**The corpus (`laws/california/`) is organized like a legal library:** `labor_code/` (510, 512, 226, 226.1, 226.2, 201, 202, 203, 515, 511, 1182.12, 245, 2698), `iwc_wage_orders/order_4/`, and `municipal_codes/` (Berkeley, Emeryville, Santa Monica, Pasadena, Long Beach, Los Angeles, San Francisco, San Jose). Each file has YAML frontmatter with a version stamp — the seeder uses this for idempotent re-embeddings.

**Why the intent router matters:** Casual user questions ("how do I invite my team?") skip the embedding + vector-search cost entirely. Only legal/violation/fix questions pay for retrieval. This routing is the difference between a cost-burner and a cost-efficient assistant.

**Where it's not as elegant:** The intent detector is an LLM call per chat with a small in-memory cache. The cache is process-local — it won't survive a serverless cold start and doesn't share across instances. Fine for now, will need rethinking at scale.

---

## 7. Copilot — `lib/copilot/`

The natural-language interface. Built on top of the compliance engine and RAG.

### 7.1 Intent Parser — `intent-parser.ts`

**Regex, not LLM.** Two maps (`STATE_MAPPING`, `VIOLATION_TYPE_MAPPING`) plus an action verb extractor (fix / show / generate_csv). Returns `ParsedIntent { type, state, violationType, action, confidence, rawCommand }`. 100-entry LRU cache.

In a year where every AI assistant uses an LLM for intent detection, going regex for the *parsing* step (which has a fixed schema — state, violation type, action) and reserving the LLM for *answer generation* is the right trade-off. Faster, cheaper, deterministic, testable. The 100-entry LRU cache is the cherry on top.

### 7.2 Violation Query — `violation-query.ts`

5-minute TTL cache. Filters by state (with city-name detection inside violation descriptions — clever), severity, violation type. Runs `calculateViolationAdjustment` per violation so the response can show financial impact.

### 7.3 Correction Workflow — `correction-workflow.ts`

Orchestrator. Transforms violations → corrections via `generateCorrectionsFromViolations` + `aggregateCorrections`. Persists to `copilot_actions` table. Returns lazy `generateCSV` / `generateEmails` functions.

The laziness is intentional: the API has a preview route (30s timeout) and a generate route (60s timeout). The orchestrator defers the heavy generation until the user actually clicks download, so the preview call stays cheap.

### 7.4 Email Templates — `email-templates.ts`

Per-employee `EmailTemplate[]` with subject `Payroll Correction Notice - ${monthYear}`. `generateEmailZip` packages them via JSZip with a 25MB `MAX_ZIP_BYTES` limit.

---

## 8. Payroll Adapters — `lib/payroll-adapters/`

The **adapter pattern** for converting canonical `PayrollCorrection[]` into destination-system CSVs.

### 8.1 The Five Output Adapters

| System | Shape | Notable |
|---|---|---|
| Gusto | Aggregated by employee, pivoted to Reg/OT/DT/Bonus/Adjustment columns | Pre-computed per-employee regular rate so OT rows don't accidentally overwrite the base |
| ADP | Row-per-correction | Employee IDs sanitized (commas stripped) |
| Rippling | Row-per-correction | Granular premium codes — `MEAL_PREM`, `SPLIT_PREM`, `REST_PREM`, `REPORT_PAY`, `SPREAD_PAY`, `ONCALL`, `CALLIN` |
| QuickBooks | Row-per-correction | Human-readable items with a Memo column for audit trail |
| Generic | Row-per-correction | Default schema for unknown systems |

### 8.2 Registry

`index.ts` hardcodes instances of all five adapters and exposes `getAdapter()`, `listAdapters()`, `isValidPayrollSystem()`. The UI (`components/download-corrections-button.tsx`) calls `listAdapters()` to render the system selector — the adapters are self-describing and tell the UI what columns they need.

### 8.3 Why the Adapters Aren't Symmetric

They don't share the same output shape — because the destination payroll systems genuinely have different schemas. Gusto's column-pivot is structurally different from ADP's row-per-correction. The choice to model that difference in code (rather than force one canonical CSV that loses information) is the right call.

### 8.4 The Input Side — `merge-input-adapter.ts`

The inverse direction. Talks to Merge.dev's unified HRIS API at `https://api.merge.dev/api/hris/v1`. Exponential-backoff for 429 rate limits, cursor pagination, parallel `Promise.all` fetch of employees / payroll-runs / earnings, and a `recordMergeApiCall()` for monitoring.

The input adapter is its own file — the *input* side of Merge.dev, while the other adapters are *outputs*. Clean separation of concerns; many projects mix input and output adapters and end up with classes that do both badly.

---

## 9. API Routes — `app/api/`

The full surface area:

| Route | Purpose |
|---|---|
| `POST /api/upload` | CSV parse + sync engine run (10MB max) |
| `POST /api/upload-batch` | Up to 10 files, parallel processing |
| `POST /api/analyze` | Re-trigger analysis on existing check |
| `POST /api/payroll/merge/sync` | Merge.dev → EmployeeRecord[] → engine |
| `GET /api/payroll/merge/sync-status` | Poll for async sync completion |
| `POST /api/auth/merge/link-token` | Create Merge Link Token for hosted onboarding |
| `POST /api/auth/merge/exchange` | Exchange publicToken → accountToken, encrypt + store |
| `POST /api/copilot/preview` | Copilot correction preview (30s timeout via `Promise.race`) |
| `POST /api/copilot/generate` | Copilot correction CSV/email-zip generation (60s timeout) |
| `POST /api/corrections/generate` | Single-check or batch corrections, ZIP per file |
| `POST /api/csv/preview-corrections` | GPT-4 JSON-mode data correction with before/after diff |
| `POST /api/csv/confirm-upload` | Validate protected fields, run engine |
| `POST /api/chat` | 3-tier routing: regex parser → RAG if legal/violation/fix → GPT-4o |
| `GET/DELETE/PATCH /api/chat/[id]` | Chat session CRUD |
| `GET /api/chat/history` | List user's chat sessions |
| `POST /api/upload-chat-file` | Upload to Supabase Storage for chat context |
| `GET /api/batch/[id]/progress` | Phase descriptions + ETA |
| `GET /api/export-pdf/[id]` | Server-side PDF via `@react-pdf/renderer` |
| `GET /api/violations/[analysisId]` | Optional `include_law_context=true` enriches each violation with RAG chunks |
| `GET/POST /api/cron/monthly-report` | Vercel Cron (query secret) + external schedulers (Bearer token) |
| `POST /api/cron/merge-sync` | Iterate users with Merge tokens, sync, email |
| `POST /api/cron/cleanup-temp-uploads` | Hourly cleanup of stale temp upload records |
| `POST /api/webhooks/clerk` | Svix signature verification, invitation-gated signup |
| `POST /api/webhooks/dodo` | HMAC-SHA256 verification, subscription lifecycle |
| `POST /api/customer-portal` | DodoPayments customer portal session |
| `POST /api/checkout` | Checkout session (admin-secret path + authenticated path) |
| `POST /api/subscription/cancel` | Set `cancel_at_next_billing_date` |
| `POST /api/user/notifications` | Toggle `email_notifications_enabled` and `monthly_report_day` |
| `GET /api/monitoring/merge-health` | Ping Merge API |
| `GET /api/monitoring/copilot-health` | Supabase ping + copilot metrics |

### 9.1 Auth Discipline

Every webhook has signature verification. Every cron route has its own auth scheme. Every protected route has tier-based rate limiting (`lib/rate-limiter.ts`, pro vs. free). Not glamorous, but the difference between a prototype and a product.

### 9.2 The Dual-Auth Cron Pattern

`app/api/cron/monthly-report/route.ts` accepts both `GET` with query-param secret (for Vercel Cron, which can't set headers) and `POST` with Bearer token (for external schedulers). Both call the same `sendMonthlyReports()` core. Small detail, but it shows the system was designed for multiple deployment targets.

---

## 10. Frontend Surfaces

```mermaid
graph TB
    Landing[/ Landing page/]
    Dashboard[/dashboard/]
    Results[/dashboard/results/.../]
    Analytics[/dashboard/analytics/ - admin only/]
    Settings[/dashboard/settings/]
    BatchResults[/dashboard/results/batch/.../]
    Chat[/dashboard/results/... - copilot panel/]

    Landing --> Dashboard
    Dashboard --> Results
    Dashboard --> Analytics
    Dashboard --> Settings
    Dashboard --> BatchResults
    Results --> Chat
```

### 10.1 Server vs. Client Components

- **Server components** for data-fetching pages: dashboard, results, settings, analytics. They `Promise.all` the parallel fetches and let React 18's streaming handle the waterfall.
- **Client components** for interactive flows: csv-upload, csv-mapping-preview, compliance-chat, corrections dialog, email-notification-toggle, merge-link-button, sync-payroll-button.

### 10.2 V2 Design System

The frontend follows a V2 polish convention:
- **bg-background** as the page canvas (true dark, not a tinted gray)
- **bg-card** for lifted surfaces (KPI cards, dialogs, modal sections)
- **10px mono-caps eyebrows** (`text-[10px] font-normal uppercase tracking-[0.22em] text-muted-foreground`) above every section title
- **Hairline borders** (`border-t border-border`) for separation instead of cards-on-cards
- **No shadows on cards** — the bg-card lift does the work
- **Mono fonts** (`font-mono`) for numbers, IDs, file names, correction codes

### 10.3 Notable Components

| Component | Lines | Responsibility |
|---|---|---|
| `csv-upload.tsx` | 502 | Gated upload + fullscreen Nozel loader + mapping modal trigger |
| `csv-mapping-preview.tsx` | 821 | Review modal — column mapping, AI auto-fix, manual edit, applied corrections. Portaled to body to escape containing blocks. |
| `compliance-chat.tsx` | 1200+ | Copilot UX — chain-of-thought display, file upload, history, citations |
| `download-corrections-button.tsx` | 436 | Dialog with correction summary + payroll system selector + CSV download |
| `email-notification-toggle.tsx` | 139 | Toggle + compact delivery-day Select |
| `merge-link-button.tsx` | — | Opens Merge.dev hosted Link UI |
| `sync-payroll-button.tsx` | — | Triggers /api/payroll/merge/sync with progress polling |

---

## 11. Email & Cron

### 11.1 Templates — `lib/email/templates/`

- **`monthly-summary.tsx`** — @react-email/components with inline styles. Brand mark "NOZEL" at top, eyebrow subtitle, intro paragraph, **conditional critical-violation alert box** (red-tinted, only renders when warranted), stats table, CTA button, footer with delivery-frequency copy.
- **`sync-summary.tsx`** — Merge.dev sync results email.

The conditional alert box for `criticalViolations > 0` is the right touch — most reports show static metrics, this one escalates when warranted.

### 11.2 Resend Client — `lib/email/resend-client.ts`

Clean wrapper around Resend. `FROM_EMAIL = "Nozel Compliance <notifications@nozel.io>"`.

### 11.3 Cron Auth

The monthly-report cron filters users by:
```sql
email_notifications_enabled = true
AND monthly_report_day = currentDayOfMonth
AND subscription_status = 'active'
```

Sends in parallel via `Promise.allSettled` — one bad email doesn't block the others.

---

## 12. Billing — Clerk + Dodo

- **Auth:** Clerk (with Clerk themes for dark UI)
- **Payments:** DodoPayments
- **Webhook flow:** Dodo sends `payment.succeeded`, `subscription.active/cancelled/expired`, `refund`, `dispute` → `/api/webhooks/dodo` (HMAC-SHA256 verified) → updates `users.subscription_status` and `users.cancel_at_next_billing_date`
- **Customer portal:** `/api/customer-portal` creates a DodoPayments portal session for self-service billing changes

---

## 13. Database — Supabase Postgres + pgvector

### 13.1 Core Tables

- `users` — Clerk user mapping, subscription state, notification preferences, Merge account token (encrypted)
- `compliance_checks` — One row per analysis run. Stores file name, employee count, score, raw_data, violations (JSON), batch_id, source (csv/merge)
- `violations` — Per-employee violation rows with severity and law citation
- `temp_uploads` — Recovery record for in-progress CSV edits
- `compliance_patterns` — Cached violation patterns keyed by SHA-256 fingerprint (Phase 0/Phase 3 of the analyzer)
- `copilot_actions` — Persisted correction workflows from the copilot
- `chat_sessions` — Copilot chat history
- `ca_law_chunks` — Vector-embedded CA Labor Code chunks for RAG

### 13.2 Encryption — `lib/encryption.ts`

Merge account tokens are encrypted at rest. The encryption key comes from env vars. Token round-trips through `merge-input-adapter.ts` only when a sync is triggered.

### 13.3 Query Discipline — `lib/db/queries.ts`

`getRecentChecks` is a narrower variant of `getComplianceChecks` — explicitly selecting fewer columns to avoid the ~10x bandwidth waste of selecting `raw_data` and `violations` JSON blobs for a 5-row list page. This kind of detail shows real production tuning.

---

## 14. Performance & Caching

| Layer | Strategy |
|---|---|
| Compliance engine | SHA-256 fingerprint cache (compliance_patterns table) — Phase 0 hit skips the rules run |
| Copilot intent parser | 100-entry LRU cache, process-local |
| Copilot violation query | 5-minute TTL cache by filter signature |
| RAG retrieval | pgvector index on `ca_law_chunks`, top-6 chunks per query |
| Chat history | DB-backed, paginated |
| Copilot preview/generate | `Promise.race` enforces 30s / 60s server timeouts |
| Rate limiting | Tier-based (pro vs. free) middleware on protected routes |

---

## 15. Deployment & Ops

### 15.1 Environment Variables

Required (see `.env.local` and `vercel.json`):
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`
- `MERGE_API_KEY`, `MERGE_LINK_TOKEN` (server-side)
- `RESEND_API_KEY`
- `DODO_API_KEY`, `DODO_WEBHOOK_SECRET`
- `DODO_PAYMENTS_API_KEY` (admin)
- `ENCRYPTION_KEY` (for Merge account tokens)
- `CRON_SECRET` (for cron routes)

### 15.2 Cron Configuration — `vercel.json`

```json
{
  "crons": [
    { "path": "/api/cron/monthly-report", "schedule": "0 14 * * *" },
    { "path": "/api/cron/merge-sync", "schedule": "0 */6 * * *" },
    { "path": "/api/cron/cleanup-temp-uploads", "schedule": "0 * * * *" }
  ]
}
```

### 15.3 Monitoring

- `/api/monitoring/merge-health` — pings Merge API
- `/api/monitoring/copilot-health` — Supabase ping + copilot metrics
- `/dashboard/analytics` — admin-only 7-day copilot event dashboard

---

## 16. Testing

- **Unit tests:** `lib/payroll-adapters/__tests__/`, `lib/compliance/__tests__/`
- **Integration tests:** `app/api/copilot/__tests__/integration.test.ts`
- **E2E:** Playwright config in `playwright.config.ts`

---

## 17. Honest Tradeoffs

Things that work but aren't perfect:

- **CA-only by design.** `lib/compliance/types.ts` hardcodes `state: "CA"`. Every rule needs rework for other states. Marketing positioning matches it, but multi-state is the obvious next big lift.
- **`merge-input-adapter.ts` silently defaults `state: "CA"` and `classification: "non-exempt"`.** Footgun for any future multi-state expansion.
- **`compliance-chat.tsx` is 1200+ lines.** It mixes chat state, file upload, history, suggestions, markdown rendering, citation rendering, file attachment, and the chain-of-thought UI. It will become a maintenance burden. The `copilot-preview-card` and `copilot-download-card` separation helps, but the chat component itself is the elephant.
- **Two-step CSV preview-corrections flow** (GPT preview → diff → confirm) is a clever wizard but a heavy one — two API calls and an LLM round-trip for what is often a clean parse. The complexity is justified only when the CSV actually has issues.
- **Pattern learning in `pattern-detector.ts`** is only as good as the feedback channel. There's no user-visible false-positive marking, so the accuracy counter may never move meaningfully.
- **Two auth schemes on the same cron route** (query param + Bearer) is a small smell that tends to spread. Worth extracting to a shared helper if a third cron route needs both.
- **`getRecentChecks` vs `getComplianceChecks` split** is good engineering but the comment that documents the bandwidth savings is exactly the kind of thing that should be a one-line README note so the next engineer doesn't "simplify" it back.

---

## 18. Standout Moments

1. **`ComplianceRule.confidence: 95–98`** — the engine's self-assessed accuracy ceiling declared in the type signature. Quiet engineering honesty.

2. **Regex intent parser + LLM answer generator** — the right trade-off. The LLM is reserved for where it actually matters.

3. **SHA-256 fingerprint + pattern cache** in the compliance analyzer. Re-running analysis on the same employee after minor data tweaks is essentially free. Catching this at design time pays off forever.

4. **Per-system adapter realism.** Gusto aggregates, ADP sanitizes IDs, Rippling uses granular premium codes, QuickBooks uses Memo columns. Nozel models real schema differences in code rather than forcing one canonical CSV.

5. **Dual-auth cron pattern.** GET with query secret for Vercel Cron, POST with Bearer for external schedulers, both calling the same core. Shows the system was designed for multiple deployment targets, not just one.

6. **Conditional escalation in email templates.** The monthly summary shows a red-tinted critical alert only when warranted — most reports show static metrics and miss this.

7. **The 28-button calendar being replaced by a compact Select** is a small but representative V2 frontend win — refusing to ship bloat just because a feature could have it.

---

## 19. Glossary

- **PAGA** — Private Attorneys General Act. CA labor law that lets employees sue on behalf of the state for Labor Code violations. Penalties: $100 first violation per pay period, $200 subsequent. 75% to LWDA, 25% to employees.
- **IWC** — Industrial Welfare Commission. Sets wage orders by industry in California.
- **Brinker v. DLSE** — The CA Supreme Court case that set the standard for meal-break compliance: first meal by 5 hours, second by 10, no auto-deduct.
- **Merge.dev** — Unified HRIS API. One OAuth flow connects to ADP, Gusto, Rippling, QuickBooks, and 20+ other payroll systems.
- **RAG** — Retrieval-Augmented Generation. Query → embed → vector search → top-k chunks → LLM completion with chunks as context.
- **FWW** — Fluctuating Workweek. A federal method of computing OT for salaried employees with variable hours. California prohibits it.

---

## 20. File Path Reference

```
D:\NozelCompOS\
├── app/                          # Next.js App Router
│   ├── (app)/                    # Authenticated group (dashboard, settings, results)
│   ├── api/                      # 30+ API routes
│   ├── dashboard/                # Authenticated pages
│   ├── sign-in/, sign-up/        # Clerk hosted
│   ├── layout.tsx                # Root layout — fonts, Clerk provider, metadata
│   └── globals.css               # V2 dark canvas tokens
│
├── components/                   # UI components
│   ├── ui/                       # shadcn primitives (button, card, dialog, select, table, switch, badge, label…)
│   ├── csv-upload.tsx            # Gated upload entry point
│   ├── csv-mapping-preview.tsx   # Review modal — portaled to body
│   ├── compliance-chat.tsx       # Copilot UX (1200+ lines)
│   ├── download-corrections-button.tsx
│   ├── email-notification-toggle.tsx
│   ├── merge-link-button.tsx
│   ├── sync-payroll-button.tsx
│   └── …                         # 25+ components total
│
├── lib/
│   ├── compliance/               # The rule engine
│   │   ├── shared/citations.ts   # CA legal constants (single source of truth)
│   │   ├── shared/penalties.ts   # PAGA calculation
│   │   ├── minimum-wage/, overtime/, meal-break/, paystub/,
│   │   ├── waiting-time/, classification/, sick-leave/, deductions/
│   │   └── types.ts, index.ts
│   │
│   ├── rag/                      # Retrieval-augmented generation
│   │   ├── laws/california/      # 28 markdown files of CA Labor Code
│   │   ├── ca-retriever.ts
│   │   ├── intent-detector.ts
│   │   └── seed-ca-law.ts
│   │
│   ├── copilot/                  # AI assistant layer
│   │   ├── intent-parser.ts      # Regex, not LLM
│   │   ├── violation-query.ts
│   │   ├── correction-workflow.ts
│   │   └── email-templates.ts
│   │
│   ├── payroll-adapters/         # Adapter pattern for 5 destination systems + Merge input
│   │
│   ├── email/                    # Resend client + templates
│   │
│   ├── db/                       # Supabase queries
│   │   ├── queries.ts            # Includes the narrow getRecentChecks
│   │   └── utils.ts
│   │
│   ├── compliance-analyzer.ts    # 3-phase orchestrator (pattern cache + rules + learning)
│   ├── csv-parser.ts             # Client-side + server-side CSV parsing
│   ├── correction-model.ts       # Canonical PayrollCorrection shape
│   ├── encryption.ts             # At-rest token encryption
│   ├── rate-limiter.ts           # Tier-based rate limiting
│   ├── openai.ts                 # OpenAI client
│   ├── supabase.ts, supabase-admin.ts
│   └── …                         # ca-rules.ts, pattern-detector.ts, etc.
│
├── types/database.ts             # Database type definitions
├── docs/                         # Engineering docs (this file lives here)
├── supabase/                     # Supabase migrations
├── scripts/                      # Build / seed scripts
├── e2e/                          # Playwright tests
├── middleware.ts                 # Clerk auth middleware
├── tailwind.config.ts            # V2 design tokens
├── tsconfig.json
├── next.config.mjs
└── vercel.json                   # Cron configuration
```
