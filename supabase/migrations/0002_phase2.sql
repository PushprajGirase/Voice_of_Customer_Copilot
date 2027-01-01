-- VoC Copilot - Phase 2 Database Schema (SWOT, Themes, Verified Links, Analysis Runs)
-- Run in Supabase SQL Editor or via `supabase db push`

alter table public.projects
  add column if not exists swot_approved_at timestamptz;

-- 1. Analysis Runs (tracks batched LLM / heuristic execution with progress & resume)
create table if not exists public.analysis_runs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('swot', 'themes')),
  provider_name text not null,
  prompt_version text not null,
  total_batches integer not null default 1,
  completed_batches integer not null default 0,
  processed_feedback_ids jsonb not null default '[]'::jsonb,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_analysis_runs_project_id on public.analysis_runs(project_id);

alter table public.analysis_runs enable row level security;

create policy "Users can view their own analysis runs"
  on public.analysis_runs for select
  using (auth.uid() = user_id);

create policy "Users can insert their own analysis runs"
  on public.analysis_runs for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own analysis runs"
  on public.analysis_runs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. SWOT Points
create table if not exists public.swot_points (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  quadrant text not null check (quadrant in ('strength', 'weakness', 'opportunity', 'threat')),
  title text not null,
  description text not null,
  evidence jsonb not null default '[]'::jsonb,
  mention_count integer not null default 0,
  confidence text not null default 'not_enough_data' check (confidence in ('high', 'medium', 'low', 'not_enough_data')),
  is_hypothesis boolean not null default false,
  origin_label text not null default 'AI estimate' check (origin_label in ('From data', 'AI estimate', 'Entered by user')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  edited_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_swot_points_project_id on public.swot_points(project_id);

alter table public.swot_points enable row level security;

create policy "Users can view their own swot points"
  on public.swot_points for select
  using (auth.uid() = user_id);

create policy "Users can insert their own swot points"
  on public.swot_points for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own swot points"
  on public.swot_points for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own swot points"
  on public.swot_points for delete
  using (auth.uid() = user_id);

-- 3. Themes & Pain Points
create table if not exists public.themes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null,
  sentiment text not null default 'mixed' check (sentiment in ('positive', 'negative', 'neutral', 'mixed')),
  severity text not null default 'medium' check (severity in ('critical', 'high', 'medium', 'low')),
  severity_origin text not null default 'AI estimate' check (severity_origin in ('From data', 'AI estimate', 'Entered by user')),
  trend text not null default 'not_enough_data' check (trend in ('rising', 'falling', 'stable', 'not_enough_data')),
  affected_segments text[] not null default '{}',
  mention_count integer not null default 0,
  percentage numeric(5, 2) not null default 0,
  verified_quotes jsonb not null default '[]'::jsonb,
  origin_label text not null default 'AI estimate' check (origin_label in ('From data', 'AI estimate', 'Entered by user')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  edited_by_user boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_themes_project_id on public.themes(project_id);

alter table public.themes enable row level security;

create policy "Users can view their own themes"
  on public.themes for select
  using (auth.uid() = user_id);

create policy "Users can insert their own themes"
  on public.themes for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can update their own themes"
  on public.themes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own themes"
  on public.themes for delete
  using (auth.uid() = user_id);

-- 4. Theme-to-Feedback Links
create table if not exists public.theme_feedback_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  theme_id uuid not null references public.themes(id) on delete cascade,
  feedback_id uuid not null references public.feedback_items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  quote text not null,
  verified boolean not null default true,
  created_at timestamptz not null default now(),
  unique(theme_id, feedback_id)
);

create index if not exists idx_theme_links_theme_id on public.theme_feedback_links(theme_id);
create index if not exists idx_theme_links_feedback_id on public.theme_feedback_links(feedback_id);

alter table public.theme_feedback_links enable row level security;

create policy "Users can view their own theme links"
  on public.theme_feedback_links for select
  using (auth.uid() = user_id);

create policy "Users can insert their own theme links"
  on public.theme_feedback_links for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete their own theme links"
  on public.theme_feedback_links for delete
  using (auth.uid() = user_id);
