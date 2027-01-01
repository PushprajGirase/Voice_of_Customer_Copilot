import { WorkflowSidebar } from "@/components/layout/workflow-sidebar";
import type { Project, UserSession } from "@/lib/types";

export function ProjectAppShell({
  project,
  user,
  children,
}: {
  project: Project;
  user: UserSession;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f6f8fc]">
      <WorkflowSidebar project={project} user={user} />
      <main className="lg:pl-68">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
