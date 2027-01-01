import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProjectForUser } from "@/lib/data/repository";
import { listThemesForProject } from "@/lib/data/phase2-repository";
import { mutateSandboxDb, readSandboxDb } from "@/lib/data/sandbox-store";
import { RiceFramework } from "@/lib/frameworks/rice";
import {
  generateOpportunitiesFromThemes,
  suggestRoadmapAllocation,
} from "@/lib/analysis/opportunity-generator";
import type {
  FrameworkScoreRecord,
  Opportunity,
  OriginLabel,
  ReportRecord,
  ReviewStatus,
  RiceInputsPayload,
  RoadmapBucket,
  RoadmapItem,
} from "@/lib/types";

interface DbOpportunityRow {
  id: string;
  project_id: string;
  user_id: string;
  theme_id: string | null;
  title: string;
  problem_statement: string;
  candidate_solution: string;
  target_segment: string | null;
  evidence: Opportunity["evidence"];
  mention_count: number;
  origin_label: OriginLabel;
  status: ReviewStatus;
  edited_by_user: boolean;
  created_at: string;
  updated_at: string;
}

interface DbFrameworkScoreRow {
  id: string;
  project_id: string;
  opportunity_id: string;
  user_id: string;
  framework: FrameworkScoreRecord["framework"];
  inputs: RiceInputsPayload;
  calculated_score: number | null;
  category_label: string | null;
  rationale: string | null;
  is_provisional: boolean;
  created_at: string;
  updated_at: string;
}

interface DbRoadmapRow {
  id: string;
  project_id: string;
  opportunity_id: string | null;
  user_id: string;
  bucket: RoadmapBucket;
  title: string;
  reason: string;
  success_metric: string;
  rice_score: number | null;
  evidence_codes: string[];
  origin_label: OriginLabel;
  status: ReviewStatus;
  position: number;
  created_at: string;
  updated_at: string;
}

interface DbReportRow {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  summary_stats: Record<string, unknown>;
  created_at: string;
}

function mapOpportunityRow(r: DbOpportunityRow): Opportunity {
  return {
    id: r.id,
    projectId: r.project_id,
    userId: r.user_id,
    themeId: r.theme_id,
    title: r.title,
    problemStatement: r.problem_statement,
    candidateSolution: r.candidate_solution,
    targetSegment: r.target_segment,
    evidence: r.evidence ?? [],
    mentionCount: r.mention_count,
    originLabel: r.origin_label,
    status: r.status,
    editedByUser: r.edited_by_user,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapScoreRow(r: DbFrameworkScoreRow): FrameworkScoreRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    opportunityId: r.opportunity_id,
    userId: r.user_id,
    framework: r.framework,
    inputs: r.inputs,
    calculatedScore:
      r.calculated_score !== null ? Number(r.calculated_score) : null,
    categoryLabel: r.category_label,
    rationale: r.rationale,
    isProvisional: r.is_provisional,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapRoadmapRow(r: DbRoadmapRow): RoadmapItem {
  return {
    id: r.id,
    projectId: r.project_id,
    opportunityId: r.opportunity_id,
    userId: r.user_id,
    bucket: r.bucket,
    title: r.title,
    reason: r.reason,
    successMetric: r.success_metric,
    riceScore: r.rice_score !== null ? Number(r.rice_score) : null,
    evidenceCodes: r.evidence_codes ?? [],
    originLabel: r.origin_label,
    status: r.status,
    position: r.position,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapReportRow(r: DbReportRow): ReportRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    userId: r.user_id,
    title: r.title,
    summaryStats: r.summary_stats ?? {},
    createdAt: r.created_at,
  };
}

async function logPhase3Event(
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

export async function listOpportunitiesForProject(
  userId: string,
  projectId: string
): Promise<Opportunity[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.opportunities
      .filter((o) => o.projectId === projectId && o.userId === userId)
      .sort((a, b) => b.mentionCount - a.mentionCount);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("opportunities")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("mention_count", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbOpportunityRow[]).map(mapOpportunityRow);
}

export async function listFrameworkScoresForProject(
  userId: string,
  projectId: string,
  framework?: FrameworkScoreRecord["framework"]
): Promise<FrameworkScoreRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.frameworkScores.filter(
      (s) =>
        s.projectId === projectId &&
        s.userId === userId &&
        (!framework || s.framework === framework)
    );
  }
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("framework_scores")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (framework) query = query.eq("framework", framework);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data as DbFrameworkScoreRow[]).map(mapScoreRow);
}

export async function generateOpportunitiesForProject(
  userId: string,
  projectId: string
): Promise<{
  opportunities: Opportunity[];
  scores: FrameworkScoreRecord[];
}> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");

  const allThemes = await listThemesForProject(userId, projectId);
  const approvedThemes = allThemes.filter((t) => t.status === "approved");
  if (approvedThemes.length === 0) {
    throw new Error(
      "Approve at least one theme in Themes & Pain Points before converting to Opportunities."
    );
  }

  const drafts = await generateOpportunitiesFromThemes({
    project,
    approvedThemes,
  });

  const existingOpps = await listOpportunitiesForProject(userId, projectId);
  const manualOpps = existingOpps.filter(
    (o) => o.originLabel === "Entered by user"
  );

  const now = new Date().toISOString();
  const newOpps: Opportunity[] = drafts.map((d) => ({
    id: crypto.randomUUID(),
    projectId,
    userId,
    themeId: d.themeId,
    title: d.title,
    problemStatement: d.problemStatement,
    candidateSolution: d.candidateSolution,
    targetSegment: d.targetSegment,
    evidence: d.evidence,
    mentionCount: d.mentionCount,
    originLabel: "AI estimate",
    status: "pending",
    editedByUser: false,
    createdAt: now,
    updatedAt: now,
  }));

  const newScores: FrameworkScoreRecord[] = drafts.map((d, idx) => {
    const calc = RiceFramework.calculate(d.riceInputs);
    return {
      id: crypto.randomUUID(),
      projectId,
      opportunityId: newOpps[idx].id,
      userId,
      framework: "rice",
      inputs: d.riceInputs,
      calculatedScore: calc.numericScore,
      categoryLabel: calc.categoryLabel,
      rationale: d.rationale,
      isProvisional: false,
      createdAt: now,
      updatedAt: now,
    };
  });

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const manualIds = new Set(manualOpps.map((o) => o.id));
      db.opportunities = db.opportunities.filter(
        (o) =>
          !(o.projectId === projectId && o.userId === userId) ||
          manualIds.has(o.id)
      );
      db.frameworkScores = db.frameworkScores.filter(
        (s) =>
          !(s.projectId === projectId && s.userId === userId) ||
          manualIds.has(s.opportunityId)
      );
      db.opportunities.push(...newOpps);
      db.frameworkScores.push(...newScores);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("opportunities")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .neq("origin_label", "Entered by user");

    await supabase.from("opportunities").insert(
      newOpps.map((o) => ({
        id: o.id,
        project_id: o.projectId,
        user_id: o.userId,
        theme_id: o.themeId,
        title: o.title,
        problem_statement: o.problemStatement,
        candidate_solution: o.candidateSolution,
        target_segment: o.targetSegment,
        evidence: o.evidence,
        mention_count: o.mentionCount,
        origin_label: o.originLabel,
        status: o.status,
        edited_by_user: o.editedByUser,
      }))
    );

    await supabase.from("framework_scores").insert(
      newScores.map((s) => ({
        id: s.id,
        project_id: s.projectId,
        opportunity_id: s.opportunityId,
        user_id: s.userId,
        framework: s.framework,
        inputs: s.inputs,
        calculated_score: s.calculatedScore,
        category_label: s.categoryLabel,
        rationale: s.rationale,
        is_provisional: s.isProvisional,
      }))
    );
  }

  await logPhase3Event(userId, projectId, "opportunities_generated", {
    count: newOpps.length,
  });

  return {
    opportunities: await listOpportunitiesForProject(userId, projectId),
    scores: await listFrameworkScoresForProject(userId, projectId, "rice"),
  };
}

export async function createManualOpportunity(
  userId: string,
  projectId: string,
  input: {
    title: string;
    problemStatement: string;
    candidateSolution: string;
    targetSegment?: string | null;
  }
): Promise<{ opportunity: Opportunity; score: FrameworkScoreRecord }> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");

  const now = new Date().toISOString();
  const opp: Opportunity = {
    id: crypto.randomUUID(),
    projectId,
    userId,
    themeId: null,
    title: input.title.trim(),
    problemStatement: input.problemStatement.trim(),
    candidateSolution: input.candidateSolution.trim(),
    targetSegment: input.targetSegment?.trim() || null,
    evidence: [],
    mentionCount: 0,
    originLabel: "Entered by user",
    status: "approved",
    editedByUser: true,
    createdAt: now,
    updatedAt: now,
  };

  const emptyRice: RiceInputsPayload = {
    reach: null,
    reachOrigin: "Entered by user",
    impact: null,
    impactOrigin: "Entered by user",
    confidence: null,
    confidenceOrigin: "Entered by user",
    effort: null,
    effortOrigin: "Entered by user",
  };

  const score: FrameworkScoreRecord = {
    id: crypto.randomUUID(),
    projectId,
    opportunityId: opp.id,
    userId,
    framework: "rice",
    inputs: emptyRice,
    calculatedScore: null,
    categoryLabel: "Not enough data",
    rationale: "Manual opportunity — enter Reach, Impact, Confidence, and Effort.",
    isProvisional: false,
    createdAt: now,
    updatedAt: now,
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.opportunities.push(opp);
      db.frameworkScores.push(score);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("opportunities").insert({
      id: opp.id,
      project_id: opp.projectId,
      user_id: opp.userId,
      theme_id: opp.themeId,
      title: opp.title,
      problem_statement: opp.problemStatement,
      candidate_solution: opp.candidateSolution,
      target_segment: opp.targetSegment,
      evidence: opp.evidence,
      mention_count: opp.mentionCount,
      origin_label: opp.originLabel,
      status: opp.status,
      edited_by_user: opp.editedByUser,
    });
    await supabase.from("framework_scores").insert({
      id: score.id,
      project_id: score.projectId,
      opportunity_id: score.opportunityId,
      user_id: score.userId,
      framework: score.framework,
      inputs: score.inputs,
      calculated_score: score.calculatedScore,
      category_label: score.categoryLabel,
      rationale: score.rationale,
      is_provisional: score.isProvisional,
    });
  }

  return { opportunity: opp, score };
}

export async function updateOpportunity(
  userId: string,
  projectId: string,
  opportunityId: string,
  patch: {
    title?: string;
    problemStatement?: string;
    candidateSolution?: string;
    targetSegment?: string | null;
    status?: ReviewStatus;
  }
): Promise<Opportunity> {
  const opps = await listOpportunitiesForProject(userId, projectId);
  const existing = opps.find((o) => o.id === opportunityId);
  if (!existing) throw new Error("Opportunity not found.");

  const contentEdited =
    (patch.title !== undefined && patch.title !== existing.title) ||
    (patch.problemStatement !== undefined &&
      patch.problemStatement !== existing.problemStatement) ||
    (patch.candidateSolution !== undefined &&
      patch.candidateSolution !== existing.candidateSolution);

  const updated: Opportunity = {
    ...existing,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    problemStatement:
      patch.problemStatement !== undefined
        ? patch.problemStatement.trim()
        : existing.problemStatement,
    candidateSolution:
      patch.candidateSolution !== undefined
        ? patch.candidateSolution.trim()
        : existing.candidateSolution,
    targetSegment:
      patch.targetSegment !== undefined
        ? patch.targetSegment
        : existing.targetSegment,
    status: patch.status ?? existing.status,
    editedByUser: existing.editedByUser || contentEdited,
    originLabel: contentEdited ? "Entered by user" : existing.originLabel,
    updatedAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.opportunities.findIndex((o) => o.id === opportunityId);
      if (idx !== -1) db.opportunities[idx] = updated;
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("opportunities")
      .update({
        title: updated.title,
        problem_statement: updated.problemStatement,
        candidate_solution: updated.candidateSolution,
        target_segment: updated.targetSegment,
        status: updated.status,
        edited_by_user: updated.editedByUser,
        origin_label: updated.originLabel,
        updated_at: updated.updatedAt,
      })
      .eq("id", opportunityId)
      .eq("user_id", userId);
  }

  if (patch.status === "approved" && !updated.editedByUser) {
    await logPhase3Event(userId, projectId, "ai_suggestion_approved_unedited", {
      type: "opportunity",
      id: opportunityId,
    });
  } else if (contentEdited) {
    await logPhase3Event(userId, projectId, "ai_suggestion_edited", {
      type: "opportunity",
      id: opportunityId,
    });
  }

  return updated;
}

export async function deleteOpportunity(
  userId: string,
  projectId: string,
  opportunityId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.opportunities = db.opportunities.filter(
        (o) =>
          !(
            o.id === opportunityId &&
            o.projectId === projectId &&
            o.userId === userId
          )
      );
      db.frameworkScores = db.frameworkScores.filter(
        (s) => s.opportunityId !== opportunityId
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("opportunities")
    .delete()
    .eq("id", opportunityId)
    .eq("project_id", projectId)
    .eq("user_id", userId);
}

export async function upsertRiceScore(
  userId: string,
  projectId: string,
  opportunityId: string,
  inputs: RiceInputsPayload
): Promise<FrameworkScoreRecord> {
  const opps = await listOpportunitiesForProject(userId, projectId);
  const exists = opps.some((o) => o.id === opportunityId);
  if (!exists) throw new Error("Opportunity not found.");

  const evalResult = RiceFramework.calculate(inputs);
  const existingScores = await listFrameworkScoresForProject(
    userId,
    projectId,
    "rice"
  );
  const prev = existingScores.find((s) => s.opportunityId === opportunityId);
  const now = new Date().toISOString();

  const record: FrameworkScoreRecord = {
    id: prev?.id ?? crypto.randomUUID(),
    projectId,
    opportunityId,
    userId,
    framework: "rice",
    inputs,
    calculatedScore: evalResult.numericScore,
    categoryLabel: evalResult.categoryLabel,
    rationale: evalResult.formulaBreakdown,
    isProvisional: false,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.frameworkScores.findIndex(
        (s) =>
          s.opportunityId === opportunityId &&
          s.framework === "rice" &&
          s.userId === userId
      );
      if (idx === -1) db.frameworkScores.push(record);
      else db.frameworkScores[idx] = record;
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("framework_scores").upsert({
      id: record.id,
      project_id: record.projectId,
      opportunity_id: record.opportunityId,
      user_id: record.userId,
      framework: record.framework,
      inputs: record.inputs,
      calculated_score: record.calculatedScore,
      category_label: record.categoryLabel,
      rationale: record.rationale,
      is_provisional: record.isProvisional,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
  }

  return record;
}

export async function listRoadmapItemsForProject(
  userId: string,
  projectId: string
): Promise<RoadmapItem[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.roadmapItems
      .filter((r) => r.projectId === projectId && r.userId === userId)
      .sort((a, b) => a.position - b.position);
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("roadmap_items")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("position", { ascending: true });
  if (error) throw new Error(error.message);
  return (data as DbRoadmapRow[]).map(mapRoadmapRow);
}

export async function generateRoadmapFromRice(
  userId: string,
  projectId: string
): Promise<RoadmapItem[]> {
  const [opps, scores] = await Promise.all([
    listOpportunitiesForProject(userId, projectId),
    listFrameworkScoresForProject(userId, projectId, "rice"),
  ]);

  const approvedOpps = opps.filter((o) => o.status === "approved");
  if (approvedOpps.length === 0) {
    throw new Error(
      "Approve at least one Opportunity before generating the Now / Next / Later roadmap."
    );
  }

  const scoreMap = new Map(scores.map((s) => [s.opportunityId, s.calculatedScore]));
  const allocations = suggestRoadmapAllocation(
    approvedOpps.map((opp) => ({
      opportunity: opp,
      riceScore: scoreMap.get(opp.id) ?? null,
    }))
  );

  const existing = await listRoadmapItemsForProject(userId, projectId);
  const manualOnly = existing.filter(
    (item) => item.originLabel === "Entered by user"
  );

  const now = new Date().toISOString();
  const generated: RoadmapItem[] = allocations.map((alloc, idx) => ({
    id: crypto.randomUUID(),
    projectId,
    opportunityId: alloc.opportunityId,
    userId,
    bucket: alloc.bucket,
    title: alloc.title,
    reason: alloc.reason,
    successMetric: alloc.successMetric,
    riceScore: alloc.riceScore,
    evidenceCodes: alloc.evidenceCodes,
    originLabel: "AI estimate",
    status: "pending",
    position: idx,
    createdAt: now,
    updatedAt: now,
  }));

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const manualIds = new Set(manualOnly.map((m) => m.id));
      db.roadmapItems = db.roadmapItems.filter(
        (r) =>
          !(r.projectId === projectId && r.userId === userId) ||
          manualIds.has(r.id)
      );
      db.roadmapItems.push(...generated);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("roadmap_items")
      .delete()
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .neq("origin_label", "Entered by user");

    await supabase.from("roadmap_items").insert(
      generated.map((g) => ({
        id: g.id,
        project_id: g.projectId,
        opportunity_id: g.opportunityId,
        user_id: g.userId,
        bucket: g.bucket,
        title: g.title,
        reason: g.reason,
        success_metric: g.successMetric,
        rice_score: g.riceScore,
        evidence_codes: g.evidenceCodes,
        origin_label: g.originLabel,
        status: g.status,
        position: g.position,
      }))
    );
  }

  return listRoadmapItemsForProject(userId, projectId);
}

export async function createManualRoadmapItem(
  userId: string,
  projectId: string,
  input: {
    bucket: RoadmapBucket;
    title: string;
    reason: string;
    successMetric: string;
  }
): Promise<RoadmapItem> {
  const existing = await listRoadmapItemsForProject(userId, projectId);
  const now = new Date().toISOString();
  const item: RoadmapItem = {
    id: crypto.randomUUID(),
    projectId,
    opportunityId: null,
    userId,
    bucket: input.bucket,
    title: input.title.trim(),
    reason: input.reason.trim(),
    successMetric: input.successMetric.trim(),
    riceScore: null,
    evidenceCodes: [],
    originLabel: "Entered by user",
    status: "approved",
    position: existing.length,
    createdAt: now,
    updatedAt: now,
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.roadmapItems.push(item);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("roadmap_items").insert({
      id: item.id,
      project_id: item.projectId,
      opportunity_id: item.opportunityId,
      user_id: item.userId,
      bucket: item.bucket,
      title: item.title,
      reason: item.reason,
      success_metric: item.successMetric,
      rice_score: item.riceScore,
      evidence_codes: item.evidenceCodes,
      origin_label: item.originLabel,
      status: item.status,
      position: item.position,
    });
  }
  return item;
}

export async function updateRoadmapItem(
  userId: string,
  projectId: string,
  itemId: string,
  patch: {
    bucket?: RoadmapBucket;
    title?: string;
    reason?: string;
    successMetric?: string;
    status?: ReviewStatus;
  }
): Promise<RoadmapItem> {
  const items = await listRoadmapItemsForProject(userId, projectId);
  const existing = items.find((r) => r.id === itemId);
  if (!existing) throw new Error("Roadmap item not found.");

  const edited =
    (patch.title !== undefined && patch.title !== existing.title) ||
    (patch.reason !== undefined && patch.reason !== existing.reason) ||
    (patch.successMetric !== undefined &&
      patch.successMetric !== existing.successMetric) ||
    (patch.bucket !== undefined && patch.bucket !== existing.bucket);

  const updated: RoadmapItem = {
    ...existing,
    bucket: patch.bucket ?? existing.bucket,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    reason: patch.reason !== undefined ? patch.reason.trim() : existing.reason,
    successMetric:
      patch.successMetric !== undefined
        ? patch.successMetric.trim()
        : existing.successMetric,
    status: patch.status ?? existing.status,
    originLabel: edited ? "Entered by user" : existing.originLabel,
    updatedAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.roadmapItems.findIndex((r) => r.id === itemId);
      if (idx !== -1) db.roadmapItems[idx] = updated;
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("roadmap_items")
      .update({
        bucket: updated.bucket,
        title: updated.title,
        reason: updated.reason,
        success_metric: updated.successMetric,
        status: updated.status,
        origin_label: updated.originLabel,
        updated_at: updated.updatedAt,
      })
      .eq("id", itemId)
      .eq("user_id", userId);
  }

  if (patch.status === "approved") {
    await logPhase3Event(userId, projectId, "roadmap_item_approved", {
      itemId,
      bucket: updated.bucket,
    });
  }

  return updated;
}

export async function deleteRoadmapItem(
  userId: string,
  projectId: string,
  itemId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.roadmapItems = db.roadmapItems.filter(
        (r) =>
          !(r.id === itemId && r.projectId === projectId && r.userId === userId)
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("roadmap_items")
    .delete()
    .eq("id", itemId)
    .eq("project_id", projectId)
    .eq("user_id", userId);
}

export async function listReportsForProject(
  userId: string,
  projectId: string
): Promise<ReportRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.reports
      .filter((r) => r.projectId === projectId && r.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("reports")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbReportRow[]).map(mapReportRow);
}

export async function recordReportDownload(
  userId: string,
  projectId: string,
  title: string,
  summaryStats: Record<string, unknown>
): Promise<ReportRecord> {
  const now = new Date().toISOString();
  const report: ReportRecord = {
    id: crypto.randomUUID(),
    projectId,
    userId,
    title,
    summaryStats,
    createdAt: now,
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.reports.push(report);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("reports").insert({
      id: report.id,
      project_id: report.projectId,
      user_id: report.userId,
      title: report.title,
      summary_stats: report.summaryStats,
    });
  }

  await logPhase3Event(userId, projectId, "report_downloaded", summaryStats);
  return report;
}

export interface ProductMetricsSummary {
  minutesFromUploadToApprovedRoadmap: number | null;
  aiAcceptanceRatePct: number | null;
  reportDownloadsCount: number;
}

export async function getProductMetricsSummary(
  userId: string,
  projectId: string
): Promise<ProductMetricsSummary> {
  let events: Array<{ eventName: string; createdAt: string }> = [];
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    events = db.productEvents
      .filter((e) => e.projectId === projectId && e.userId === userId)
      .map((e) => ({ eventName: e.eventName, createdAt: e.createdAt }));
  } else {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("product_events")
      .select("event_name, created_at")
      .eq("project_id", projectId)
      .eq("user_id", userId);
    events = (data ?? []).map((d) => ({
      eventName: d.event_name,
      createdAt: d.created_at,
    }));
  }

  const firstImport = events
    .filter(
      (e) =>
        e.eventName === "import_completed" ||
        e.eventName === "sample_dataset_loaded"
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

  const firstRoadmapApproved = events
    .filter((e) => e.eventName === "roadmap_item_approved")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];

  const minutesFromUploadToApprovedRoadmap =
    firstImport && firstRoadmapApproved
      ? Math.max(
          0,
          Math.round(
            ((new Date(firstRoadmapApproved.createdAt).getTime() -
              new Date(firstImport.createdAt).getTime()) /
              60000) *
              10
          ) / 10
        )
      : null;

  const approvedUnedited = events.filter(
    (e) => e.eventName === "ai_suggestion_approved_unedited"
  ).length;
  const editedOrRejected = events.filter(
    (e) =>
      e.eventName === "ai_suggestion_edited" ||
      e.eventName === "ai_suggestion_rejected"
  ).length;
  const totalReviewed = approvedUnedited + editedOrRejected;
  const aiAcceptanceRatePct =
    totalReviewed > 0
      ? Math.round((approvedUnedited / totalReviewed) * 1000) / 10
      : null;

  const reportDownloadsCount = events.filter(
    (e) => e.eventName === "report_downloaded"
  ).length;

  return {
    minutesFromUploadToApprovedRoadmap,
    aiAcceptanceRatePct,
    reportDownloadsCount,
  };
}
