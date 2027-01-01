import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  deleteOpportunity,
  updateOpportunity,
  upsertRiceScore,
} from "@/lib/data/phase3-repository";
import type { OriginLabel, RiceInputsPayload } from "@/lib/types";

const OriginEnum = z.enum(["From data", "AI estimate", "Entered by user"]);

const OppPatchSchema = z.object({
  title: z.string().min(3).max(160).optional(),
  problemStatement: z.string().min(5).max(800).optional(),
  candidateSolution: z.string().min(5).max(800).optional(),
  targetSegment: z.string().max(120).optional().nullable(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  rice: z
    .object({
      reach: z.number().min(0).nullable(),
      reachOrigin: OriginEnum,
      impact: z
        .union([
          z.literal(0.25),
          z.literal(0.5),
          z.literal(1),
          z.literal(2),
          z.literal(3),
        ])
        .nullable(),
      impactOrigin: OriginEnum,
      confidence: z.number().min(0).max(100).nullable(),
      confidenceOrigin: OriginEnum,
      effort: z.number().min(0).nullable(),
      effortOrigin: OriginEnum,
    })
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; oppId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, oppId } = await context.params;

  try {
    const body = await request.json();
    const parsed = OppPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    let opportunity = null;
    if (
      parsed.data.title !== undefined ||
      parsed.data.problemStatement !== undefined ||
      parsed.data.candidateSolution !== undefined ||
      parsed.data.targetSegment !== undefined ||
      parsed.data.status !== undefined
    ) {
      opportunity = await updateOpportunity(user.id, projectId, oppId, {
        title: parsed.data.title,
        problemStatement: parsed.data.problemStatement,
        candidateSolution: parsed.data.candidateSolution,
        targetSegment: parsed.data.targetSegment,
        status: parsed.data.status,
      });
    }

    let score = null;
    if (parsed.data.rice) {
      const ricePayload: RiceInputsPayload = {
        reach: parsed.data.rice.reach,
        reachOrigin: parsed.data.rice.reachOrigin as OriginLabel,
        impact: parsed.data.rice.impact,
        impactOrigin: parsed.data.rice.impactOrigin as OriginLabel,
        confidence: parsed.data.rice.confidence,
        confidenceOrigin: parsed.data.rice.confidenceOrigin as OriginLabel,
        effort: parsed.data.rice.effort,
        effortOrigin: parsed.data.rice.effortOrigin as OriginLabel,
      };
      score = await upsertRiceScore(user.id, projectId, oppId, ricePayload);
    }

    return NextResponse.json({ opportunity, score });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; oppId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, oppId } = await context.params;

  try {
    await deleteOpportunity(user.id, projectId, oppId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 400 }
    );
  }
}
