import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
  listImportsForProject,
} from "@/lib/data/repository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId } = await context.params;

  const project = await getProjectForUser(user.id, projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const [feedbackItems, imports] = await Promise.all([
    listFeedbackForProject(user.id, projectId),
    listImportsForProject(user.id, projectId),
  ]);

  return NextResponse.json({ project, feedbackItems, imports });
}
