-- Nozel India — fresh baseline schema.
-- Legacy US/Billing/Merge/Email migrations are archived in migrations-legacy/.
-- User IDs are Clerk IDs (text). All application queries run through the
-- service-role client; RLS is enabled as a safety net.

create extension if not exists "pgcrypto";
create extension if not exists vector;

-- ── Users ────────────────────────────────────────────────────────────────────
create table if not exists public.users (
  id text primary key,                       -- Clerk user id
  email text not null unique,
  name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_users_set_updated_at on public.users;
create trigger trg_users_set_updated_at
before update on public.users
for each row execute procedure public.set_updated_at();

-- ── Compliance checks & violations ──────────────────────────────────────────
create table if not exists public.compliance_checks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  file_name text not null,
  total_employees integer not null,
  violations_found integer not null default 0,
  compliance_score numeric(5,2),
  risk_score numeric(5,2),
  processing_time_seconds numeric(10,2),
  raw_data jsonb,
  violations jsonb,
  batch_id uuid,
  progress_percentage integer not null default 0,
  current_employee_index integer not null default 0,
  current_phase text,
  phase_details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_checks_user_id on public.compliance_checks(user_id);
create index if not exists idx_checks_created_at on public.compliance_checks(created_at desc);
create index if not exists idx_checks_batch_id on public.compliance_checks(batch_id);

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
  combo_violations jsonb not null default '[]'::jsonb,
  industry_context text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_violations_check_id on public.violations(check_id);
create index if not exists idx_violations_severity on public.violations(severity);

create table if not exists public.batch_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  file_count integer not null default 0,
  status text not null default 'processing',
  total_employees integer not null default 0,
  violations_found integer not null default 0,
  created_at timestamptz not null default now()
);

-- ── Upload recovery / caching / learning ─────────────────────────────────────
create table if not exists public.temp_uploads (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  file_name text not null,
  raw_csv_content text not null,
  parsed_data jsonb not null,
  data_issues jsonb not null,
  suggested_mappings jsonb not null,
  warnings jsonb not null,
  status text not null default 'pending',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.analysis_cache (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  employee_fingerprint text not null,
  employee_name text,
  violations_detected integer not null default 0,
  violation_types jsonb not null default '[]'::jsonb,
  violation_severities jsonb not null default '{}'::jsonb,
  severity_breakdown jsonb not null default '{}'::jsonb,
  checked_by text,
  confidence_score numeric(5,2),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.compliance_patterns (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  pattern_signature text not null,
  violation_types jsonb not null default '[]'::jsonb,
  severity_breakdown jsonb not null default '{}'::jsonb,
  accuracy_score numeric(5,2) not null default 0,
  state text,                                 -- Indian state / union territory
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, pattern_signature)
);

-- ── Copilot / chat ───────────────────────────────────────────────────────────
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  analysis_id uuid references public.compliance_checks(id) on delete set null,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  file_urls jsonb not null default '[]'::jsonb,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.copilot_actions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  analysis_id uuid references public.compliance_checks(id) on delete cascade,
  action_type text,
  parsed_intent jsonb,
  command_text text,
  preview jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.copilot_analytics (
  id uuid primary key default gen_random_uuid(),
  user_id text references public.users(id) on delete cascade,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.correction_files (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  check_id uuid references public.compliance_checks(id) on delete cascade,
  batch_id uuid,
  export_format text not null default 'generic',
  file_name text not null,
  correction_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  invited_by text references public.users(id) on delete set null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.webhook_logs (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  event_type text,
  payload jsonb,
  response_status integer,
  created_at timestamptz not null default now()
);

-- ── India law chunks (pgvector RAG corpus) ───────────────────────────────────
create table if not exists public.law_chunks (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  title text not null,
  jurisdiction text not null,
  state text,
  city text,
  effective_date date not null,
  expires_date date,
  version text not null,
  keywords text[] not null,
  category text not null,
  wage_order integer,
  section text,
  content text not null,
  embedding vector(1536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source, version)
);

create index if not exists law_chunks_embedding_idx
on public.law_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create or replace function public.match_law_chunks(
  query_embedding vector(1536),
  match_count integer default 6,
  filter_effective_date date default null,
  filter_city text default null,
  filter_state text default null
)
returns table (
  id uuid, source text, title text, jurisdiction text, state text, city text,
  effective_date date, expires_date date, version text, keywords text[],
  category text, wage_order integer, section text, content text, similarity float
)
language plpgsql as $$
begin
  return query
  select
    c.id, c.source, c.title, c.jurisdiction, c.state, c.city,
    c.effective_date, c.expires_date, c.version, c.keywords,
    c.category, c.wage_order, c.section, c.content,
    (1 - (c.embedding <=> query_embedding))::float as similarity
  from public.law_chunks c
  where
    (filter_effective_date is null or (
      c.effective_date <= filter_effective_date
      and (c.expires_date is null or c.expires_date > filter_effective_date)
    ))
    and ((filter_city is null and c.city is null) or
         (filter_city is not null and (c.city is null or c.city = filter_city)))
    and (filter_state is null or c.state = filter_state)
  order by c.embedding <=> query_embedding
  limit match_count;
end;
$$;

-- ── Row Level Security ───────────────────────────────────────────────────────
-- Application queries use the service-role client. Policies below cover the
-- anon client where a Clerk session maps to auth.uid()::text.
alter table public.users enable row level security;
alter table public.compliance_checks enable row level security;
alter table public.violations enable row level security;
alter table public.batch_uploads enable row level security;
alter table public.temp_uploads enable row level security;
alter table public.analysis_cache enable row level security;
alter table public.compliance_patterns enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.copilot_actions enable row level security;
alter table public.copilot_analytics enable row level security;
alter table public.correction_files enable row level security;
alter table public.webhook_logs enable row level security;

drop policy if exists "users_self" on public.users;
create policy "users_self" on public.users
  for all using (id = auth.uid()::text) with check (id = auth.uid()::text);

drop policy if exists "checks_owner" on public.compliance_checks;
create policy "checks_owner" on public.compliance_checks
  for all using (user_id = auth.uid()::text) with check (user_id = auth.uid()::text);

drop policy if exists "violations_owner" on public.violations;
create policy "violations_owner" on public.violations
  for all using (exists (
    select 1 from public.compliance_checks c
    where c.id = check_id and c.user_id = auth.uid()::text
  )) with check (exists (
    select 1 from public.compliance_checks c
    where c.id = check_id and c.user_id = auth.uid()::text
  ));
