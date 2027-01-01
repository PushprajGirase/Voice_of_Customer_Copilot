import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  createManualSwotPoint,
  generateSwotForProject,
  listAnalysisRunsForProject,
  listSwotPointsForProject,
  setSwotApprovalGate,
} from "@/lib/data/phase2-repository";

const SwotPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"),
    resumeRunId: z.string().optional(),
  }),
  z.object({
    action: z.literal("create_manual"),
    quadrant: z.enum(["strength", "weakness", "opportunity", "threat"]),
    title: z.string().min(3).max(160),
    description: z.string().min(5).max(800),
    feedbackCodes: z.array(z.string()).optional(),
  }),
  z.object({
    action: z.literal("approve_gate"),
    approved: z.boolean(),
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

  const [points, runs] = await Promise.all([
    listSwotPointsForProject(user.id, projectId),
    listAnalysisRunsForProject(user.id, projectId),
  ]);

  return NextResponse.json({
    project,
    points,
    runs: runs.filter((r) => r.kind === "swot"),
  });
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
    const parsed = SwotPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid SWOT request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "generate") {
      const result = await generateSwotForProject(user.id, projectId, {
        resumeRunId: parsed.data.resumeRunId,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (parsed.data.action === "create_manual") {
      const point = await createManualSwotPoint(user.id, projectId, {
        quadrant: parsed.data.quadrant,
        title: parsed.data.title,
        description: parsed.data.description,
        feedbackCodes: parsed.data.feedbackCodes,
      });
      return NextResponse.json({ point }, { status: 201 });
    }

    const swotApprovedAt = await setSwotApprovalGate(
      user.id,
      projectId,
      parsed.data.approved
    );
    return NextResponse.json({ swotApprovedAt });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "SWOT operation failed." },
      { status: 400 }
    );
  }
}
