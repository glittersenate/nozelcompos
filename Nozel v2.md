# PROJECT ABSOLUTE MONARCH
## Nozel V2 Strategy, Product Restructure, and Execution Plan

**Status:** Working draft  
**Purpose:** Turn Nozel from a broad AI compliance checker into a focused California payroll compliance product with a serious enterprise-style onboarding motion, a cleaner backend, and a sharper go-to-market path.

---

## 1) North Star

Nozel V2 is not being built as a generic AI app.

It is being built as:

> **The software a California payroll manager would secretly use before showing payroll to their boss.**

That sentence is the product philosophy, the marketing direction, and the design constraint.

### What Nozel V2 should feel like
- Trustworthy
- Focused
- Serious
- Premium
- Narrow
- Operational
- Legal-risk aware

### What Nozel V2 should stop feeling like
- “AI startup template”
- “Demo-ish wrapper”
- “Too many features”
- “Multi-country, multi-state, multi-everything”
- “Bloat with no conviction”

---

## 2) Core Product Thesis

Nozel V2 should solve one high-pain problem extremely well:

> **California payroll compliance verification before payroll is finalized.**

That means the product must do three things exceptionally well:

1. **Ingest payroll data**
2. **Detect California compliance issues**
3. **Generate actionable correction outputs**

Anything that does not strengthen those three steps is secondary.

---

## 3) Positioning

### Primary positioning
**California Payroll Compliance. Checked Before It Becomes Expensive.**

### Secondary positioning
**Catch payroll mistakes before they become fines, back pay, or audit problems.**

### What Nozel is not
- Not a general AI assistant
- Not a workflow platform for every HR use case
- Not a global payroll product
- Not a “support every country” tool
- Not an API-first platform right now
- Not a bloat-heavy enterprise suite

---

## 4) User Onboarding Strategy

The onboarding motion should be intentionally more enterprise and less self-serve.

### New onboarding flow
**Talk to Sales → Demo → Approval → Payment → Credentials → Use Nozel**

This is the right motion for this stage because:
- The product is trust-heavy
- The domain is compliance-heavy
- The value is high
- The buyer needs reassurance
- A human conversation improves conversion

### Why not full self-serve?
Because for Nozel’s current category:
- the buyer needs to see the workflow first
- the buyer needs to trust the output
- the buyer wants proof before payment
- the buyer likely has questions about liability, citations, and corrective actions

### Recommended onboarding sequence
1. **Homepage CTA:** “Talk to Sales” or “Book Demo”
2. **Short intake form:** name, company, payroll provider, employee count, California coverage
3. **Intro call / demo**
4. **Show sample file and correction output**
5. **Send proposal / payment link**
6. **Create account and credentials**
7. **Activate workspace**
8. **Run first real payroll file**

### Account creation recommendation
Keep Clerk or equivalent auth for login. Do not build custom authentication.

Suggested login flow:
- Email OTP or magic link
- Optional password later
- Very minimal friction
- Strong trust cues

### What the onboarding page should communicate
- California-only focus
- Payroll compliance risk reduction
- “Book a demo” primary CTA
- “Already a customer? Sign in” secondary CTA
- Security/trust cues
- No generic AI hype

---

## 5) California-First Strategy

This is the most important strategic narrowing in Nozel V2.

### Why California first
California is:
- painful
- complex
- expensive when mistakes happen
- rich with compliance edge cases
- understandable as a niche
- strong enough to build a credible wedge

### California scope should include
- Minimum wage
- Overtime
- Meal break violations
- Rest break violations
- Paystub compliance
- Second meal period rules
- Misclassification signals where relevant
- Audit-readiness / evidence generation

### Why narrowing matters
Breadth kills early-stage compliance products.

A product that says:
- US
- EU
- AU
- 50 states
- multiple countries

feels weak.

A product that says:
- California only
- deep coverage
- accurate
- serious

feels trustworthy.

### Scope principle
The product should aim to cover:
- **90% of the useful value**
- with **maximum quality**
- within a narrow jurisdiction

That is how Nozel earns trust early.

---

## 6) Product Experience Principles

### Nozel V2 should be:
- low clutter
- high signal
- high trust
- calm
- visually serious
- easy to understand by non-technical HR buyers

### The UX must answer:
- What is wrong?
- How bad is it?
- What law is implicated?
- What is the likely financial impact?
- How do I fix it?
- Can I export the fix?

### Good UX patterns
- Risk score
- Severity badges
- Affected employee list
- Estimated exposure
- Citation support
- Suggested fixes
- Correction file export
- Audit-ready report export

### Bad UX patterns
- overwhelming dashboards
- too many side features
- too much “AI magic”
- too many state toggles
- too many sales-y claims
- generic SaaS fluff

---

## 7) Codebase Restructuring Philosophy

Nozel V2 should not be a brand-new codebase unless the current code becomes materially harder to control.

The current v1 codebase already contains:
- Next.js App Router
- Clerk auth
- Supabase
- compliance analyzer
- correction model
- payroll adapters
- copilot workflow
- PDF export
- billing
- upload pipeline
- results dashboard

That means the brain of the system already exists.

### Recommended approach
**Backend surgery, not full rewrite.**

### What to keep
- core compliance analyzer
- correction engine
- payroll adapters
- CSV parser
- Copilot workflow
- PDF/report generation
- auth
- billing
- analytics hooks

### What to remove or quarantine
- broad multi-state marketing
- unused API surface
- stale feature flags
- over-generalized logic paths
- anything not aligned to California-first

### What to rebuild
- landing page
- onboarding flow
- primary dashboard hierarchy
- language and brand
- report structure
- settings and account flow
- visual identity

### New codebase is only justified if:
- the current structure becomes impossible to maintain cleanly
- the product direction changes so radically that existing modules become harmful
- the codebase is faster to replace than to rework

Otherwise, preserve the engine and replace the skin.

---

## 8) Backend Restructuring Plan

### Goal
Make the backend simpler, more elite, and less bloated.

### Backend principles
- California-first rule set
- no unnecessary state bloat
- no unused API expansion
- no agent sprawl
- no duplicate logic
- clear module boundaries
- deterministic compliance logic first
- RAG only where it improves defensibility and trust

### Suggested backend layers

#### Layer 1: Ingestion
- CSV
- PDF
- later document ingestion
- normalization
- schema mapping

#### Layer 2: California Compliance Engine
- minimum wage
- overtime
- meal/rest break logic
- paystub checks
- citation generation
- penalty estimation

#### Layer 3: Correction Engine
- generate payroll-ready fixes
- calculate back pay and adjustments
- export ADP-style or generic correction files

#### Layer 4: RAG / Legal Support
- retrieve relevant California law text
- support citations
- improve report defensibility
- avoid hallucination

#### Layer 5: Copilot / Workflow Layer
- guided remediation
- “fix this overtime issue”
- generate preview
- generate output after approval

---

## 9) RAG Strategy

RAG should not become the product.  
RAG should support trust.

### Initial RAG scope
- California only
- only the most important compliance concepts
- only laws and guidance needed to support current violation types

### High-value RAG content
- California Labor Code sections
- wage orders
- DLSE guidance
- official compliance notes
- narrow compliance references

### RAG should support:
- citations
- explanations
- audit defensibility
- report trustworthiness

### RAG should not yet support:
- all states
- all countries
- open-ended legal research across everything
- freeform “agentic” legal discovery

### Target outcome
When a user sees a violation, they should see:
- what happened
- what law is implicated
- how much exposure there is
- what action to take

---

## 10) Sales Motion

Nozel V2 should not start with “download the app.”

It should start with a conversation.

### Recommended sales motion
1. lead sees landing page
2. lead books a demo
3. founder or rep qualifies the lead
4. sample payroll file is reviewed
5. demo shows output
6. pricing is discussed
7. payment is collected
8. login and usage are activated

### Why this works
- Compliance software needs trust
- A human conversation lowers skepticism
- The demo is where value becomes obvious
- Early customers need guidance
- Sales-led onboarding helps refine product-market fit

### Early customer types to target
- California payroll managers
- payroll consultancies
- fractional HR firms
- SMBs with hourly workers
- multi-location California employers
- teams already paying for payroll software but still making manual compliance errors

---

## 11) Pricing Strategy

### Early-stage principle
Do not optimize for the cheapest sticker price.

Optimize for:
- willingness to pay
- seriousness
- trust
- customer quality

### Practical pricing suggestion
If the product is sold via demo/sales:
- start with a meaningful monthly plan
- avoid a tiny “I’ll just try it for fun” price
- price as a compliance-risk reducer, not a toy

### Better early pricing posture
- a lower-commitment entry tier
- a more serious professional tier
- agency / consultant tier if relevant

The core idea is:
> charge enough that the buyer takes it seriously, but not so much that experimentation becomes impossible.

---

## 12) Feature Priorities for V2

### Must-have
- California-only compliance engine
- accurate citations
- correction-ready exports
- audit-ready report
- guided remediation workflow
- serious onboarding
- trust-first UI

### Strongly preferred
- PDF / document ingestion
- payroll provider export adapters
- compliance copilot
- report signing / timestamping
- better explanation quality

### Not priority yet
- multi-country support
- multi-state bloat
- public API platform
- broad agent marketplace
- excessive automation that reduces trust
- “enterprise for everything” positioning

---

## 13) Design Direction

### Visual identity
Nozel V2 should feel like:
- premium
- calm
- precise
- authoritative
- enterprise-ready
- not “AI-generated startup theme”

### Recommended visual cues
- more white space
- less neon
- restrained color palette
- stronger typography hierarchy
- clearer section spacing
- fewer decorative effects
- fewer generic SaaS glows
- more trust cues

### Emotional goal
When someone lands on the site, they should feel:
> “This looks like software I’d trust with payroll compliance.”

---

## 14) Product Story

A simple story should guide all product and design decisions:

1. Payroll data enters Nozel
2. California compliance checks run
3. Violations are detected
4. Fixes are generated
5. Reports are created
6. Correction-ready files are exported
7. Payroll managers can act with confidence

This is the loop.

If a feature does not strengthen that loop, it is not core.

---

## 15) Recommended Execution Sequence

### Phase 1: Restructure
- narrow messaging to California
- simplify onboarding
- clean the UI
- reorganize backend modules
- remove or hide unnecessary bloat

### Phase 2: Trust build
- improve citations
- improve explanations
- improve correction outputs
- improve audit-ready reporting
- tighten demo flow

### Phase 3: Revenue motion
- talk to payroll managers
- book demos
- run sample files
- close first paid users
- learn objections and pricing reality

### Phase 4: Expand carefully
- add deeper California coverage
- then add adjacent jurisdictions only if demand proves it
- then consider broader product categories

---

## 16) What Success Looks Like

Nozel V2 succeeds if it becomes:

> the trusted California payroll compliance check that managers run before payroll goes out.

Not a general AI platform.

Not a vague automation product.

Not a broad compliance SaaS.

A sharp, trusted workflow that sits in the middle of payroll decision-making.

---

## 17) Final Decision Rule

Before building anything, ask:

> Does this make Nozel more trusted, more California-specific, or more useful before payroll is finalized?

If yes, build it.

If no, defer it.

That is Project Absolute Monarch.

---

## 18) The Core Sentence

> Build the software a California payroll manager would secretly use before showing payroll to their boss.

That line is the center of Nozel V2.

