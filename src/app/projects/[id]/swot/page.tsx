import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import {
  listAnalysisRunsForProject,
  listSwotPointsForProject,
} from "@/lib/data/phase2-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { SwotWorkspace } from "@/components/swot/swot-workspace";

export default async function ProjectSwotPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireSessionUser();
  const { id } = await params;
  const project = await getProjectForUser(user.id, id);

  if (!project) {
    notFound();
  }

  const [points, runs, feedbackItems] = await Promise.all([
    listSwotPointsForProject(user.id, project.id),
    listAnalysisRunsForProject(user.id, project.id),
    listFeedbackForProject(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 4 • Phase 2 SWOT First
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Evidence-Backed SWOT Matrix
        </h1>
        <p className="text-sm text-slate-600">
          Strengths and Weaknesses come from customer feedback; Opportunities
          and Threats reflect your competitor/market context or AI hypotheses.
        </p>
      </div>

      <SwotWorkspace
        project={project}
        initialPoints={points}
        initialRuns={runs.filter((r) => r.kind === "swot")}
        feedbackItems={feedbackItems}
      />
    </ProjectAppShell>
  );
}
