import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  createManualOpportunity,
  generateOpportunitiesForProject,
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";

const OpportunitiesPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"),
  }),
  z.object({
    action: z.literal("create_manual"),
    title: z.string().min(3).max(160),
    problemStatement: z.string().min(5).max(800),
    candidateSolution: z.string().min(5).max(800),
    targetSegment: z.string().max(120).optional().nullable(),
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

  const [opportunities, riceScores] = await Promise.all([
    listOpportunitiesForProject(user.id, projectId),
    listFrameworkScoresForProject(user.id, projectId, "rice"),
  ]);

  return NextResponse.json({ project, opportunities, riceScores });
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
    const parsed = OpportunitiesPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "generate") {
      const result = await generateOpportunitiesForProject(user.id, projectId);
      return NextResponse.json(result, { status: 201 });
    }

    const created = await createManualOpportunity(
      user.id,
      projectId,
      parsed.data
    );
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to process opportunities.",
      },
      { status: 400 }
    );
  }
}
