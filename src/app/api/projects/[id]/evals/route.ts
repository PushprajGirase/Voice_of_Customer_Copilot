import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  executeAndSaveEvalRun,
  listEvalRunsForProject,
} from "@/lib/data/phase5-repository";
import { MINIMUM_EVAL_ITEMS } from "@/lib/evals/eval-runner";

const EvalPostSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("sample"),
    promptVersion: z.string().min(1).max(80),
  }),
  z.object({
    mode: z.literal("uploaded"),
    datasetName: z.string().min(1).max(160),
    promptVersion: z.string().min(1).max(80),
    items: z
      .array(
        z.object({
          itemCode: z.string().min(1),
          text: z.string().min(3),
          expectedTheme: z.string().min(2),
          expectedSentiment: z.enum(["positive", "negative", "neutral", "mixed"]),
        })
      )
      .min(
        MINIMUM_EVAL_ITEMS,
        `Upload at least ${MINIMUM_EVAL_ITEMS} manually tagged items to run an evaluation.`
      ),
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

  const runs = await listEvalRunsForProject(user.id, projectId);
  return NextResponse.json({ project, runs });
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
    const parsed = EvalPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid eval payload." },
        { status: 400 }
      );
    }

    const run = await executeAndSaveEvalRun({
      userId: user.id,
      projectId,
      datasetName:
        parsed.data.mode === "sample"
          ? "Sample 54-Item Golden Eval Set (DUMMY DATA)"
          : parsed.data.datasetName,
      promptVersion: parsed.data.promptVersion,
      items: parsed.data.mode === "uploaded" ? parsed.data.items : undefined,
      useSample: parsed.data.mode === "sample",
    });

    return NextResponse.json({ run }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Evaluation failed." },
      { status: 400 }
    );
  }
}
