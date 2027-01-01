import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import {
  getProjectForUser,
  listFeedbackForProject,
  listImportsForProject,
} from "@/lib/data/repository";
import {
  listSwotPointsForProject,
  listThemesForProject,
} from "@/lib/data/phase2-repository";
import {
  getProductMetricsSummary,
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
  listReportsForProject,
  listRoadmapItemsForProject,
  recordReportDownload,
} from "@/lib/data/phase3-repository";

const RecordDownloadSchema = z.object({
  title: z.string().min(3).max(200),
  summaryStats: z.record(z.unknown()).default({}),
});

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

  const [
    imports,
    feedbackItems,
    swotPoints,
    themes,
    opportunities,
    riceScores,
    roadmapItems,
    reports,
    metrics,
  ] = await Promise.all([
    listImportsForProject(user.id, projectId),
    listFeedbackForProject(user.id, projectId),
    listSwotPointsForProject(user.id, projectId),
    listThemesForProject(user.id, projectId),
    listOpportunitiesForProject(user.id, projectId),
    listFrameworkScoresForProject(user.id, projectId, "rice"),
    listRoadmapItemsForProject(user.id, projectId),
    listReportsForProject(user.id, projectId),
    getProductMetricsSummary(user.id, projectId),
  ]);

  // Only approved items appear in the official report payload
  return NextResponse.json({
    project,
    imports,
    feedbackItems,
    approvedSwot: swotPoints.filter((s) => s.status === "approved"),
    approvedThemes: themes.filter((t) => t.status === "approved"),
    approvedOpportunities: opportunities.filter((o) => o.status === "approved"),
    riceScores,
    approvedRoadmap: roadmapItems.filter((r) => r.status === "approved"),
    reports,
    metrics,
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
    const parsed = RecordDownloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report download log payload." },
        { status: 400 }
      );
    }
    const report = await recordReportDownload(
      user.id,
      projectId,
      parsed.data.title,
      parsed.data.summaryStats
    );
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to log report." },
      { status: 400 }
    );
  }
}
