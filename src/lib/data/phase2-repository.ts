import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getProjectForUser,
  listFeedbackForProject,
} from "@/lib/data/repository";
import { mutateSandboxDb, readSandboxDb } from "@/lib/data/sandbox-store";
import {
  ANALYSIS_BATCH_SIZE,
  runSwotBatchAnalysis,
  SWOT_PROMPT_VERSION,
} from "@/lib/analysis/swot-analyzer";
import {
  runThemeBatchAnalysis,
  THEME_PROMPT_VERSION,
} from "@/lib/analysis/theme-analyzer";
import {
  calculateSwotConfidence,
  calculateThemeMetrics,
} from "@/lib/analysis/metrics-calculator";
import { verifyEvidenceBatch } from "@/lib/analysis/quote-verifier";
import type {
  AnalysisRun,
  FeedbackItem,
  OriginLabel,
  ReviewStatus,
  SwotConfidence,
  SwotPoint,
  SwotQuadrant,
  Theme,
  ThemeFeedbackLink,
  ThemeSeverity,
  VerifiedQuoteEvidence,
} from "@/lib/types";

interface DbSwotRow {
  id: string;
  project_id: string;
  user_id: string;
  quadrant: SwotQuadrant;
  title: string;
  description: string;
  evidence: VerifiedQuoteEvidence[];
  mention_count: number;
  confidence: SwotConfidence;
  is_hypothesis: boolean;
  origin_label: OriginLabel;
  status: ReviewStatus;
  edited_by_user: boolean;
  created_at: string;
  updated_at: string;
}

interface DbThemeRow {
  id: string;
  project_id: string;
  user_id: string;
  name: string;
  description: string;
  sentiment: Theme["sentiment"];
  severity: ThemeSeverity;
  severity_origin: OriginLabel;
  trend: Theme["trend"];
  affected_segments: string[];
  mention_count: number;
  percentage: number;
  verified_quotes: VerifiedQuoteEvidence[];
  origin_label: OriginLabel;
  status: ReviewStatus;
  edited_by_user: boolean;
  created_at: string;
  updated_at: string;
}

interface DbAnalysisRunRow {
  id: string;
  project_id: string;
  user_id: string;
  kind: "swot" | "themes";
  provider_name: string;
  prompt_version: string;
  total_batches: number;
  completed_batches: number;
  processed_feedback_ids: string[];
  status: "running" | "completed" | "failed";
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

function mapSwotRow(row: DbSwotRow): SwotPoint {
  return {
    id: row.id,
    projectId: row.project_id,
    userId: row.user_id,
    quadrant: row.quadrant,
    title: row.title,
    description: row.description,
    evidence: row.evidence ?? [],
    mentionCount: row.mention_count,
    confidence: row.confidence,
    isHypothesis: row.is_hypothesis,
    originLabel: row.origin_label,
    status: row.status,
    editedByUser: row.edited_by_user,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapThemeRow(row: DbThemeRow): Theme {
  return {
    id: row.id,
    projectId: row.project_id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    sentiment: row.sentiment,
    severity: row.severity,
    severityOrigin: row.severity_origin,
    trend: row.trend,
    affectedSegments: row.affected_segments ?? [],
    mentionCount: row.mention_count,
    percentage: Number(row.percentage),
    verifiedQuotes: row.verified_quotes ?? [],
    originLabel: row.origin_label,
    status: row.status,
    editedByUser: row.edited_by_user,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAnalysisRunRow(row: DbAnalysisRunRow): AnalysisRun {
  return {
    id: row.id,
    projectId: row.project_id,
    userId: row.user_id,
    kind: row.kind,
    providerName: row.provider_name,
    promptVersion: row.prompt_version,
    totalBatches: row.total_batches,
    completedBatches: row.completed_batches,
    processedFeedbackIds: row.processed_feedback_ids ?? [],
    status: row.status,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function logProductEvent(
  userId: string,
  projectId: string,
  eventName: string,
  metadata: Record<string, unknown>
) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.productEvents.push({
        id: crypto.randomUUID(),
        userId,
        projectId,
        eventName,
        metadata,
        createdAt: now,
      });
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase.from("product_events").insert({
    user_id: userId,
    project_id: projectId,
    event_name: eventName,
    metadata,
  });
}

export async function listSwotPointsForProject(
  userId: string,
  projectId: string
): Promise<SwotPoint[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.swotPoints
      .filter((s) => s.projectId === projectId && s.userId === userId)
      .sort((a, b) => b.mentionCount - a.mentionCount);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("swot_points")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("mention_count", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbSwotRow[]).map(mapSwotRow);
}

export async function listThemesForProject(
  userId: string,
  projectId: string
): Promise<Theme[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.themes
      .filter((t) => t.projectId === projectId && t.userId === userId)
      .sort((a, b) => b.mentionCount - a.mentionCount);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("themes")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("mention_count", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbThemeRow[]).map(mapThemeRow);
}

export async function listAnalysisRunsForProject(
  userId: string,
  projectId: string
): Promise<AnalysisRun[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.analysisRuns
      .filter((r) => r.projectId === projectId && r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("analysis_runs")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbAnalysisRunRow[]).map(mapAnalysisRunRow);
}

async function saveAnalysisRunRecord(run: AnalysisRun): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.analysisRuns.findIndex((r) => r.id === run.id);
      if (idx === -1) db.analysisRuns.push(run);
      else db.analysisRuns[idx] = run;
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase.from("analysis_runs").upsert({
    id: run.id,
    project_id: run.projectId,
    user_id: run.userId,
    kind: run.kind,
    provider_name: run.providerName,
    prompt_version: run.promptVersion,
    total_batches: run.totalBatches,
    completed_batches: run.completedBatches,
    processed_feedback_ids: run.processedFeedbackIds,
    status: run.status,
    error_message: run.errorMessage,
    created_at: run.createdAt,
    updated_at: run.updatedAt,
  });
}

function mergeEvidenceArrays(
  existing: VerifiedQuoteEvidence[],
  incoming: VerifiedQuoteEvidence[]
): VerifiedQuoteEvidence[] {
  const byId = new Map<string, VerifiedQuoteEvidence>();
  for (const ev of existing) byId.set(ev.feedbackId, ev);
  for (const ev of incoming) {
    if (!byId.has(ev.feedbackId)) byId.set(ev.feedbackId, ev);
  }
  return Array.from(byId.values());
}

export interface GenerateSwotResult {
  points: SwotPoint[];
  run: AnalysisRun;
  rejectedQuotesCount: number;
}

export async function generateSwotForProject(
  userId: string,
  projectId: string,
  options?: { resumeRunId?: string }
): Promise<GenerateSwotResult> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");

  const allFeedback = await listFeedbackForProject(userId, projectId);
  if (allFeedback.length === 0) {
    throw new Error("Import customer feedback before generating SWOT.");
  }

  const runs = await listAnalysisRunsForProject(userId, projectId);
  const existingRun = options?.resumeRunId
    ? runs.find((r) => r.id === options.resumeRunId && r.kind === "swot")
    : undefined;

  const alreadyProcessed = new Set(existingRun?.processedFeedbackIds ?? []);
  const remainingFeedback = allFeedback.filter(
    (f) => !alreadyProcessed.has(f.id)
  );

  // If starting fresh (not resuming), clear previous AI-generated pending/existing SWOT points while keeping user-created points
  let workingPoints: SwotPoint[] = await listSwotPointsForProject(
    userId,
    projectId
  );
  if (!existingRun) {
    const manualOnly = workingPoints.filter(
      (p) => p.originLabel === "Entered by user"
    );
    await replaceAiSwotPoints(userId, projectId, manualOnly);
    workingPoints = manualOnly;
  }

  const batches: FeedbackItem[][] = [];
  for (let i = 0; i < remainingFeedback.length; i += ANALYSIS_BATCH_SIZE) {
    batches.push(remainingFeedback.slice(i, i + ANALYSIS_BATCH_SIZE));
  }
  if (batches.length === 0 && remainingFeedback.length === 0 && existingRun) {
    return {
      points: workingPoints,
      run: existingRun,
      rejectedQuotesCount: 0,
    };
  }

  const now = new Date().toISOString();
  const run: AnalysisRun = existingRun
    ? {
        ...existingRun,
        status: "running",
        errorMessage: null,
        updatedAt: now,
      }
    : {
        id: crypto.randomUUID(),
        projectId,
        userId,
        kind: "swot",
        providerName: "pending",
        promptVersion: SWOT_PROMPT_VERSION,
        totalBatches: Math.max(1, batches.length),
        completedBatches: 0,
        processedFeedbackIds: [],
        status: "running",
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
  await saveAnalysisRunRecord(run);

  let rejectedQuotesCount = 0;

  try {
    for (let idx = 0; idx < batches.length; idx++) {
      const batchResult = await runSwotBatchAnalysis({
        project,
        allFeedback,
        batchItems: batches[idx],
        batchIndex: idx,
        totalBatches: batches.length,
      });

      run.providerName = batchResult.providerLabel;
      rejectedQuotesCount += batchResult.rejectedQuotesCount;

      // Merge batch drafts into workingPoints by quadrant + normalized title
      for (const draft of batchResult.drafts) {
        const key = `${draft.quadrant}::${draft.title.toLowerCase()}`;
        const existingIdx = workingPoints.findIndex(
          (p) => `${p.quadrant}::${p.title.toLowerCase()}` === key
        );
        const ts = new Date().toISOString();

        if (existingIdx !== -1) {
          const prev = workingPoints[existingIdx];
          const mergedEv = mergeEvidenceArrays(prev.evidence, draft.evidence);
          const mentionCount = mergedEv.length;
          workingPoints[existingIdx] = {
            ...prev,
            evidence: mergedEv,
            mentionCount,
            confidence: calculateSwotConfidence(mentionCount, prev.isHypothesis),
            updatedAt: ts,
          };
        } else {
          workingPoints.push({
            id: crypto.randomUUID(),
            projectId,
            userId,
            quadrant: draft.quadrant,
            title: draft.title,
            description: draft.description,
            evidence: draft.evidence,
            mentionCount: draft.mentionCount,
            confidence: draft.confidence,
            isHypothesis: draft.isHypothesis,
            originLabel: draft.originLabel,
            status: "pending",
            editedByUser: false,
            createdAt: ts,
            updatedAt: ts,
          });
        }
      }

      // Persist saved partial work after EVERY batch so LLM failure preserves progress
      await upsertSwotPoints(workingPoints);

      run.completedBatches += 1;
      run.processedFeedbackIds = Array.from(
        new Set([
          ...run.processedFeedbackIds,
          ...batchResult.processedFeedbackIds,
        ])
      );
      run.updatedAt = new Date().toISOString();
      await saveAnalysisRunRecord(run);
    }

    run.status = "completed";
    run.updatedAt = new Date().toISOString();
    await saveAnalysisRunRecord(run);
    await logProductEvent(userId, projectId, "swot_generated", {
      count: workingPoints.length,
      provider: run.providerName,
      rejectedQuotesCount,
    });

    return {
      points: await listSwotPointsForProject(userId, projectId),
      run,
      rejectedQuotesCount,
    };
  } catch (err) {
    run.status = "failed";
    run.errorMessage =
      err instanceof Error ? err.message : "SWOT generation failed.";
    run.updatedAt = new Date().toISOString();
    await saveAnalysisRunRecord(run);
    throw err;
  }
}

async function replaceAiSwotPoints(
  userId: string,
  projectId: string,
  keepPoints: SwotPoint[]
): Promise<void> {
  const keepIds = new Set(keepPoints.map((p) => p.id));
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.swotPoints = db.swotPoints.filter(
        (p) =>
          !(p.projectId === projectId && p.userId === userId) ||
          keepIds.has(p.id)
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("swot_points")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .neq("origin_label", "Entered by user");
}

async function upsertSwotPoints(points: SwotPoint[]): Promise<void> {
  if (points.length === 0) return;
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      for (const point of points) {
        const idx = db.swotPoints.findIndex((p) => p.id === point.id);
        if (idx === -1) db.swotPoints.push(point);
        else db.swotPoints[idx] = point;
      }
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.from("swot_points").upsert(
    points.map((p) => ({
      id: p.id,
      project_id: p.projectId,
      user_id: p.userId,
      quadrant: p.quadrant,
      title: p.title,
      description: p.description,
      evidence: p.evidence,
      mention_count: p.mentionCount,
      confidence: p.confidence,
      is_hypothesis: p.isHypothesis,
      origin_label: p.originLabel,
      status: p.status,
      edited_by_user: p.editedByUser,
      created_at: p.createdAt,
      updated_at: p.updatedAt,
    }))
  );
}

export async function createManualSwotPoint(
  userId: string,
  projectId: string,
  input: {
    quadrant: SwotQuadrant;
    title: string;
    description: string;
    feedbackCodes?: string[];
  }
): Promise<SwotPoint> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");

  const allFeedback = await listFeedbackForProject(userId, projectId);
  const selectedCodes = input.feedbackCodes ?? [];
  const evidence = verifyEvidenceBatch(
    selectedCodes.map((code) => {
      const fb = allFeedback.find(
        (f) => f.feedbackCode.toUpperCase() === code.trim().toUpperCase()
      );
      return {
        feedbackCode: code,
        quote: fb ? fb.cleanedText.slice(0, 140) : "",
      };
    }),
    allFeedback
  ).verifiedEvidence;

  const now = new Date().toISOString();
  const point: SwotPoint = {
    id: crypto.randomUUID(),
    projectId,
    userId,
    quadrant: input.quadrant,
    title: input.title.trim(),
    description: input.description.trim(),
    evidence,
    mentionCount: evidence.length,
    confidence: calculateSwotConfidence(evidence.length, false),
    isHypothesis: false,
    originLabel: "Entered by user",
    status: "approved",
    editedByUser: true,
    createdAt: now,
    updatedAt: now,
  };

  await upsertSwotPoints([point]);
  return point;
}

export async function updateSwotPoint(
  userId: string,
  projectId: string,
  pointId: string,
  patch: {
    quadrant?: SwotQuadrant;
    title?: string;
    description?: string;
    confidence?: SwotConfidence;
    status?: ReviewStatus;
    isHypothesis?: boolean;
  }
): Promise<SwotPoint> {
  const points = await listSwotPointsForProject(userId, projectId);
  const existing = points.find((p) => p.id === pointId);
  if (!existing) throw new Error("SWOT point not found.");

  const isContentEdited =
    (patch.title !== undefined && patch.title !== existing.title) ||
    (patch.description !== undefined &&
      patch.description !== existing.description) ||
    (patch.quadrant !== undefined && patch.quadrant !== existing.quadrant);

  const updated: SwotPoint = {
    ...existing,
    quadrant: patch.quadrant ?? existing.quadrant,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : existing.description,
    confidence: patch.confidence ?? existing.confidence,
    status: patch.status ?? existing.status,
    isHypothesis: patch.isHypothesis ?? existing.isHypothesis,
    editedByUser: existing.editedByUser || isContentEdited,
    originLabel: isContentEdited ? "Entered by user" : existing.originLabel,
    updatedAt: new Date().toISOString(),
  };

  await upsertSwotPoints([updated]);

  if (patch.status === "approved" && !updated.editedByUser) {
    await logProductEvent(userId, projectId, "ai_suggestion_approved_unedited", {
      type: "swot",
      id: pointId,
    });
  } else if (isContentEdited) {
    await logProductEvent(userId, projectId, "ai_suggestion_edited", {
      type: "swot",
      id: pointId,
    });
  } else if (patch.status === "rejected") {
    await logProductEvent(userId, projectId, "ai_suggestion_rejected", {
      type: "swot",
      id: pointId,
    });
  }

  return updated;
}

export async function deleteSwotPoint(
  userId: string,
  projectId: string,
  pointId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.swotPoints = db.swotPoints.filter(
        (p) =>
          !(p.id === pointId && p.projectId === projectId && p.userId === userId)
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("swot_points")
    .delete()
    .eq("id", pointId)
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function setSwotApprovalGate(
  userId: string,
  projectId: string,
  approved: boolean
): Promise<string | null> {
  const swotPoints = await listSwotPointsForProject(userId, projectId);
  if (approved) {
    const approvedCount = swotPoints.filter(
      (p) => p.status === "approved"
    ).length;
    if (approvedCount === 0) {
      throw new Error(
        "Approve at least one SWOT point before unlocking Themes."
      );
    }
  }

  const timestamp = approved ? new Date().toISOString() : null;
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.projects.findIndex(
        (p) => p.id === projectId && p.userId === userId
      );
      if (idx === -1) throw new Error("Project not found.");
      db.projects[idx].swotApprovedAt = timestamp;
      db.projects[idx].updatedAt = new Date().toISOString();
    });
  } else {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("projects")
      .update({
        swot_approved_at: timestamp,
        updated_at: new Date().toISOString(),
      })
      .eq("id", projectId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
  }

  if (approved) {
    await logProductEvent(userId, projectId, "swot_approved", {
      approvedPoints: swotPoints.filter((p) => p.status === "approved").length,
    });
  }

  return timestamp;
}

export interface GenerateThemesResult {
  themes: Theme[];
  run: AnalysisRun;
  rejectedQuotesCount: number;
}

export async function generateThemesForProject(
  userId: string,
  projectId: string,
  options?: { resumeRunId?: string }
): Promise<GenerateThemesResult> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");
  if (!project.swotApprovedAt) {
    throw new Error(
      "SWOT must be approved first before generating Themes."
    );
  }

  const allFeedback = await listFeedbackForProject(userId, projectId);
  if (allFeedback.length === 0) {
    throw new Error("No feedback items found.");
  }
  const feedbackById = new Map(allFeedback.map((f) => [f.id, f]));

  const runs = await listAnalysisRunsForProject(userId, projectId);
  const existingRun = options?.resumeRunId
    ? runs.find((r) => r.id === options.resumeRunId && r.kind === "themes")
    : undefined;

  const alreadyProcessed = new Set(existingRun?.processedFeedbackIds ?? []);
  const remainingFeedback = allFeedback.filter(
    (f) => !alreadyProcessed.has(f.id)
  );

  let workingThemes: Theme[] = await listThemesForProject(userId, projectId);
  if (!existingRun) {
    const manualOnly = workingThemes.filter(
      (t) => t.originLabel === "Entered by user"
    );
    await replaceAiThemes(userId, projectId, manualOnly);
    workingThemes = manualOnly;
  }

  const batches: FeedbackItem[][] = [];
  for (let i = 0; i < remainingFeedback.length; i += ANALYSIS_BATCH_SIZE) {
    batches.push(remainingFeedback.slice(i, i + ANALYSIS_BATCH_SIZE));
  }
  if (batches.length === 0 && existingRun) {
    return {
      themes: workingThemes,
      run: existingRun,
      rejectedQuotesCount: 0,
    };
  }

  const now = new Date().toISOString();
  const run: AnalysisRun = existingRun
    ? { ...existingRun, status: "running", errorMessage: null, updatedAt: now }
    : {
        id: crypto.randomUUID(),
        projectId,
        userId,
        kind: "themes",
        providerName: "pending",
        promptVersion: THEME_PROMPT_VERSION,
        totalBatches: Math.max(1, batches.length),
        completedBatches: 0,
        processedFeedbackIds: [],
        status: "running",
        errorMessage: null,
        createdAt: now,
        updatedAt: now,
      };
  await saveAnalysisRunRecord(run);

  let rejectedQuotesCount = 0;

  try {
    for (let idx = 0; idx < batches.length; idx++) {
      const batchResult = await runThemeBatchAnalysis({
        project,
        allFeedback,
        batchItems: batches[idx],
        batchIndex: idx,
        totalBatches: batches.length,
      });

      run.providerName = batchResult.providerLabel;
      rejectedQuotesCount += batchResult.rejectedQuotesCount;

      for (const draft of batchResult.drafts) {
        const key = draft.name.toLowerCase();
        const existingIdx = workingThemes.findIndex(
          (t) => t.name.toLowerCase() === key
        );
        const ts = new Date().toISOString();

        if (existingIdx !== -1) {
          const prev = workingThemes[existingIdx];
          const mergedQuotes = mergeEvidenceArrays(
            prev.verifiedQuotes,
            draft.verifiedQuotes
          );
          const linkedItems = mergedQuotes
            .map((ev) => feedbackById.get(ev.feedbackId))
            .filter((x): x is FeedbackItem => Boolean(x));
          const metrics = calculateThemeMetrics(
            linkedItems,
            allFeedback.length,
            prev.sentiment
          );
          workingThemes[existingIdx] = {
            ...prev,
            sentiment: metrics.sentiment,
            trend: metrics.trend,
            affectedSegments: metrics.affectedSegments,
            mentionCount: metrics.mentionCount,
            percentage: metrics.percentage,
            verifiedQuotes: mergedQuotes,
            updatedAt: ts,
          };
        } else {
          workingThemes.push({
            id: crypto.randomUUID(),
            projectId,
            userId,
            name: draft.name,
            description: draft.description,
            sentiment: draft.sentiment,
            severity: draft.severity,
            severityOrigin: "AI estimate",
            trend: draft.trend,
            affectedSegments: draft.affectedSegments,
            mentionCount: draft.mentionCount,
            percentage: draft.percentage,
            verifiedQuotes: draft.verifiedQuotes,
            originLabel: "AI estimate",
            status: "pending",
            editedByUser: false,
            createdAt: ts,
            updatedAt: ts,
          });
        }
      }

      await upsertThemesWithLinks(workingThemes);

      run.completedBatches += 1;
      run.processedFeedbackIds = Array.from(
        new Set([
          ...run.processedFeedbackIds,
          ...batchResult.processedFeedbackIds,
        ])
      );
      run.updatedAt = new Date().toISOString();
      await saveAnalysisRunRecord(run);
    }

    run.status = "completed";
    run.updatedAt = new Date().toISOString();
    await saveAnalysisRunRecord(run);
    await logProductEvent(userId, projectId, "themes_generated", {
      count: workingThemes.length,
      provider: run.providerName,
      rejectedQuotesCount,
    });

    return {
      themes: await listThemesForProject(userId, projectId),
      run,
      rejectedQuotesCount,
    };
  } catch (err) {
    run.status = "failed";
    run.errorMessage =
      err instanceof Error ? err.message : "Theme clustering failed.";
    run.updatedAt = new Date().toISOString();
    await saveAnalysisRunRecord(run);
    throw err;
  }
}

async function replaceAiThemes(
  userId: string,
  projectId: string,
  keepThemes: Theme[]
): Promise<void> {
  const keepIds = new Set(keepThemes.map((t) => t.id));
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.themes = db.themes.filter(
        (t) =>
          !(t.projectId === projectId && t.userId === userId) ||
          keepIds.has(t.id)
      );
      db.themeFeedbackLinks = db.themeFeedbackLinks.filter(
        (l) =>
          !(l.projectId === projectId && l.userId === userId) ||
          keepIds.has(l.themeId)
      );
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("themes")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .neq("origin_label", "Entered by user");
}

async function upsertThemesWithLinks(themes: Theme[]): Promise<void> {
  if (themes.length === 0) return;

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      for (const theme of themes) {
        const idx = db.themes.findIndex((t) => t.id === theme.id);
        if (idx === -1) db.themes.push(theme);
        else db.themes[idx] = theme;

        db.themeFeedbackLinks = db.themeFeedbackLinks.filter(
          (l) => l.themeId !== theme.id
        );
        for (const ev of theme.verifiedQuotes) {
          const link: ThemeFeedbackLink = {
            id: crypto.randomUUID(),
            projectId: theme.projectId,
            themeId: theme.id,
            feedbackId: ev.feedbackId,
            userId: theme.userId,
            quote: ev.quote,
            verified: ev.verified,
            createdAt: theme.updatedAt,
          };
          db.themeFeedbackLinks.push(link);
        }
      }
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  await supabase.from("themes").upsert(
    themes.map((t) => ({
      id: t.id,
      project_id: t.projectId,
      user_id: t.userId,
      name: t.name,
      description: t.description,
      sentiment: t.sentiment,
      severity: t.severity,
      severity_origin: t.severityOrigin,
      trend: t.trend,
      affected_segments: t.affectedSegments,
      mention_count: t.mentionCount,
      percentage: t.percentage,
      verified_quotes: t.verifiedQuotes,
      origin_label: t.originLabel,
      status: t.status,
      edited_by_user: t.editedByUser,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    }))
  );

  for (const t of themes) {
    await supabase.from("theme_feedback_links").delete().eq("theme_id", t.id);
    if (t.verifiedQuotes.length > 0) {
      await supabase.from("theme_feedback_links").insert(
        t.verifiedQuotes.map((ev) => ({
          project_id: t.projectId,
          theme_id: t.id,
          feedback_id: ev.feedbackId,
          user_id: t.userId,
          quote: ev.quote,
          verified: ev.verified,
        }))
      );
    }
  }
}

export async function updateTheme(
  userId: string,
  projectId: string,
  themeId: string,
  patch: {
    name?: string;
    description?: string;
    severity?: ThemeSeverity;
    status?: ReviewStatus;
  }
): Promise<Theme> {
  const themes = await listThemesForProject(userId, projectId);
  const existing = themes.find((t) => t.id === themeId);
  if (!existing) throw new Error("Theme not found.");

  const renamedOrEdited =
    (patch.name !== undefined && patch.name !== existing.name) ||
    (patch.description !== undefined &&
      patch.description !== existing.description);

  const severityEdited =
    patch.severity !== undefined && patch.severity !== existing.severity;

  const updated: Theme = {
    ...existing,
    name: patch.name !== undefined ? patch.name.trim() : existing.name,
    description:
      patch.description !== undefined
        ? patch.description.trim()
        : existing.description,
    severity: patch.severity ?? existing.severity,
    severityOrigin: severityEdited
      ? "Entered by user"
      : existing.severityOrigin,
    status: patch.status ?? existing.status,
    editedByUser: existing.editedByUser || renamedOrEdited || severityEdited,
    originLabel: renamedOrEdited ? "Entered by user" : existing.originLabel,
    updatedAt: new Date().toISOString(),
  };

  await upsertThemesWithLinks([updated]);

  if (patch.status === "approved" && !updated.editedByUser) {
    await logProductEvent(userId, projectId, "ai_suggestion_approved_unedited", {
      type: "theme",
      id: themeId,
    });
  } else if (renamedOrEdited || severityEdited) {
    await logProductEvent(userId, projectId, "ai_suggestion_edited", {
      type: "theme",
      id: themeId,
    });
  } else if (patch.status === "rejected") {
    await logProductEvent(userId, projectId, "ai_suggestion_rejected", {
      type: "theme",
      id: themeId,
    });
  }

  return updated;
}

export async function createManualTheme(
  userId: string,
  projectId: string,
  input: {
    name: string;
    description: string;
    severity: ThemeSeverity;
    feedbackIds: string[];
  }
): Promise<Theme> {
  const allFeedback = await listFeedbackForProject(userId, projectId);
  const feedbackById = new Map(allFeedback.map((f) => [f.id, f]));

  const selectedItems = input.feedbackIds
    .map((id) => feedbackById.get(id))
    .filter((x): x is FeedbackItem => Boolean(x));

  const verifiedQuotes: VerifiedQuoteEvidence[] = selectedItems.map((item) => ({
    feedbackId: item.id,
    feedbackCode: item.feedbackCode,
    quote: item.cleanedText.slice(0, 160),
    verified: true,
    languageHint: item.languageHint,
    source: item.source,
    rating: item.rating,
    userSegment: item.userSegment,
  }));

  const metrics = calculateThemeMetrics(
    selectedItems,
    allFeedback.length,
    "mixed"
  );
  const now = new Date().toISOString();

  const theme: Theme = {
    id: crypto.randomUUID(),
    projectId,
    userId,
    name: input.name.trim(),
    description: input.description.trim(),
    sentiment: metrics.sentiment,
    severity: input.severity,
    severityOrigin: "Entered by user",
    trend: metrics.trend,
    affectedSegments: metrics.affectedSegments,
    mentionCount: metrics.mentionCount,
    percentage: metrics.percentage,
    verifiedQuotes,
    originLabel: "Entered by user",
    status: "approved",
    editedByUser: true,
    createdAt: now,
    updatedAt: now,
  };

  await upsertThemesWithLinks([theme]);
  return theme;
}

export async function mergeThemes(
  userId: string,
  projectId: string,
  input: {
    themeIds: string[];
    mergedName: string;
    mergedDescription: string;
    severity?: ThemeSeverity;
  }
): Promise<Theme> {
  if (input.themeIds.length < 2) {
    throw new Error("Select at least 2 themes to merge.");
  }

  const allThemes = await listThemesForProject(userId, projectId);
  const selected = allThemes.filter((t) => input.themeIds.includes(t.id));
  if (selected.length < 2) {
    throw new Error("Could not find the selected themes to merge.");
  }

  const allFeedback = await listFeedbackForProject(userId, projectId);
  const feedbackById = new Map(allFeedback.map((f) => [f.id, f]));

  let mergedQuotes: VerifiedQuoteEvidence[] = [];
  for (const t of selected) {
    mergedQuotes = mergeEvidenceArrays(mergedQuotes, t.verifiedQuotes);
  }

  const linkedItems = mergedQuotes
    .map((ev) => feedbackById.get(ev.feedbackId))
    .filter((x): x is FeedbackItem => Boolean(x));

  const metrics = calculateThemeMetrics(
    linkedItems,
    allFeedback.length,
    selected[0].sentiment
  );
  const now = new Date().toISOString();

  const mergedTheme: Theme = {
    id: crypto.randomUUID(),
    projectId,
    userId,
    name: input.mergedName.trim(),
    description: input.mergedDescription.trim(),
    sentiment: metrics.sentiment,
    severity: input.severity ?? selected[0].severity,
    severityOrigin: input.severity ? "Entered by user" : selected[0].severityOrigin,
    trend: metrics.trend,
    affectedSegments: metrics.affectedSegments,
    mentionCount: metrics.mentionCount,
    percentage: metrics.percentage,
    verifiedQuotes: mergedQuotes,
    originLabel: "Entered by user",
    status: "pending",
    editedByUser: true,
    createdAt: now,
    updatedAt: now,
  };

  await upsertThemesWithLinks([mergedTheme]);
  for (const oldTheme of selected) {
    await deleteTheme(userId, projectId, oldTheme.id);
  }

  return mergedTheme;
}

export async function splitTheme(
  userId: string,
  projectId: string,
  input: {
    themeId: string;
    groupAName: string;
    groupADescription: string;
    groupAFeedbackIds: string[];
    groupBName: string;
    groupBDescription: string;
  }
): Promise<{ themeA: Theme; themeB: Theme }> {
  const allThemes = await listThemesForProject(userId, projectId);
  const sourceTheme = allThemes.find((t) => t.id === input.themeId);
  if (!sourceTheme) throw new Error("Theme not found.");

  const groupASet = new Set(input.groupAFeedbackIds);
  const quotesA = sourceTheme.verifiedQuotes.filter((q) =>
    groupASet.has(q.feedbackId)
  );
  const quotesB = sourceTheme.verifiedQuotes.filter(
    (q) => !groupASet.has(q.feedbackId)
  );

  if (quotesA.length === 0 || quotesB.length === 0) {
    throw new Error(
      "Both split groups must contain at least 1 feedback item."
    );
  }

  const allFeedback = await listFeedbackForProject(userId, projectId);
  const feedbackById = new Map(allFeedback.map((f) => [f.id, f]));

  const buildSplitTheme = (
    name: string,
    description: string,
    quotes: VerifiedQuoteEvidence[]
  ): Theme => {
    const items = quotes
      .map((q) => feedbackById.get(q.feedbackId))
      .filter((x): x is FeedbackItem => Boolean(x));
    const metrics = calculateThemeMetrics(
      items,
      allFeedback.length,
      sourceTheme.sentiment
    );
    const now = new Date().toISOString();
    return {
      id: crypto.randomUUID(),
      projectId,
      userId,
      name: name.trim(),
      description: description.trim(),
      sentiment: metrics.sentiment,
      severity: sourceTheme.severity,
      severityOrigin: sourceTheme.severityOrigin,
      trend: metrics.trend,
      affectedSegments: metrics.affectedSegments,
      mentionCount: metrics.mentionCount,
      percentage: metrics.percentage,
      verifiedQuotes: quotes,
      originLabel: "Entered by user",
      status: "pending",
      editedByUser: true,
      createdAt: now,
      updatedAt: now,
    };
  };

  const themeA = buildSplitTheme(
    input.groupAName,
    input.groupADescription,
    quotesA
  );
  const themeB = buildSplitTheme(
    input.groupBName,
    input.groupBDescription,
    quotesB
  );

  await upsertThemesWithLinks([themeA, themeB]);
  await deleteTheme(userId, projectId, sourceTheme.id);

  return { themeA, themeB };
}

export async function deleteTheme(
  userId: string,
  projectId: string,
  themeId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.themes = db.themes.filter(
        (t) =>
          !(t.id === themeId && t.projectId === projectId && t.userId === userId)
      );
      db.themeFeedbackLinks = db.themeFeedbackLinks.filter(
        (l) =>
          !(
            l.themeId === themeId &&
            l.projectId === projectId &&
            l.userId === userId
          )
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("themes")
    .delete()
    .eq("id", themeId)
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}
