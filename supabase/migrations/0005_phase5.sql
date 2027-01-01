-- VoC Copilot - Phase 5 Database Schema (Evals, Scheduled Imports, Integrations)
-- Run in Supabase SQL Editor or via `supabase db push`

-- 1. Eval Runs
create table if not exists public.eval_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  dataset_name text not null,
  prompt_version text not null,
  provider_name text not null,
  total_items integer not null check (total_items >= 50),
  theme_precision numeric(5, 2) not null,
  theme_recall numeric(5, 2) not null,
  sentiment_accuracy numeric(5, 2) not null,
  quote_validity_rate numeric(5, 2) not null,
  failures jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_eval_runs_project_id on public.eval_runs(project_id);

alter table public.eval_runs enable row level security;

create policy "Users can view their own eval runs"
  on public.eval_runs for select
  using (auth.uid() = user_id);

create policy "Users can insert their own eval runs"
  on public.eval_runs for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

-- 2. Scheduled Imports
create table if not exists public.scheduled_imports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  connector_type text not null check (connector_type in ('csv_url', 'json_feed', 'app_store_feed')),
  feed_url text not null,
  cadence text not null check (cadence in ('hourly', 'daily', 'weekly')),
  column_mapping jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  last_run_at timestamptz,
  next_run_at timestamptz,
  last_status text,
  last_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_scheduled_imports_project on public.scheduled_imports(project_id);

alter table public.scheduled_imports enable row level security;

create policy "Users can manage their own scheduled imports"
  on public.scheduled_imports for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

-- 3. Integrations (Webhook & External Connectors)
create table if not exists public.project_integrations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('webhook', 'zendesk', 'intercom', 'play_store')),
  label text not null,
  webhook_token text not null,
  enabled boolean not null default true,
  last_event_at timestamptz,
  events_received integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_integrations_project on public.project_integrations(project_id);

alter table public.project_integrations enable row level security;

create policy "Users can manage their own project integrations"
  on public.project_integrations for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );
