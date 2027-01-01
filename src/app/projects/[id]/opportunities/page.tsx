import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import { listThemesForProject } from "@/lib/data/phase2-repository";
import {
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { OpportunitiesRiceWorkspace } from "@/components/opportunities/opportunities-rice-workspace";

export default async function ProjectOpportunitiesPage({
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

  const [opportunities, scores, themes, feedbackItems] = await Promise.all([
    listOpportunitiesForProject(user.id, project.id),
    listFrameworkScoresForProject(user.id, project.id, "rice"),
    listThemesForProject(user.id, project.id),
    listFeedbackForProject(user.id, project.id),
  ]);

  const approvedThemesCount = themes.filter(
    (t) => t.status === "approved"
  ).length;

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 6 • Opportunities & RICE
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Opportunities & RICE Prioritisation
        </h1>
        <p className="text-sm text-slate-600">
          Convert approved themes into problem statements and candidate
          solutions, then enter effort in person-months to calculate RICE scores.
        </p>
      </div>

      <OpportunitiesRiceWorkspace
        project={project}
        initialOpportunities={opportunities}
        initialScores={scores}
        approvedThemesCount={approvedThemesCount}
        feedbackItems={feedbackItems}
      />
    </ProjectAppShell>
  );
}
