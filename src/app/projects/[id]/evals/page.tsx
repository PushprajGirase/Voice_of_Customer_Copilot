import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import { listEvalRunsForProject } from "@/lib/data/phase5-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { EvalsWorkspace } from "@/components/evals/evals-workspace";

export default async function ProjectEvalsPage({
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

  const runs = await listEvalRunsForProject(user.id, project.id);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 11 • Phase 5 Evaluation Harness
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          VoC Quality Evals & Prompt Versioning
        </h1>
        <p className="text-sm text-slate-600">
          Benchmark theme precision & recall, sentiment accuracy, and quote
          validity against 50+ manually tagged feedback items.
        </p>
      </div>

      <EvalsWorkspace project={project} initialRuns={runs} />
    </ProjectAppShell>
  );
}
