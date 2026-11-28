create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  invited_by text not null,
  invited_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'activated')),
  activated_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_invitations_email on public.invitations(email);
create index if not exists idx_invitations_status on public.invitations(status);

-- No RLS needed — only service role accesses this table
