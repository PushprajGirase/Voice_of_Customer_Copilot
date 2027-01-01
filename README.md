# 🎙️ VoC Copilot: Evidence-Backed Product Intelligence

> Turn messy customer feedback in **English, Hindi, and Hinglish** into **evidence-backed product decisions**, from raw CSV to an approved roadmap and PDF report, with every insight traceable to a real customer quote.



<div align="center">
  
   <a href="https://voice-of-customer-copilot.onrender.com"><b>🔗 Live Demo - Click Here</b></a>
  
</div>



## 📑 Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Database](#3-database)
4. [Tools & Technologies](#4-tools--technologies)
5. [Key Insights](#5-key-insights)
6. [How to Run the Project](#6-how-to-run-the-project)
7. [Results & Conclusion](#7-results--conclusion)
8. [API Reference](#8-api-reference)
9. [Future Work](#9-future-work)
10. [Author & Contact](#10-author--contact)

---

## 1. Project Overview

**VoC Copilot** is a Voice-of-Customer analysis tool for Product Managers. It guides a PM through one connected workflow, with a human review step at every stage:

```text
Import feedback → Clean & redact PII → SWOT → Themes & pain points
      → Opportunities (RICE) → More frameworks → Dashboard → Roadmap → PDF report
```

| Phase | What it delivers | Route |
|---|---|---|
| **1. Foundation** | Auth, project setup, CSV/Excel/pasted-text import with column mapping, deterministic cleaning pipeline, feedback table and charts | `/projects/[id]` |
| **2. Analysis** | SWOT matrix with approval gate, themes and pain points, swappable LLM layer | `/swot`, `/themes` |
| **3. Decisions** | Opportunities with RICE scoring, analytics dashboard, Now/Next/Later roadmap, PDF report | `/opportunities`, `/dashboard`, `/roadmap`, `/report` |
| **4. Frameworks** | ICE, MoSCoW, Value vs Effort, Kano, plus a cross-framework disagreement view | `/prioritisation` |
| **5. Quality & Scale** | Evals harness, scheduled imports, inbound webhooks | `/evals`, `/integrations` |

All routes above are under `/projects/[id]/`.

---

## 2. Problem Statement

Product teams receive feedback from many places: app store reviews, support tickets, surveys, and social posts. Turning it into decisions is hard because:

- **Feedback is messy and multilingual.** Reviews mix English, Hindi (Devanagari), and Hinglish, and generic tools often mangle or ignore the non-English text.
- **Manual analysis is slow and biased.** Tagging hundreds of comments by hand takes days, and the loudest comment tends to win.
- **LLM summaries can't be trusted on their own.** Models may invent counts, paraphrase quotes that were never said, or present guesses as facts.
- **Privacy is a risk.** Raw feedback often contains emails and phone numbers that should never reach a model or a database.
- **Prioritisation is opaque.** A single framework hides disagreement, and roadmap items rarely trace back to customer evidence.

**VoC Copilot solves this** by letting code do the counting and verification, letting the LLM only propose themes, and requiring a human to approve every insight before it reaches the roadmap or report.

---

## 3. Database

| Layer | Technology | Purpose |
|---|---|---|
| **Primary database** | **Supabase (PostgreSQL)** with **Row Level Security (RLS)** | Stores projects, feedback, analyses, and user decisions, isolated per user. |
| **Authentication** | **Supabase Auth** (email and password) | Sign-up and sign-in. |
| **File storage** | **Supabase Storage** | Uploaded files such as CSV and Excel imports. |
| **Local fallback** | **Local Sandbox Mode** | If Supabase environment variables are missing, the app runs without a database account. |

**Schema migrations** live in `supabase/migrations/` and are applied in order:

| File | Adds |
|---|---|
| `0001_phase1.sql` | Foundation tables (auth-linked projects, feedback) |
| `0002` – `0004` | Phase 2–4 tables (analysis, prioritisation, and related data) |
| `0005_phase5.sql` | Evals and integrations |

**Data handling rules**

- **UTF-8 is preserved** for English, Devanagari, and Hinglish.
- **PII is redacted before storage or any LLM call**, replaced with `[EMAIL_REDACTED]` and `[PHONE_REDACTED]`.
- **Duplicates are removed** within a batch and across earlier imports of the same project.
- **Every item carries an origin badge:** `From data`, `Entered by user`, or `AI estimate`.

---

## 4. Tools & Technologies

| Category | Technologies |
|---|---|
| **Framework & language** | Next.js (App Router, dynamic `[id]` routes) and TypeScript |
| **Backend & Database** | Supabase: PostgreSQL, Auth, Row Level Security, Storage |
| **LLM providers** | Google **Gemini**, **OpenAI**, and **Anthropic**, swappable through `src/lib/llm/provider.ts` |
| **Validation** | **Zod** JSON-schema validation with retry-once on invalid output |
| **Offline analysis** | Local deterministic heuristic analyzer, used when no LLM key is set |
| **Charts** | **Recharts** (themes, sentiment, sources, RICE, ICE, Value vs Effort, Kano) |
| **Reporting** | **jsPDF** and **jspdf-autotable**, plus Print / Vector PDF |
| **Prioritisation** | Pluggable `PrioritisationFrameworkModule` (`src/lib/frameworks/`) with RICE, ICE, MoSCoW, Value vs Effort, Kano |
| **Testing** | Cleaning unit tests, TypeScript type-check, production build |

---

## 5. Key Insights

- **Code counts, the LLM proposes.** Mention counts, sentiment, severity, frequency, trend, and affected segments are all computed in code, never by the model.
- **Quotes are verified.** Every representative quote is checked against the original feedback text. Quotes that don't match aren't shown, and Hindi and Hinglish quotes stay in their original script.
- **Honest labelling.** When competitor or market notes are missing, SWOT points are flagged **"AI hypothesis to validate"**. Missing RICE inputs show **"Not enough data"** instead of a guess, and Kano classifications stay **Provisional**.
- **Human-in-the-loop gates.** Every item can be approved, rejected, edited, merged, or split. Themes stay locked until the SWOT is approved, and the report contains **approved items only**.
- **Reach is not mention count.** Mention count is kept separate from Reach, and Effort (person-months) is entered by the user.
- **Frameworks can disagree.** The comparison view shows where RICE, ICE, MoSCoW, Value vs Effort, and Kano rank an item differently, so the PM knows what to examine.
- **Every chart click shows evidence.** Clicking any chart item on the dashboard opens the customer feedback behind it.
- **Privacy first.** PII is masked before persistence and before any LLM call.
- **Works without keys.** Local Sandbox Mode and the heuristic analyzer let the full flow run without Supabase or an LLM API key.
- **Small datasets are flagged.** A warning banner appears when fewer than 30 feedback items are imported.

---

## 6. How to Run the Project

### Prerequisites

- Node.js 18+ and npm
- *(Optional)* A Supabase project for persistent auth, database, and storage
- *(Optional)* A Gemini, OpenAI, or Anthropic API key for LLM analysis

### Option A: Quick start (Local Sandbox Mode)

No accounts or keys needed.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** and click **Quick-Start with Demo PM Account (Local Sandbox)**, or create an account. You can also load the labelled **Sample Dataset (Dummy Data)** from the import screen.

### Option B: Connect Supabase (Auth, Postgres RLS, Storage)

1. Create a Supabase project.
2. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```
3. Fill in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   ```
4. In the Supabase **SQL Editor**, run `supabase/migrations/0001_phase1.sql` through `0005_phase5.sql` in order.
5. Restart the dev server:
   ```bash
   npm run dev
   ```
   The app now switches automatically from Local Sandbox Mode to Supabase Auth, RLS, and Storage.

### Option C: Enable a live LLM

Add one provider key to `.env.local` (use the variable names listed in `.env.example`). Without a key, the local heuristic analyzer is used.

### Verification

| Command | Purpose |
|---|---|
| `npm run test:cleaning` | Cleaning pipeline unit tests |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build |

> ⚠️ Never commit `.env.local` or your `SUPABASE_SERVICE_ROLE_KEY`.

---

## 7. Results & Conclusion

### What has been delivered

- ✅ **End-to-end workflow** across 5 phases, from import to approved PDF report.
- ✅ **Multilingual support** for English, Hindi, and Hinglish with UTF-8 preserved.
- ✅ **Five prioritisation frameworks** (RICE, ICE, MoSCoW, Value vs Effort, Kano) with a disagreement view.
- ✅ **Evidence traceability:** every chart, theme, and roadmap item links back to verified customer quotes.
- ✅ **Built-in evals harness** with a 54-item multilingual sample benchmark.

### Measured quality (Evals)

The `/projects/[id]/evals` page requires **50+ manually tagged items** and calculates the following in code. Each run stores its `promptVersion`.

| Metric | What it measures |
|---|---|
| **Theme Precision** | Share of predicted themes that are correct |
| **Theme Recall** | Share of true themes that were found |
| **Sentiment Accuracy** | Agreement with human sentiment labels |
| **Quote Validity Rate** | Share of quotes that exist verbatim in the source feedback |

> 📝 Add your latest run's numbers here once you have them, for example: *Theme Precision __%, Recall __%, Sentiment Accuracy __%, Quote Validity __%.*

### Conclusion

VoC Copilot shows that an LLM can be useful for product research when it is **constrained**: code handles counts and quote verification, and humans approve the decisions. The result is a prioritised roadmap a PM can defend, because every item traces to real customer words.

---

## 8. API Reference

The app's main pages are Next.js routes. Its data and analysis logic lives in `src/lib/`, and the LLM layer is in `src/lib/llm/provider.ts`.

### Inbound Webhook

```
POST /api/integrations/webhook/[projectId]
```

Receives feedback from Zendesk, Intercom, Play Store, or any custom feed. It needs an authenticated webhook endpoint, created from the **Integrations** page. Every payload goes through the same **PII-masking and deduplication** pipeline as manual imports.

### Scheduled Imports

Configured in the UI at `/projects/[id]/integrations`:

| Setting | Options |
|---|---|
| Feed type | CSV or JSON |
| Frequency | `hourly`, `daily`, `weekly` |
| Manual trigger | **Run Now** |

### Application Routes

| Route | Purpose |
|---|---|
| `/projects/[id]` | Import, cleaning, feedback table, charts |
| `/projects/[id]/swot` | SWOT matrix and approval gate |
| `/projects/[id]/themes` | Themes and pain points |
| `/projects/[id]/opportunities` | Problem statements, solutions, RICE |
| `/projects/[id]/prioritisation` | ICE, MoSCoW, Value vs Effort, Kano, comparison |
| `/projects/[id]/dashboard` | Interactive analytics dashboard |
| `/projects/[id]/roadmap` | Now / Next / Later board |
| `/projects/[id]/report` | Report preview and PDF download |
| `/projects/[id]/evals` | Evals harness |
| `/projects/[id]/integrations` | Schedules and webhooks |

> 📝 If you have other server routes, such as LLM analysis endpoints, add their methods, request bodies, and responses here.

---

## 9. Future Work

- [ ] Add native connectors (Zendesk, Intercom, Google Play) in addition to webhooks.
- [ ] Expand the evals benchmark beyond 54 items and add more languages and regional dialects.
- [ ] Track eval results over time to compare prompt versions and LLM providers.
- [ ] Add team collaboration: shared projects, comments, and role-based approvals.
- [ ] Add alerts when a theme's volume or sentiment changes sharply.
- [ ] Track shipped roadmap items against later feedback to close the loop.
- [ ] Support audio and call-transcript feedback.
- [ ] Add one-click export to Jira, Linear, or Notion.

---

## 10. Author & Contact

- **Project**: # 🎙️ VoC Copilot: Evidence-Backed Product Intelligence

> Turn messy customer feedback in **English, Hindi, and Hinglish** into **evidence-backed product decisions**, from raw CSV to an approved roadmap and PDF report, with every insight traceable to a real customer quote.

## 📑 Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Database](#3-database)
4. [Tools & Technologies](#4-tools--technologies)
5. [Key Insights](#5-key-insights)
6. [How to Run the Project](#6-how-to-run-the-project)
7. [Results & Conclusion](#7-results--conclusion)
8. [API Reference](#8-api-reference)
9. [Future Work](#9-future-work)
10. [Author & Contact](#10-author--contact)

---

## 1. Project Overview

**VoC Copilot** is a Voice-of-Customer analysis tool for Product Managers. It guides a PM through one connected workflow, with a human review step at every stage:

```text
Import feedback → Clean & redact PII → SWOT → Themes & pain points
      → Opportunities (RICE) → More frameworks → Dashboard → Roadmap → PDF report
```

| Phase | What it delivers | Route |
|---|---|---|
| **1. Foundation** | Auth, project setup, CSV/Excel/pasted-text import with column mapping, deterministic cleaning pipeline, feedback table and charts | `/projects/[id]` |
| **2. Analysis** | SWOT matrix with approval gate, themes and pain points, swappable LLM layer | `/swot`, `/themes` |
| **3. Decisions** | Opportunities with RICE scoring, analytics dashboard, Now/Next/Later roadmap, PDF report | `/opportunities`, `/dashboard`, `/roadmap`, `/report` |
| **4. Frameworks** | ICE, MoSCoW, Value vs Effort, Kano, plus a cross-framework disagreement view | `/prioritisation` |
| **5. Quality & Scale** | Evals harness, scheduled imports, inbound webhooks | `/evals`, `/integrations` |

All routes above are under `/projects/[id]/`.

---

## 2. Problem Statement

Product teams receive feedback from many places: app store reviews, support tickets, surveys, and social posts. Turning it into decisions is hard because:

- **Feedback is messy and multilingual.** Reviews mix English, Hindi (Devanagari), and Hinglish, and generic tools often mangle or ignore the non-English text.
- **Manual analysis is slow and biased.** Tagging hundreds of comments by hand takes days, and the loudest comment tends to win.
- **LLM summaries can't be trusted on their own.** Models may invent counts, paraphrase quotes that were never said, or present guesses as facts.
- **Privacy is a risk.** Raw feedback often contains emails and phone numbers that should never reach a model or a database.
- **Prioritisation is opaque.** A single framework hides disagreement, and roadmap items rarely trace back to customer evidence.

**VoC Copilot solves this** by letting code do the counting and verification, letting the LLM only propose themes, and requiring a human to approve every insight before it reaches the roadmap or report.

---

## 3. Database

| Layer | Technology | Purpose |
|---|---|---|
| **Primary database** | **Supabase (PostgreSQL)** with **Row Level Security (RLS)** | Stores projects, feedback, analyses, and user decisions, isolated per user. |
| **Authentication** | **Supabase Auth** (email and password) | Sign-up and sign-in. |
| **File storage** | **Supabase Storage** | Uploaded files such as CSV and Excel imports. |
| **Local fallback** | **Local Sandbox Mode** | If Supabase environment variables are missing, the app runs without a database account. |

**Schema migrations** live in `supabase/migrations/` and are applied in order:

| File | Adds |
|---|---|
| `0001_phase1.sql` | Foundation tables (auth-linked projects, feedback) |
| `0002` – `0004` | Phase 2–4 tables (analysis, prioritisation, and related data) |
| `0005_phase5.sql` | Evals and integrations |

**Data handling rules**

- **UTF-8 is preserved** for English, Devanagari, and Hinglish.
- **PII is redacted before storage or any LLM call**, replaced with `[EMAIL_REDACTED]` and `[PHONE_REDACTED]`.
- **Duplicates are removed** within a batch and across earlier imports of the same project.
- **Every item carries an origin badge:** `From data`, `Entered by user`, or `AI estimate`.

---

## 4. Tools & Technologies

| Category | Technologies |
|---|---|
| **Framework & language** | Next.js (App Router, dynamic `[id]` routes) and TypeScript |
| **Backend & Database** | Supabase: PostgreSQL, Auth, Row Level Security, Storage |
| **LLM providers** | Google **Gemini**, **OpenAI**, and **Anthropic**, swappable through `src/lib/llm/provider.ts` |
| **Validation** | **Zod** JSON-schema validation with retry-once on invalid output |
| **Offline analysis** | Local deterministic heuristic analyzer, used when no LLM key is set |
| **Charts** | **Recharts** (themes, sentiment, sources, RICE, ICE, Value vs Effort, Kano) |
| **Reporting** | **jsPDF** and **jspdf-autotable**, plus Print / Vector PDF |
| **Prioritisation** | Pluggable `PrioritisationFrameworkModule` (`src/lib/frameworks/`) with RICE, ICE, MoSCoW, Value vs Effort, Kano |
| **Testing** | Cleaning unit tests, TypeScript type-check, production build |

---

## 5. Key Insights

- **Code counts, the LLM proposes.** Mention counts, sentiment, severity, frequency, trend, and affected segments are all computed in code, never by the model.
- **Quotes are verified.** Every representative quote is checked against the original feedback text. Quotes that don't match aren't shown, and Hindi and Hinglish quotes stay in their original script.
- **Honest labelling.** When competitor or market notes are missing, SWOT points are flagged **"AI hypothesis to validate"**. Missing RICE inputs show **"Not enough data"** instead of a guess, and Kano classifications stay **Provisional**.
- **Human-in-the-loop gates.** Every item can be approved, rejected, edited, merged, or split. Themes stay locked until the SWOT is approved, and the report contains **approved items only**.
- **Reach is not mention count.** Mention count is kept separate from Reach, and Effort (person-months) is entered by the user.
- **Frameworks can disagree.** The comparison view shows where RICE, ICE, MoSCoW, Value vs Effort, and Kano rank an item differently, so the PM knows what to examine.
- **Every chart click shows evidence.** Clicking any chart item on the dashboard opens the customer feedback behind it.
- **Privacy first.** PII is masked before persistence and before any LLM call.
- **Works without keys.** Local Sandbox Mode and the heuristic analyzer let the full flow run without Supabase or an LLM API key.
- **Small datasets are flagged.** A warning banner appears when fewer than 30 feedback items are imported.

---

## 6. How to Run the Project

### Prerequisites

- Node.js 18+ and npm
- *(Optional)* A Supabase project for persistent auth, database, and storage
- *(Optional)* A Gemini, OpenAI, or Anthropic API key for LLM analysis

### Option A: Quick start (Local Sandbox Mode)

No accounts or keys needed.

```bash
npm install
npm run dev
```

Open **http://localhost:3000** and click **Quick-Start with Demo PM Account (Local Sandbox)**, or create an account. You can also load the labelled **Sample Dataset (Dummy Data)** from the import screen.

### Option B: Connect Supabase (Auth, Postgres RLS, Storage)

1. Create a Supabase project.
2. Copy the example environment file:
   ```bash
   cp .env.example .env.local
   ```
3. Fill in `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
   ```
4. In the Supabase **SQL Editor**, run `supabase/migrations/0001_phase1.sql` through `0005_phase5.sql` in order.
5. Restart the dev server:
   ```bash
   npm run dev
   ```
   The app now switches automatically from Local Sandbox Mode to Supabase Auth, RLS, and Storage.

### Option C: Enable a live LLM

Add one provider key to `.env.local` (use the variable names listed in `.env.example`). Without a key, the local heuristic analyzer is used.

### Verification

| Command | Purpose |
|---|---|
| `npm run test:cleaning` | Cleaning pipeline unit tests |
| `npx tsc --noEmit` | Type check |
| `npm run build` | Production build |

> ⚠️ Never commit `.env.local` or your `SUPABASE_SERVICE_ROLE_KEY`.

---

## 7. Results & Conclusion

### What has been delivered

- ✅ **End-to-end workflow** across 5 phases, from import to approved PDF report.
- ✅ **Multilingual support** for English, Hindi, and Hinglish with UTF-8 preserved.
- ✅ **Five prioritisation frameworks** (RICE, ICE, MoSCoW, Value vs Effort, Kano) with a disagreement view.
- ✅ **Evidence traceability:** every chart, theme, and roadmap item links back to verified customer quotes.
- ✅ **Built-in evals harness** with a 54-item multilingual sample benchmark.

### Measured quality (Evals)

The `/projects/[id]/evals` page requires **50+ manually tagged items** and calculates the following in code. Each run stores its `promptVersion`.

| Metric | What it measures |
|---|---|
| **Theme Precision** | Share of predicted themes that are correct |
| **Theme Recall** | Share of true themes that were found |
| **Sentiment Accuracy** | Agreement with human sentiment labels |
| **Quote Validity Rate** | Share of quotes that exist verbatim in the source feedback |

> 📝 Add your latest run's numbers here once you have them, for example: *Theme Precision __%, Recall __%, Sentiment Accuracy __%, Quote Validity __%.*

### Conclusion

VoC Copilot shows that an LLM can be useful for product research when it is **constrained**: code handles counts and quote verification, and humans approve the decisions. The result is a prioritised roadmap a PM can defend, because every item traces to real customer words.

---

## 8. API Reference

The app's main pages are Next.js routes. Its data and analysis logic lives in `src/lib/`, and the LLM layer is in `src/lib/llm/provider.ts`.

### Inbound Webhook

```
POST /api/integrations/webhook/[projectId]
```

Receives feedback from Zendesk, Intercom, Play Store, or any custom feed. It needs an authenticated webhook endpoint, created from the **Integrations** page. Every payload goes through the same **PII-masking and deduplication** pipeline as manual imports.

### Scheduled Imports

Configured in the UI at `/projects/[id]/integrations`:

| Setting | Options |
|---|---|
| Feed type | CSV or JSON |
| Frequency | `hourly`, `daily`, `weekly` |
| Manual trigger | **Run Now** |

### Application Routes

| Route | Purpose |
|---|---|
| `/projects/[id]` | Import, cleaning, feedback table, charts |
| `/projects/[id]/swot` | SWOT matrix and approval gate |
| `/projects/[id]/themes` | Themes and pain points |
| `/projects/[id]/opportunities` | Problem statements, solutions, RICE |
| `/projects/[id]/prioritisation` | ICE, MoSCoW, Value vs Effort, Kano, comparison |
| `/projects/[id]/dashboard` | Interactive analytics dashboard |
| `/projects/[id]/roadmap` | Now / Next / Later board |
| `/projects/[id]/report` | Report preview and PDF download |
| `/projects/[id]/evals` | Evals harness |
| `/projects/[id]/integrations` | Schedules and webhooks |

> 📝 If you have other server routes, such as LLM analysis endpoints, add their methods, request bodies, and responses here.

---

## 9. Future Work

- [ ] Add native connectors (Zendesk, Intercom, Google Play) in addition to webhooks.
- [ ] Expand the evals benchmark beyond 54 items and add more languages and regional dialects.
- [ ] Track eval results over time to compare prompt versions and LLM providers.
- [ ] Add team collaboration: shared projects, comments, and role-based approvals.
- [ ] Add alerts when a theme's volume or sentiment changes sharply.
- [ ] Track shipped roadmap items against later feedback to close the loop.
- [ ] Support audio and call-transcript feedback.
- [ ] Add one-click export to Jira, Linear, or Notion.

---

## 10. Author & Contact

- **Project**: Voice of Customer Copilot
- **Author**: Pushpraj Girase
- **GitHub**: [github.com/PushprajGirase/Voice_of_Customer_Copilot](https://github.com/PushprajGirase/Voice_of_Customer_Copilot)
- **Email**: pushprajgirase489@gmail.com
- **LinkedIn**:https://www.linkedin.com/in/pushpraj-giraseCopilot
- **Author**: Pushpraj Girase
- **GitHub**: [github.com/PushprajGirase/Voice_of_Customer_Copilot](https://github.com/PushprajGirase/Voice_of_Customer_Copilot)
- **Email**: pushprajgirase489@gmail.com
- **LinkedIn**:https://www.linkedin.com/in/pushpraj-girase/
