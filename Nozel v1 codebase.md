# Nozel v1 codebase

> Compliance automation platform with AI-assisted analysis, remediation workflows, and payroll correction exports. Snapshot taken 2026-06-24.

**Stack:** Next.js 14.2 (App Router) · React 18 · TypeScript 5 · Tailwind + shadcn/ui · Supabase · Clerk auth · DodoPayments · OpenAI · Resend · Playwright e2e · Vercel

---

## Root config
- `package.json` — npm scripts (`dev`, `build`, `start`, `lint`, `test:e2e`/`:ui`/`:headed`) and full dep list
- `middleware.ts` — Clerk auth guard; protects `/dashboard(.*)`, lets through assets + `/api`, `/trpc`
- `next.config.mjs`, `tsconfig.json`, `next-env.d.ts` — Next/TS config
- `tailwind.config.ts` + `postcss.config.mjs` — Tailwind (slate base, shadcn-style)
- `components.json` — shadcn/ui config (`@/components`, `@/lib/utils`)
- `vercel.json` — Vercel project settings; runs `/api/cron/weekly-report` every Monday 09:00
- `playwright.config.ts` — Playwright e2e setup
- `.eslintrc.json`, `.gitignore`, `.env.example`, `.env.local`
- `README.md` — quick start, feature flags (`COPILOT_ENABLED`, `COPILOT_BETA_USERS`)
- `.github/`, `.brv/`, `.traycer/` — CI + planning/task tracker dirs

---

## `app/` — Next.js App Router

### `(app)/` — authed app shell
- `(app)/dashboard/` — main dashboard layout (wraps protected pages)

### Top-level marketing/legal
- `page.tsx` — landing page
- `contact/`, `privacy/`, `terms/`
- `sign-in/`, `sign-up/` — Clerk sign-in/up flows

### `app/docs/` — in-app documentation pages
- `layout.tsx`, `page.tsx`
- `copilot/` — Compliance Copilot user/developer guides rendered in-app
- `corrections/`, `webhooks/` — additional in-app docs

### `app/dashboard/` — protected app
- `analytics/` — analytics dashboard
- `results/` — compliance scan results + violations
- `settings/` — user/org settings (API keys, billing, notifications, profile)

### `app/api/` — server route handlers
- `analyze/` — runs compliance analysis on uploaded data
- `chat/` — chat session/message endpoints (Compliance Copilot)
- `checkout/` — DodoPayments checkout creation
- `copilot/` — copilot chat + actions (preview, generate corrections)
- `corrections/` — correction generation/download
- `cron/` — Vercel cron handlers (e.g. weekly report)
- `csv/` — CSV upload/processing
- `customer-portal/` — DodoPayments billing portal
- `monitoring/` — health/metrics endpoints
- `subscription/` — subscription state
- `upload/`, `upload-batch/`, `upload-chat-file/` — file ingestion (single, batch, chat-attached)
- `user/` — user-scoped actions (profile, notifications)
- `v1/` — public v1 API routes
- `violations/` — violations CRUD/list
- `webhooks/` — DodoPayments + Svix webhook receivers

### Other
- `globals.css` — Tailwind base + globals
- `layout.tsx` — root layout (Clerk + Theme providers)

---

## `components/` — shared React components

### Feature components
- `compliance-chat.tsx` + `chat-history-sidebar.tsx` + `citation-link.tsx` + `chat-suggestions` helper → Copilot chat UI
- `copilot-preview-card.tsx`, `copilot-preview-breakdown.tsx`, `copilot-loading-state.tsx`, `copilot-download-card.tsx` → Copilot correction previews
- `csv-upload.tsx`, `csv-mapping-preview.tsx` (+ a `.broken` sibling — leftover, may be safe to delete), `batch-progress-indicator.tsx` → CSV upload flow
- `violations-table.tsx`, `violation-detail.tsx`, `risk-score-card.tsx` → violations dashboard
- `results-client.tsx`, `results-layout.tsx` → results page wiring
- `download-corrections-button.tsx`, `download-batch-corrections-button.tsx` → correction exports
- `export-pdf-button.tsx`, `pdf-export.ts` (lib) → PDF reports
- `api-keys-manager.tsx`, `user-profile.tsx`, `email-notification-toggle.tsx`, `upgrade-button.tsx`, `manage-billing-button.tsx`, `cancel-subscription-button.tsx` → settings/billing
- `footer.tsx`

### `components/ui/` — shadcn/ui primitives
`avatar`, `badge`, `button`, `card`, `dialog`, `dropdown-menu`, `input`, `label`, `progress`, `scroll-area`, `select`, `separator`, `skeleton`, `switch`, `table`, `textarea`, `toast`, `toaster`, `tooltip`, plus `use-toast.ts` hook

---

## `lib/` — business logic + integrations

- `supabase.ts` — browser Supabase client
- `supabase-admin.ts` — service-role client
- `openai.ts` — OpenAI client/wrappers
- `perplexity.ts` — Perplexity client (likely for legal-text lookup)
- `dodo.ts` — DodoPayments SDK wrapper
- `auth-utils.ts` — Clerk/role helpers
- `utils.ts` — generic helpers (`cn` for shadcn, etc.)

### Compliance domain
- `compliance-analyzer.ts` — core analyzer
- `pattern-detector.ts` — regex/rule-based detection
- `correction-model.ts` — correction generation model
- `industry-rules.ts`, `state-rules.ts` — jurisdiction rule packs
- `severity-utils.ts`, `law-text-cache.ts`, `citation-links.ts` — severity scoring, cached law text, citation URLs

### Copilot (`lib/copilot/`)
- `intent-parser.ts` — parses chat commands into intents
- `correction-workflow.ts` — orchestrates correction generation
- `violation-query.ts` — violation lookups
- `email-templates.ts` — correction emails
- `__tests__/` — unit tests

### DB (`lib/db/`)
- `queries.ts` — typed query helpers (modified in working tree)
- `utils.ts`
- `__tests__/`

### Payroll adapters (`lib/payroll-adapters/`)
- `adp-adapter.ts`, `gusto-adapter.ts`, `quickbooks-adapter.ts`, `rippling-adapter.ts`, `generic-adapter.ts`
- `index.ts`, `types.ts`, `utils.ts`
- `__tests__/`
- Pairs with sample CSVs in `public/samples/`

### Email (`lib/email/`)
- `resend-client.ts` — Resend SDK
- `templates/` — React Email templates

### Monitoring
- `monitoring/copilot-metrics.ts` — copilot usage metrics
- `performance-monitor.ts`
- `analytics.ts`
- `rate-limiter.ts`
- `webhook-sender.ts`

### Other
- `csv-parser.ts` — PapaParse wrapper
- `pdf-export.ts` — jsPDF reports
- `feature-flags.ts` — `COPILOT_ENABLED`, beta-user gating
- `seed-laws/` — seed data for labor laws
- `examples/` — empty placeholder
- `__tests__/` files colocated where they exist

---

## `hooks/`
- `use-toast.ts` — shadcn toast hook (the UI mirror lives in `components/ui/`)

---

## `types/`
- `database.ts` — generated Supabase types
- `api.ts` — shared API request/response types

---

## `supabase/` — Postgres schema + migrations

### `migrations/` (chronological, 23 files)
1. `001_initial_schema.sql` — base tables
2. `20260112_replace_stripe_with_dodo.sql` — payment migration
3. `20260115_add_chat_tables.sql` — chat sessions/messages
4. `20260116_add_violation_fields.sql`
5. `20260117_add_chat_metadata.sql`
6. `20260117_add_violation_severities_to_analysis_cache.sql`
7. `20260117_create_temp_uploads.sql`
8. `20260118_add_batch_support.sql`
9. `20260119_add_email_notifications.sql`
10. `20260120_add_api_keys.sql` + `20260120_api_keys_rpc.sql`
11. `20260121_add_webhook_support.sql`
12. `20260122_add_analysis_cache.sql`
13. `20260123_add_compliance_patterns.sql`
14. `20260124_add_progress_tracking.sql`
15. `20260125_add_temp_uploads.sql` (refinement of the 0117 one)
16. `20260126_add_risk_score.sql`
17. `20260207_add_correction_tracking.sql`
18. `20260218_add_copilot_actions.sql`
19. `20260220_add_copilot_analytics.sql`

---

## `e2e/` — Playwright tests
- `copilot.spec.ts` — Compliance Copilot flows
- `regression.spec.ts` — core regression suite
- `helpers/test-utils.ts` — shared test helpers

---

## `docs/` — Markdown documentation
- `copilot-architecture.md` — Copilot internals
- `copilot-developer-guide.md` — dev guide (mirrors `app/docs/copilot/`)
- `copilot-user-guide.md` — user guide
- `deployment-checklist.md` — release checklist

---

## `public/` — static assets
- `favicon.ico`, `logo.png`, `kutm.png`, `ppl.png`
- `openapi.json` — public OpenAPI spec for v1 API
- `images/` (+ `images/docs/`) — site imagery
- `samples/` — sample CSVs for each payroll adapter:
  - `adp-sample.csv`, `gusto-sample.csv`, `quickbooks-sample.csv`, `rippling-sample.csv`, `generic-sample.csv`

---

## Currently modified (uncommitted)
- `app/dashboard/settings/page.tsx`
- `lib/db/queries.ts`

## Notes / cleanup opportunities
- `components/csv-mapping-preview.tsx.broken` — looks like a stale backup, worth deleting
- `lib/examples/` — empty, either seed it or remove
- `.env.local` is in the working tree — make sure it's in `.gitignore` (it is at root level)
