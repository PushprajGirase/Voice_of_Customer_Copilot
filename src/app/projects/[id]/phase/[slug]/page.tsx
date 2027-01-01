import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, ArrowLeft, Sparkles } from "lucide-react";
import { requireSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import { ProjectAppShell } from "@/components/layout/app-shell";

const PHASE_DETAILS: Record<
  string,
  { title: string; phase: string; summary: string }
> = {
  swot: {
    title: "SWOT Analysis (Evidence-Backed)",
    phase: "Phase 2",
    summary:
      "Strengths and Weaknesses extracted from verified feedback quotes; Opportunities and Threats grounded in your competitor/market notes or explicitly flagged as AI hypotheses.",
  },
  themes: {
    title: "Themes & Pain Points",
    phase: "Phase 2",
    summary:
      "Cluster feedback with sentiment, severity, frequency, trend, affected segment, and code-verified quotes. Supports merge, split, rename, and human approval.",
  },
  opportunities: {
    title: "Opportunities & Candidate Solutions",
    phase: "Phase 2",
    summary:
      "Convert approved themes into structured problem statements and candidate solutions linked back to source feedback IDs.",
  },
  prioritisation: {
    title: "Prioritisation Frameworks",
    phase: "Phase 3–4",
    summary:
      "RICE (Phase 3 MVP), followed by ICE, MoSCoW drag-and-drop board, Kano, Value vs Effort 2x2 matrix, and framework disagreement comparison (Phase 4).",
  },
  roadmap: {
    title: "Now / Next / Later Roadmap",
    phase: "Phase 3",
    summary:
      "Build an evidence-backed Now / Next / Later roadmap with rationale, owner-editable decisions, and measurable success metrics.",
  },
  report: {
    title: "Executive PDF Report",
    phase: "Phase 3",
    summary:
      "Preview and download a defensible PDF report containing only approved items, charts, SWOT, roadmap, and cited feedback IDs.",
  },
  evals: {
    title: "Evaluation Harness",
    phase: "Phase 5",
    summary:
      "Upload 50+ manually tagged feedback items to measure theme precision/recall, sentiment accuracy, quote validity rate, and prompt versions.",
  },
};

export default async function UpcomingPhasePage({
  params,
}: {
  params: Promise<{ id: string; slug: string }>;
}) {
  const user = await requireSessionUser();
  const { id, slug } = await params;
  const project = await getProjectForUser(user.id, id);

  if (!project) {
    notFound();
  }

  const info = PHASE_DETAILS[slug];
  if (!info) {
    notFound();
  }

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mx-auto max-w-2xl py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Lock className="h-6 w-6" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" />
            Scheduled for {info.phase}
          </span>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            {info.title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {info.summary}
          </p>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            Currently in <strong>Phase 1</strong> (Login, Project Setup, CSV
            Import, Cleaning, and Feedback Table). Approve Phase 1 to unlock{" "}
            {info.phase}.
          </div>

          <div className="mt-6 flex justify-center gap-3">
            <Link
              href={`/projects/${project.id}/feedback`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Feedback Table
            </Link>
          </div>
        </div>
      </div>
    </ProjectAppShell>
  );
}
