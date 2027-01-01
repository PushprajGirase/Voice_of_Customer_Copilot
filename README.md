# VoC Copilot — Evidence-Backed Product Intelligence

VoC Copilot turns messy customer feedback (English, Hindi, Hinglish) into evidence-backed product decisions.

## Phase 1 Scope (Implemented)
- **Authentication**: Email/password sign-in & sign-up via Supabase Auth (or Local Sandbox Mode when Supabase env vars are omitted).
- **Project Setup**: Company, product, industry, business goal, target users, optional competitors & market notes.
- **CSV / Excel / Pasted Text Import**: Interactive column mapping (`text`, `date`, `rating`, `source`, `user_segment`) + clearly labelled **Sample Dataset (Dummy Data)**.
- **Deterministic Cleaning Pipeline**:
  - UTF-8 preservation for English, Hindi (Devanagari), and Hinglish.
  - PII redaction (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`) prior to persistence / any future LLM call.
  - Exact/normalized deduplication within batches and across project imports.
  - Warning banner when total feedback items are under 30.
- **Feedback Table & Graphics**: Interactive Recharts visual breakdown (by source, rating, language, and volume over time), filters, origin badges (`From data`, `Entered by user`, `AI estimate`), and per-item evidence drawer.

## Quick Start (Local Sandbox Mode)
```bash
npm install
npm run dev
```
Open `http://localhost:3000` and click **Quick-Start with Demo PM Account (Local Sandbox)** or create an account.

## Phase 2 Scope (Implemented)
- **SWOT First (`/projects/[id]/swot`)**: 2×2 matrix (`Strengths`, `Weaknesses`, `Opportunities`, `Threats`) with batch execution, mention counts calculated in code, verified exact quotes, `AI hypothesis to validate` flagging when competitor/market notes are absent, human review (`Approve`, `Reject`, `Edit`, `Add Manual Point`), and an explicit SWOT approval gate before unlocking Themes.
- **Themes & Pain Points (`/projects/[id]/themes`)**: Interactive Recharts Top Themes bar chart, sentiment/severity/frequency/trend/affected-segment calculations in code, code-verified representative quotes in original English/Hindi/Hinglish, and full human editing (`Merge`, `Split`, `Rename`, `Approve`, `Reject`, `Add Manual Theme`).
- **Swappable LLM Layer**: Server-side `Gemini`, `OpenAI`, and `Anthropic` providers with Zod JSON schema validation + retry-once (`src/lib/llm/provider.ts`), plus a local deterministic heuristic analyzer fallback when no LLM API key is set in `.env.local`.

## Phase 3 Scope (MVP — Implemented)
- **Opportunities & RICE (`/projects/[id]/opportunities`)**: Converts approved themes into problem statements and candidate solutions behind `PrioritisationFrameworkModule` (`src/lib/frameworks/types.ts`) and `RiceFramework` (`src/lib/frameworks/rice.ts`). Mention count is kept separate from Reach, Effort (person-months) is entered by the user, and missing inputs display `Not enough data`.
- **Analytics Dashboard (`/projects/[id]/dashboard`)**: Interactive SWOT 2×2 grid, Top Themes bar chart, Sentiment over time, Source breakdown, RICE ranking, and tracked product metrics. Clicking any chart item opens its verified customer evidence.
- **Roadmap (`/projects/[id]/roadmap`)**: Now / Next / Later decision board with reason, success metric, RICE score, and human approval controls.
- **PDF Report (`/projects/[id]/report`)**: Executive preview + downloadable PDF (`jsPDF` + `jspdf-autotable` and Print/Vector PDF) containing strictly approved items across all sections and an appendix of cited feedback IDs.

## Phase 4 Scope (Implemented)
- **Additional Prioritisation Frameworks (`/projects/[id]/prioritisation`)**: Modular `ICE`, `MoSCoW` (drag-and-drop board with AI suggestions + user decisions), `Value vs Effort` (2×2 matrix scatter), and `Kano` (survey upload with functional/dysfunctional pairs + standard 5×5 evaluation table; review-only classifications strictly marked `Provisional`).
- **Comparison & Disagreement View**: Compares ranks and tiers across RICE, ICE, MoSCoW, Value vs Effort, and Kano, highlighting where frameworks disagree.
- **Dashboard & Report Expansion**: Added ICE ranking, Value vs Effort scatter, MoSCoW board summary, and Kano chart (all clickable to open evidence) to the Dashboard and PDF Report.

## Phase 5 Scope (Implemented)
- **Evals Harness (`/projects/[id]/evals`)**: Enforces 50+ manually tagged items, calculates Theme Precision, Theme Recall, Sentiment Accuracy, and Quote Validity Rate in code, lists individual failures, and stores the `promptVersion` with every run (plus a 54-item multilingual sample benchmark).
- **Scheduled Imports & Integrations (`/projects/[id]/integrations`)**: Configure recurring CSV/JSON feed schedules (`hourly`, `daily`, `weekly`) with one-click `Run Now` sync, and create authenticated inbound webhook endpoints (`/api/integrations/webhook/[projectId]`) for Zendesk, Intercom, Play Store, or custom feeds—all routed through the PII-masking & deduplication pipeline.
- **PDF Report Integration**: Automatically surfaces the latest Eval Run metrics in Section 7 of the Report Preview & PDF export.

## Connecting Supabase (Auth, Postgres RLS & Storage)
1. Create a Supabase project and copy `.env.example` to `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
2. Run `supabase/migrations/0001_phase1.sql` through `0005_phase5.sql` inside your Supabase SQL Editor.
3. Restart `npm run dev` — the app automatically switches from Local Sandbox Mode to Supabase Auth + RLS + Storage.

## Verification
- Cleaning unit tests: `npm run test:cleaning`
- Type check: `npx tsc --noEmit`
- Production build: `npm run build`
