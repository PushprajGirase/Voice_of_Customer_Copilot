import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  createManualRoadmapItem,
  generateRoadmapFromRice,
  listRoadmapItemsForProject,
} from "@/lib/data/phase3-repository";

const RoadmapPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"),
  }),
  z.object({
    action: z.literal("create_manual"),
    bucket: z.enum(["now", "next", "later"]),
    title: z.string().min(3).max(160),
    reason: z.string().min(5).max(800),
    successMetric: z.string().min(5).max(500),
  }),
]);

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

  const items = await listRoadmapItemsForProject(user.id, projectId);
  return NextResponse.json({ project, items });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId } = await context.params;

  try {
    const body = await request.json();
    const parsed = RoadmapPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid roadmap request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "generate") {
      const items = await generateRoadmapFromRice(user.id, projectId);
      return NextResponse.json({ items }, { status: 201 });
    }

    const item = await createManualRoadmapItem(
      user.id,
      projectId,
      parsed.data
    );
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Roadmap action failed." },
      { status: 400 }
    );
  }
}
