import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  createManualTheme,
  generateThemesForProject,
  listAnalysisRunsForProject,
  listThemesForProject,
  mergeThemes,
  splitTheme,
} from "@/lib/data/phase2-repository";

const ThemesPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"),
    resumeRunId: z.string().optional(),
  }),
  z.object({
    action: z.literal("create_manual"),
    name: z.string().min(3).max(140),
    description: z.string().min(5).max(600),
    severity: z.enum(["critical", "high", "medium", "low"]).default("medium"),
    feedbackIds: z.array(z.string()).default([]),
  }),
  z.object({
    action: z.literal("merge"),
    themeIds: z.array(z.string()).min(2),
    mergedName: z.string().min(3).max(140),
    mergedDescription: z.string().min(5).max(600),
    severity: z.enum(["critical", "high", "medium", "low"]).optional(),
  }),
  z.object({
    action: z.literal("split"),
    themeId: z.string().min(1),
    groupAName: z.string().min(3).max(140),
    groupADescription: z.string().min(3).max(600),
    groupAFeedbackIds: z.array(z.string()).min(1),
    groupBName: z.string().min(3).max(140),
    groupBDescription: z.string().min(3).max(600),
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

  const [themes, runs] = await Promise.all([
    listThemesForProject(user.id, projectId),
    listAnalysisRunsForProject(user.id, projectId),
  ]);

  return NextResponse.json({
    project,
    themes,
    runs: runs.filter((r) => r.kind === "themes"),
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
    const parsed = ThemesPostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid themes request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "generate") {
      const result = await generateThemesForProject(user.id, projectId, {
        resumeRunId: parsed.data.resumeRunId,
      });
      return NextResponse.json(result, { status: 201 });
    }

    if (parsed.data.action === "create_manual") {
      const theme = await createManualTheme(user.id, projectId, parsed.data);
      return NextResponse.json({ theme }, { status: 201 });
    }

    if (parsed.data.action === "merge") {
      const theme = await mergeThemes(user.id, projectId, parsed.data);
      return NextResponse.json({ theme }, { status: 200 });
    }

    const splitResult = await splitTheme(user.id, projectId, parsed.data);
    return NextResponse.json(splitResult, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Themes operation failed.",
      },
      { status: 400 }
    );
  }
}
