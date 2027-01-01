-- VoC Copilot - Phase 4 Database Schema (Kano Survey Responses)
-- Run in Supabase SQL Editor or via `supabase db push`

create table if not exists public.kano_survey_responses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  respondent_label text,
  functional_answer text not null check (functional_answer in ('like', 'expect', 'neutral', 'tolerate', 'dislike')),
  dysfunctional_answer text not null check (dysfunctional_answer in ('like', 'expect', 'neutral', 'tolerate', 'dislike')),
  evaluated_category text not null check (evaluated_category in ('M', 'O', 'A', 'I', 'R', 'Q')),
  created_at timestamptz not null default now()
);

create index if not exists idx_kano_responses_project on public.kano_survey_responses(project_id);
create index if not exists idx_kano_responses_opp on public.kano_survey_responses(opportunity_id);

alter table public.kano_survey_responses enable row level security;

create policy "Users can view their own kano survey responses"
  on public.kano_survey_responses for select
  using (auth.uid() = user_id);

create policy "Users can insert their own kano survey responses"
  on public.kano_survey_responses for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

create policy "Users can delete their own kano survey responses"
  on public.kano_survey_responses for delete
  using (auth.uid() = user_id);
