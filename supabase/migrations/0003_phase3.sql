-- VoC Copilot - Phase 3 Database Schema (Opportunities, Framework Scores, Roadmap Items, Reports)
-- Run in Supabase SQL Editor or via `supabase db push`

-- 1. Opportunities (Problem statements & candidate solutions converted from approved themes)
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  theme_id uuid references public.themes(id) on delete set null,
  title text not null,
  problem_statement text not null,
  candidate_solution text not null,
  target_segment text,
  evidence jsonb not null default '[]'::jsonb,
  mention_count integer not null default 0,
  origin_label text not null default 'AI estimate' check (origin_label in ('From data', 'AI estimate', 'Entered by user')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  edited_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_opportunities_project_id on public.opportunities(project_id);

alter table public.opportunities enable row level security;

create policy "Users can view their own opportunities"
  on public.opportunities for select
  using (auth.uid() = user_id);

create policy "Users can insert their own opportunities"
  on public.opportunities for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own opportunities"
  on public.opportunities for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own opportunities"
  on public.opportunities for delete
  using (auth.uid() = user_id);

-- 2. Framework Scores (Shared table across RICE, ICE, MoSCoW, Kano, Value vs Effort)
create table if not exists public.framework_scores (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  framework text not null check (framework in ('rice', 'ice', 'moscow', 'kano', 'value_vs_effort')),
  inputs jsonb not null default '{}'::jsonb,
  calculated_score numeric(12, 2),
  category_label text,
  rationale text,
  is_provisional boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(opportunity_id, framework)
);

create index if not exists idx_framework_scores_project_id on public.framework_scores(project_id);

alter table public.framework_scores enable row level security;

create policy "Users can view their own framework scores"
  on public.framework_scores for select
  using (auth.uid() = user_id);

create policy "Users can insert their own framework scores"
  on public.framework_scores for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own framework scores"
  on public.framework_scores for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own framework scores"
  on public.framework_scores for delete
  using (auth.uid() = user_id);

-- 3. Roadmap Items (Now / Next / Later)
create table if not exists public.roadmap_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null check (bucket in ('now', 'next', 'later')),
  title text not null,
  reason text not null,
  success_metric text not null,
  rice_score numeric(12, 2),
  evidence_codes text[] not null default '{}',
  origin_label text not null default 'AI estimate' check (origin_label in ('From data', 'AI estimate', 'Entered by user')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_roadmap_items_project_id on public.roadmap_items(project_id);

alter table public.roadmap_items enable row level security;

create policy "Users can view their own roadmap items"
  on public.roadmap_items for select
  using (auth.uid() = user_id);

create policy "Users can insert their own roadmap items"
  on public.roadmap_items for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own roadmap items"
  on public.roadmap_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own roadmap items"
  on public.roadmap_items for delete
  using (auth.uid() = user_id);

-- 4. Reports (Download history & snapshots)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  summary_stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_project_id on public.reports(project_id);

alter table public.reports enable row level security;

create policy "Users can view their own reports"
  on public.reports for select
  using (auth.uid() = user_id);

create policy "Users can insert their own reports"
  on public.reports for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );
