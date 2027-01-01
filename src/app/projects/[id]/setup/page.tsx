import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { ProjectSetupForm } from "@/components/projects/project-setup-form";

export default async function ProjectSetupPage({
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

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 1 • Project Setup
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          {project.product}
        </h1>
        <p className="text-sm text-slate-600">
          Update company context, business goals, and optional competitor notes.
        </p>
      </div>

      <ProjectSetupForm existingProject={project} />
    </ProjectAppShell>
  );
}
