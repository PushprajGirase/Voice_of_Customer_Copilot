import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import {
  listSwotPointsForProject,
  listThemesForProject,
} from "@/lib/data/phase2-repository";
import {
  getProductMetricsSummary,
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { AnalyticsDashboard } from "@/components/dashboard/analytics-dashboard";

export default async function ProjectDashboardPage({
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

  const [
    feedbackItems,
    swotPoints,
    themes,
    opportunities,
    allFrameworkScores,
    metrics,
  ] = await Promise.all([
    listFeedbackForProject(user.id, project.id),
    listSwotPointsForProject(user.id, project.id),
    listThemesForProject(user.id, project.id),
    listOpportunitiesForProject(user.id, project.id),
    listFrameworkScoresForProject(user.id, project.id),
    getProductMetricsSummary(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 7 • Executive Analytics Dashboard
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Product Intelligence Dashboard
        </h1>
        <p className="text-sm text-slate-600">
          Click any SWOT card or chart item to inspect its underlying customer
          feedback quotes.
        </p>
      </div>

      <AnalyticsDashboard
        project={project}
        feedbackItems={feedbackItems}
        swotPoints={swotPoints}
        themes={themes}
        opportunities={opportunities}
        frameworkScores={allFrameworkScores}
        metrics={metrics}
      />
    </ProjectAppShell>
  );
}
