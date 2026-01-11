-- Initial schema for Nozel payroll compliance
create extension if not exists "pgcrypto";

-- Users table aligns with Clerk user IDs
create table if not exists public.users (
  id uuid primary key,
  email text not null unique,
  name text,
  trial_started_at timestamptz,
  trial_checks_used integer not null default 0,
  subscription_status text not null default 'trial' check (subscription_status in ('trial','active','expired')),
  stripe_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Compliance checks
create table if not exists public.compliance_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  file_name text not null,
  total_employees integer not null,
  violations_found integer not null default 0,
  compliance_score numeric(5,2),
  processing_time_seconds numeric(10,2),
  raw_data jsonb,
  violations jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_compliance_checks_user_id on public.compliance_checks(user_id);
create index if not exists idx_compliance_checks_created_at on public.compliance_checks(created_at desc);

-- Violations
create table if not exists public.violations (
  id uuid primary key default gen_random_uuid(),
  check_id uuid not null references public.compliance_checks(id) on delete cascade,
  employee_name text not null,
  violation_type text not null,
  severity text not null check (severity in ('critical','high','medium','low')),
  description text not null,
  law_citation text,
  penalty_estimate text,
  current_value text,
  required_value text,
  suggested_fix text,
  created_at timestamptz not null default now()
);

create index if not exists idx_violations_check_id on public.violations(check_id);
create index if not exists idx_violations_severity on public.violations(severity);

-- Trigger to maintain updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_users_set_updated_at
before update on public.users
for each row
execute procedure public.set_updated_at();

-- Row Level Security
alter table public.users enable row level security;
alter table public.compliance_checks enable row level security;
alter table public.violations enable row level security;

-- Users: self access only
create policy "Users can view self" on public.users
  for select using (id = auth.uid());

create policy "Users can update self" on public.users
  for update using (id = auth.uid());

create policy "Users can insert self" on public.users
  for insert with check (id = auth.uid());

-- Compliance checks: owners only
create policy "Checks select" on public.compliance_checks
  for select using (user_id = auth.uid());

create policy "Checks insert" on public.compliance_checks
  for insert with check (user_id = auth.uid());

create policy "Checks update" on public.compliance_checks
  for update using (user_id = auth.uid());

create policy "Checks delete" on public.compliance_checks
  for delete using (user_id = auth.uid());

-- Violations: scoped to owner's checks
create policy "Violations select" on public.violations
  for select using (exists (select 1 from public.compliance_checks c where c.id = check_id and c.user_id = auth.uid()));

create policy "Violations insert" on public.violations
  for insert with check (exists (select 1 from public.compliance_checks c where c.id = check_id and c.user_id = auth.uid()));

create policy "Violations update" on public.violations
  for update using (exists (select 1 from public.compliance_checks c where c.id = check_id and c.user_id = auth.uid()));

create policy "Violations delete" on public.violations
  for delete using (exists (select 1 from public.compliance_checks c where c.id = check_id and c.user_id = auth.uid()));
