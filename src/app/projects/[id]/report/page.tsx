import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
  listImportsForProject,
} from "@/lib/data/repository";
import {
  listSwotPointsForProject,
  listThemesForProject,
} from "@/lib/data/phase2-repository";
import {
  getProductMetricsSummary,
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
  listReportsForProject,
  listRoadmapItemsForProject,
} from "@/lib/data/phase3-repository";
import { listEvalRunsForProject } from "@/lib/data/phase5-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { ReportWorkspace } from "@/components/report/report-workspace";

export default async function ProjectReportPage({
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
    imports,
    feedbackItems,
    swotPoints,
    themes,
    opportunities,
    riceScores,
    roadmapItems,
    reports,
    metrics,
    evalRuns,
  ] = await Promise.all([
    listImportsForProject(user.id, project.id),
    listFeedbackForProject(user.id, project.id),
    listSwotPointsForProject(user.id, project.id),
    listThemesForProject(user.id, project.id),
    listOpportunitiesForProject(user.id, project.id),
    listFrameworkScoresForProject(user.id, project.id),
    listRoadmapItemsForProject(user.id, project.id),
    listReportsForProject(user.id, project.id),
    getProductMetricsSummary(user.id, project.id),
    listEvalRunsForProject(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="no-print mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 9 • Executive Report
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          PDF Report Preview & Export
        </h1>
        <p className="text-sm text-slate-600">
          Defensible executive readout including only approved insights, RICE
          scores, roadmap items, and cited feedback IDs.
        </p>
      </div>

      <ReportWorkspace
        project={project}
        imports={imports}
        feedbackItems={feedbackItems}
        approvedSwot={swotPoints.filter((s) => s.status === "approved")}
        approvedThemes={themes.filter((t) => t.status === "approved")}
        approvedOpportunities={opportunities.filter(
          (o) => o.status === "approved"
        )}
        riceScores={riceScores}
        approvedRoadmap={roadmapItems.filter((r) => r.status === "approved")}
        initialReports={reports}
        metrics={metrics}
        latestEvalRun={evalRuns[0] ?? null}
      />
    </ProjectAppShell>
  );
}
