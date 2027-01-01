import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  deleteRoadmapItem,
  updateRoadmapItem,
} from "@/lib/data/phase3-repository";

const RoadmapPatchSchema = z.object({
  bucket: z.enum(["now", "next", "later"]).optional(),
  title: z.string().min(3).max(160).optional(),
  reason: z.string().min(5).max(800).optional(),
  successMetric: z.string().min(5).max(500).optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, itemId } = await context.params;

  try {
    const body = await request.json();
    const parsed = RoadmapPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid roadmap update." },
        { status: 400 }
      );
    }
    const item = await updateRoadmapItem(
      user.id,
      projectId,
      itemId,
      parsed.data
    );
    return NextResponse.json({ item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; itemId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, itemId } = await context.params;

  try {
    await deleteRoadmapItem(user.id, projectId, itemId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 400 }
    );
  }
}
