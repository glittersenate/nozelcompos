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
- `node --import tsx scripts/test-pdf-smoke.mjs` — PDF renderer smoke test
