import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import {
  listAnalysisRunsForProject,
  listThemesForProject,
} from "@/lib/data/phase2-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { ThemesWorkspace } from "@/components/themes/themes-workspace";

export default async function ProjectThemesPage({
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

  const [themes, runs, feedbackItems] = await Promise.all([
    listThemesForProject(user.id, project.id),
    listAnalysisRunsForProject(user.id, project.id),
    listFeedbackForProject(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 5 • Phase 2 Themes & Pain Points
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Themes, Pain Points & Verified Quotes
        </h1>
        <p className="text-sm text-slate-600">
          Review clustered themes with code-calculated frequency, sentiment,
          severity, trend, and affected segments. Merge, split, rename, or
          approve each cluster.
        </p>
      </div>

      <ThemesWorkspace
        project={project}
        initialThemes={themes}
        initialRuns={runs.filter((r) => r.kind === "themes")}
        feedbackItems={feedbackItems}
      />
    </ProjectAppShell>
  );
}
