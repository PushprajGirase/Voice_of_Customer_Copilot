import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  deleteSwotPoint,
  updateSwotPoint,
} from "@/lib/data/phase2-repository";

const SwotPatchSchema = z.object({
  quadrant: z
    .enum(["strength", "weakness", "opportunity", "threat"])
    .optional(),
  title: z.string().min(3).max(160).optional(),
  description: z.string().min(5).max(800).optional(),
  confidence: z
    .enum(["high", "medium", "low", "not_enough_data"])
    .optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  isHypothesis: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; pointId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, pointId } = await context.params;

  try {
    const body = await request.json();
    const parsed = SwotPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid SWOT update." },
        { status: 400 }
      );
    }
    const point = await updateSwotPoint(
      user.id,
      projectId,
      pointId,
      parsed.data
    );
    return NextResponse.json({ point });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update point." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; pointId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, pointId } = await context.params;

  try {
    await deleteSwotPoint(user.id, projectId, pointId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete point." },
      { status: 400 }
    );
  }
}
