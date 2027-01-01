import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listImportsForProject,
} from "@/lib/data/repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { ImportWorkspace } from "@/components/import/import-workspace";

export default async function ProjectImportPage({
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

  const imports = await listImportsForProject(user.id, project.id);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 2 • Import & Cleaning
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Ingest & Sanitize Customer Feedback
        </h1>
        <p className="text-sm text-slate-600">
          Map columns, automatically redact emails & phone numbers, deduplicate
          rows, and store clean evidence.
        </p>
      </div>

      <ImportWorkspace
        project={project}
        initialImports={imports}
        existingFeedbackCount={project.feedbackCount ?? 0}
      />
    </ProjectAppShell>
  );
}
