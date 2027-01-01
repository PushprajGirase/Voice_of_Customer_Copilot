import { notFound } from "next/navigation";
import { requireSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  listOpportunitiesForProject,
  listRoadmapItemsForProject,
} from "@/lib/data/phase3-repository";
import { ProjectAppShell } from "@/components/layout/app-shell";
import { RoadmapWorkspace } from "@/components/roadmap/roadmap-workspace";

export default async function ProjectRoadmapPage({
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

  const [items, opportunities] = await Promise.all([
    listRoadmapItemsForProject(user.id, project.id),
    listOpportunitiesForProject(user.id, project.id),
  ]);

  const approvedOppsCount = opportunities.filter(
    (o) => o.status === "approved"
  ).length;

  return (
    <ProjectAppShell project={project} user={user}>
      <div className="mb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Workflow Step 8 • Now / Next / Later
        </span>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          Evidence-Backed Product Roadmap
        </h1>
        <p className="text-sm text-slate-600">
          Organise approved initiatives into Now, Next, and Later with clear
          rationale and measurable success metrics.
        </p>
      </div>

      <RoadmapWorkspace
        project={project}
        initialItems={items}
        approvedOppsCount={approvedOppsCount}
      />
    </ProjectAppShell>
  );
}
