import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import {
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";
import { listKanoResponsesForProject } from "@/lib/data/phase4-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { PrioritisationWorkspace } from "@/components/prioritisation/prioritisation-workspace";

export default async function ProjectPrioritisationPage({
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

  const [opportunities, scores, kanoResponses, feedbackItems] =
    await Promise.all([
      listOpportunitiesForProject(user.id, project.id),
      listFrameworkScoresForProject(user.id, project.id),
      listKanoResponsesForProject(user.id, project.id),
      listFeedbackForProject(user.id, project.id),
    ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 10 • Phase 4 Multi-Framework Prioritisation
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          ICE, MoSCoW, Value vs Effort, Kano & Comparison
        </h1>
        <p className="text-sm text-slate-600">
          Score opportunities across multiple frameworks behind a shared
          interface and inspect where rankings disagree.
        </p>
      </div>

      <PrioritisationWorkspace
        project={project}
        initialOpportunities={opportunities}
        initialScores={scores}
        initialKanoResponses={kanoResponses}
        feedbackItems={feedbackItems}
      />
    </ProjectAppShell>
  );
}
