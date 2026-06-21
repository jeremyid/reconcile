-- Reconcile — database schema
--
-- Run in the Supabase SQL editor (or via the CLI) to provision the tables that
-- persist reconciliation runs. Designed around Supabase Auth: every row is
-- owned by a user and protected by Row Level Security so the public anon key
-- (shipped to the browser) can only ever read/write that user's own data.

-- A single reconciliation run: the inputs' provenance + the computed summary.
create table if not exists public.reconciliations (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  created_at      timestamptz not null default now(),
  -- Provenance of the two datasets.
  bank_source     text,            -- e.g. Drive file name
  bank_file_id    text,            -- Drive file id, if applicable
  quickbooks_source text,          -- uploaded file name
  currency        text not null default 'SGD',
  -- Headline figures (see ReconciliationSummary in the app).
  bank_count                integer not null default 0,
  quickbooks_count          integer not null default 0,
  matched_count             integer not null default 0,
  unmatched_bank_count      integer not null default 0,
  unmatched_quickbooks_count integer not null default 0,
  bank_total      numeric(18, 2) not null default 0,
  quickbooks_total numeric(18, 2) not null default 0,
  difference      numeric(18, 2) not null default 0,
  -- Full unreconciled-item payload for re-rendering / re-export.
  exceptions      jsonb not null default '[]'::jsonb
);

create index if not exists reconciliations_user_id_created_idx
  on public.reconciliations (user_id, created_at desc);

-- Row Level Security: users see and modify only their own runs.
alter table public.reconciliations enable row level security;

drop policy if exists "own reconciliations - select" on public.reconciliations;
create policy "own reconciliations - select"
  on public.reconciliations for select
  using (auth.uid() = user_id);

drop policy if exists "own reconciliations - insert" on public.reconciliations;
create policy "own reconciliations - insert"
  on public.reconciliations for insert
  with check (auth.uid() = user_id);

drop policy if exists "own reconciliations - delete" on public.reconciliations;
create policy "own reconciliations - delete"
  on public.reconciliations for delete
  using (auth.uid() = user_id);
