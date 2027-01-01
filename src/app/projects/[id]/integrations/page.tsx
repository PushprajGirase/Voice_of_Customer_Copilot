import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  listIntegrationsForProject,
  listScheduledImportsForProject,
} from "@/lib/data/phase5-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { IntegrationsWorkspace } from "@/components/integrations/integrations-workspace";

export default async function ProjectIntegrationsPage({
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

  const [schedules, integrations] = await Promise.all([
    listScheduledImportsForProject(user.id, project.id),
    listIntegrationsForProject(user.id, project.id),
  ]);

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 12 • Phase 5 Automation & Connectors
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Scheduled Imports & Integrations
        </h1>
        <p className="text-sm text-slate-600">
          Automate recurring CSV/JSON feedback ingestion and connect Zendesk,
          Intercom, or custom webhooks through the PII-masking pipeline.
        </p>
      </div>

      <IntegrationsWorkspace
        project={project}
        initialSchedules={schedules}
        initialIntegrations={integrations}
      />
    </ProjectAppShell>
  );
}
