import { notFound } from "next/navigation";
import Link from "next/link";
import { UploadCloud } from "lucide-react";
import { requireSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
  listImportsForProject,
} from "@/lib/data/repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { FeedbackExplorer } from "@/components/feedback/feedback-explorer";

export default async function ProjectFeedbackPage({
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

  const [items, imports] = await Promise.all([
    listFeedbackForProject(user.id, project.id),
    listImportsForProject(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Workflow Step 3 • Evidence Repository
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Cleaned Feedback & Analytics
          </h1>
          <p className="text-sm text-slate-600">
            Every row is PII-masked, deduplicated, and assigned a verifiable
            feedback ID.
          </p>
        </div>

        <Link
          href={`/projects/${project.id}/import`}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <UploadCloud className="h-4 w-4 text-indigo-600" />
          Import More Feedback
        </Link>
      </div>

      <FeedbackExplorer project={project} items={items} imports={imports} />
    </ProjectAppShell>
  );
}
