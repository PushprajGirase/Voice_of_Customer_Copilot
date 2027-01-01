import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  deleteProjectForUser,
  getProjectForUser,
  updateProjectForUser,
} from "@/lib/data/repository";

const ProjectUpdateSchema = z.object({
  company: z.string().min(1, "Company name is required.").max(140),
  product: z.string().min(1, "Product name is required.").max(140),
  industry: z.string().min(1, "Industry is required.").max(140),
  businessGoal: z.string().min(3, "Business goal is required.").max(1000),
  targetUsers: z.string().min(3, "Target users are required.").max(1000),
  competitors: z.string().max(1000).optional().nullable(),
  marketNotes: z.string().max(3000).optional().nullable(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const project = await getProjectForUser(user.id, id);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ project });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = ProjectUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid project data." },
        { status: 400 }
      );
    }

    const project = await updateProjectForUser(user.id, id, parsed.data);
    return NextResponse.json({ project });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update project.";
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;

  try {
    await deleteProjectForUser(user.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete project." },
      { status: 500 }
    );
  }
}
