import { requireSessionUser } from "@/lib/data/auth";
import { listProjectsForUser } from "@/lib/data/repository";
import { ProjectsDashboard } from "@/components/projects/projects-dashboard";

export default async function ProjectsPage() {
  const user = await requireSessionUser();
  const projects = await listProjectsForUser(user.id);

  return <ProjectsDashboard initialProjects={projects} user={user} />;
}
