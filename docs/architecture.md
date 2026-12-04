# Nozel — Architecture (India)

Nozel checks Indian payroll data against statutory obligations (PF, ESI, TDS,
gratuity, bonus, minimum wages) and provides an agentic chat workflow for
understanding and fixing findings. Auth is Clerk; data lives in Supabase; the
LLM layer is OpenAI.

## Layout

```
src/
  app/                 Next.js App Router pages + API routes
  components/          UI components (shadcn primitives + product surfaces)
  lib/                 shared infrastructure only (DB clients, auth, utilities)
  engines/
    shared/statutory/  single source of truth for 2026 statutory rates
    compliance/        India compliance engine — rules, rate tables, analyzer
      rates/           statutory data tables (owned by compliance domain)
      analyzer.ts      pure analysis over payroll records
    payroll/           agentic payroll engine — computation, exports, agent tools
      compute/         salary computation
      exports/         output formats
      agent/           tool definitions for the agent loop
  types/               shared transport types used across layers
supabase/
  migrations/          fresh India baseline (0001_initial_india.sql)
  migrations-legacy/   archived US / billing / merge migrations (not applied)
```

**Boundary rule:** `engines/compliance` and `engines/payroll` never import one
another, and neither imports from `app/` or `components/`. Both consume shared
statutory tables from `engines/shared/statutory/` and expose their logic to the
app through thin wrappers in `lib/`.

## Flow

1. Upload a salary sheet (CSV) → `lib/csv-parser.ts` maps it to an India
   `EmployeePayrollRecord`.
2. `lib/compliance-analyzer.ts` calls `analyzePayroll()` from
   `src/engines/compliance`, persists checks/violations in Supabase, and emits
   webhooks.
3. The chat agent (`lib/copilot/agent.ts`) uses bounded tool calls to inspect
   findings, explain the governing Indian Act, compare checks, prepare
   corrections, and compute payroll runs via `src/engines/payroll`.
4. Corrections are exported as a generic CSV; employee notices are packaged as
   a ZIP.

## Statutory data ownership

Rate tables live in `src/engines/compliance/rates/` and are intentionally
plain TypeScript data with citations:

| File | Domain | Primary law |
|---|---|---|
| `pf.ts` | Provident Fund | EPF Act 1952 / EPF Scheme 1952 |
| `esi.ts` | State Insurance | ESI Act 1948 |
| `tds.ts` | Income tax deduction | Income Tax Act 1961 §192 |
| `gratuity.ts` | Gratuity accrual | Payment of Gratuity Act 1972 |
| `bonus.ts` | Statutory bonus | Payment of Bonus Act 1965 |
| `minimum-wages.ts` | State wage floors | Code on Wages 2019 + state notifications |

These tables are the single source of truth. Update them as statutes change;
the engines contain no hardcoded rates.

## Deliberately removed

The previous US implementation — CA/NY/OH/PA rule engines, US law RAG corpus,
US payroll-system adapters, Merge.dev sync, Dodo billing, Resend monthly
reports — is gone. Legacy Supabase migrations are archived under
`supabase/migrations-legacy/` for reference only; the active schema is the
single India baseline.
