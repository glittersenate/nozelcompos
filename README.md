# Nozel

India payroll compliance checks with an agentic copilot.

## Development

```bash
cp .env.example .env.local   # fill in Clerk, Supabase, OpenAI keys
npm install
npm run dev
```

Apply `supabase/migrations/0001_initial_india.sql` to a fresh Supabase project.
The old US/billing/Merge migrations are archived in `supabase/migrations-legacy/`
and are not part of the active schema.

## Structure

- `src/app` — pages and API routes
- `src/components` — UI
- `src/lib` — shared infrastructure
- `src/engines/compliance` — India compliance rules and rate tables
- `src/engines/payroll` — payroll computation and agent tools (separate by design)
- `src/types` — shared types

The two engines never import each other. Statutory rates live in
`src/engines/compliance/rates/` and are the single source of truth.

## Scripts

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm run test:e2e` — Playwright
- `npm run test:payroll` — deterministic payroll engine smoke test
- `npm run test:pdf` — PDF renderer smoke test

## Payroll scope (v1)

12 jurisdictions: Karnataka (Bengaluru), Maharashtra (Mumbai, Pune, Nagpur),
Delhi (New Delhi), Haryana (Gurugram, Faridabad), Uttar Pradesh (Noida,
Greater Noida, Lucknow), Telangana (Hyderabad), Tamil Nadu (Chennai,
Coimbatore), Gujarat (Ahmedabad, Surat, Vadodara), West Bengal (Kolkata),
Rajasthan (Jaipur), Kerala (Kochi), Uttarakhand (Dehradun, Roorkee).

Statutory data is centralised in `src/engines/shared/statutory/` and carries
an `asOf` date, a citation, and a `needsOwnerConfirmation` flag. Both engines
read from it, so compliance findings and payroll computation cannot drift.
