import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";
import {
  importKanoSurveyForProject,
  listKanoResponsesForProject,
  savePhase4FrameworkScore,
  suggestFrameworkScores,
} from "@/lib/data/phase4-repository";
import { buildFrameworkComparison } from "@/lib/frameworks/comparison";

const FrameworksPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("suggest"),
    framework: z.enum(["ice", "moscow", "value_vs_effort", "kano"]),
  }),
  z.object({
    action: z.literal("save"),
    opportunityId: z.string().min(1),
    framework: z.enum(["ice", "moscow", "value_vs_effort", "kano"]),
    inputs: z.record(z.unknown()),
  }),
  z.object({
    action: z.literal("kano_sample"),
  }),
  z.object({
    action: z.literal("kano_survey"),
    rows: z
      .array(
        z.object({
          opportunityId: z.string().optional(),
          feature: z.string().optional(),
          functional: z.string().min(1),
          dysfunctional: z.string().min(1),
          respondent: z.string().optional(),
        })
      )
      .min(1),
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

  const [opportunities, scores, kanoResponses] = await Promise.all([
    listOpportunitiesForProject(user.id, projectId),
    listFrameworkScoresForProject(user.id, projectId),
    listKanoResponsesForProject(user.id, projectId),
  ]);

  const comparison = buildFrameworkComparison(opportunities, scores);

  return NextResponse.json({
    project,
    opportunities,
    scores,
    kanoResponses,
    comparison,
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
    const parsed = FrameworksPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid framework request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "suggest") {
      await suggestFrameworkScores(user.id, projectId, parsed.data.framework);
    } else if (parsed.data.action === "save") {
      await savePhase4FrameworkScore({
        userId: user.id,
        projectId,
        opportunityId: parsed.data.opportunityId,
        framework: parsed.data.framework,
        inputs: parsed.data.inputs,
      });
    } else if (parsed.data.action === "kano_sample") {
      await importKanoSurveyForProject({
        userId: user.id,
        projectId,
        rows: [],
        useSample: true,
      });
    } else {
      await importKanoSurveyForProject({
        userId: user.id,
        projectId,
        rows: parsed.data.rows,
      });
    }

    const [opportunities, scores, kanoResponses] = await Promise.all([
      listOpportunitiesForProject(user.id, projectId),
      listFrameworkScoresForProject(user.id, projectId),
      listKanoResponsesForProject(user.id, projectId),
    ]);

    return NextResponse.json({
      opportunities,
      scores,
      kanoResponses,
      comparison: buildFrameworkComparison(opportunities, scores),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Framework operation failed.",
      },
      { status: 400 }
    );
  }
}
