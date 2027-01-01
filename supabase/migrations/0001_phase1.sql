-- VoC Copilot - Phase 1 Database Schema & Row-Level Security
-- Run in Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- 1. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null,
  product text not null,
  industry text not null,
  business_goal text not null,
  target_users text not null,
  competitors text,
  market_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_user_id on public.projects(user_id);

alter table public.projects enable row level security;

create policy "Users can view their own projects"
  on public.projects for select
  using (auth.uid() = user_id);

create policy "Users can insert their own projects"
  on public.projects for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own projects"
  on public.projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own projects"
  on public.projects for delete
  using (auth.uid() = user_id);

-- 2. Imports
create table if not exists public.imports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  source_type text not null check (source_type in ('csv', 'xlsx', 'paste', 'sample')),
  storage_path text,
  column_mapping jsonb not null default '{}'::jsonb,
  total_rows integer not null default 0,
  kept_rows integer not null default 0,
  duplicates_removed integer not null default 0,
  pii_masked_count integer not null default 0,
  status text not null default 'completed' check (status in ('completed', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_imports_project_id on public.imports(project_id);
create index if not exists idx_imports_user_id on public.imports(user_id);

alter table public.imports enable row level security;

create policy "Users can view their own imports"
  on public.imports for select
  using (auth.uid() = user_id);

create policy "Users can insert their own imports"
  on public.imports for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete their own imports"
  on public.imports for delete
  using (auth.uid() = user_id);

-- 3. Feedback Items
create table if not exists public.feedback_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  import_id uuid not null references public.imports(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  feedback_code text not null,
  cleaned_text text not null,
  text_hash text not null,
  feedback_date date,
  rating numeric(3, 2),
  source text,
  user_segment text,
  language_hint text not null default 'english' check (language_hint in ('english', 'hindi', 'hinglish', 'mixed')),
  pii_masked_count integer not null default 0,
  pii_types text[] not null default '{}',
  origin_label text not null default 'From data' check (origin_label in ('From data', 'AI estimate', 'Entered by user')),
  raw_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(project_id, text_hash)
);

create index if not exists idx_feedback_project_id on public.feedback_items(project_id);
create index if not exists idx_feedback_user_id on public.feedback_items(user_id);
create index if not exists idx_feedback_source on public.feedback_items(project_id, source);
create index if not exists idx_feedback_date on public.feedback_items(project_id, feedback_date);

alter table public.feedback_items enable row level security;

create policy "Users can view their own feedback items"
  on public.feedback_items for select
  using (auth.uid() = user_id);

create policy "Users can insert their own feedback items"
  on public.feedback_items for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete their own feedback items"
  on public.feedback_items for delete
  using (auth.uid() = user_id);

-- 4. Product Metrics Events
create table if not exists public.product_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  event_name text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_events_user_id on public.product_events(user_id);

alter table public.product_events enable row level security;

create policy "Users can view their own product events"
  on public.product_events for select
  using (auth.uid() = user_id);

create policy "Users can insert their own product events"
  on public.product_events for insert
  with check (auth.uid() = user_id);

-- 5. Storage bucket for raw import files (private per user folder `<user_id>/...`)
insert into storage.buckets (id, name, public)
values ('raw-imports', 'raw-imports', false)
on conflict (id) do nothing;

create policy "Users can upload their own raw imports"
  on storage.objects for insert
  with check (
    bucket_id = 'raw-imports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can read their own raw imports"
  on storage.objects for select
  using (
    bucket_id = 'raw-imports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own raw imports"
  on storage.objects for delete
  using (
    bucket_id = 'raw-imports'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
