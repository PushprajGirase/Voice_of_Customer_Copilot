import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProjectForUser } from "@/lib/data/repository";
import {
  listFrameworkScoresForProject,
  listOpportunitiesForProject,
} from "@/lib/data/phase3-repository";
import { mutateSandboxDb, readSandboxDb } from "@/lib/data/sandbox-store";
import { IceFramework, type IceInput } from "@/lib/frameworks/ice";
import {
  MoscowFramework,
  type MoscowBucket,
  type MoscowInput,
} from "@/lib/frameworks/moscow";
import {
  ValueVsEffortFramework,
  type ValueVsEffortInput,
} from "@/lib/frameworks/value-vs-effort";
import {
  evaluateKanoPair,
  evaluateKanoSurveyResponses,
  KanoFramework,
  normalizeKanoAnswer,
  type KanoCategoryCode,
  type KanoInput,
} from "@/lib/frameworks/kano";
import { buildSampleKanoSurveyRows } from "@/lib/sample-data/kano-sample";
import type {
  FrameworkScoreRecord,
  KanoSurveyResponseRecord,
  Opportunity,
  RiceInputsPayload,
} from "@/lib/types";

interface DbKanoResponseRow {
  id: string;
  project_id: string;
  opportunity_id: string;
  user_id: string;
  respondent_label: string | null;
  functional_answer: KanoSurveyResponseRecord["functionalAnswer"];
  dysfunctional_answer: KanoSurveyResponseRecord["dysfunctionalAnswer"];
  evaluated_category: KanoSurveyResponseRecord["evaluatedCategory"];
  created_at: string;
}

function mapKanoRow(r: DbKanoResponseRow): KanoSurveyResponseRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    opportunityId: r.opportunity_id,
    userId: r.user_id,
    respondentLabel: r.respondent_label,
    functionalAnswer: r.functional_answer,
    dysfunctionalAnswer: r.dysfunctional_answer,
    evaluatedCategory: r.evaluated_category,
    createdAt: r.created_at,
  };
}

export async function listKanoResponsesForProject(
  userId: string,
  projectId: string
): Promise<KanoSurveyResponseRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.kanoSurveyResponses.filter(
      (k) => k.projectId === projectId && k.userId === userId
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("kano_survey_responses")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
  return (data as DbKanoResponseRow[]).map(mapKanoRow);
}

async function upsertScoreRecord(
  record: FrameworkScoreRecord
): Promise<FrameworkScoreRecord> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.frameworkScores.findIndex(
        (s) =>
          s.opportunityId === record.opportunityId &&
          s.framework === record.framework &&
          s.userId === record.userId
      );
      if (idx === -1) db.frameworkScores.push(record);
      else db.frameworkScores[idx] = record;
    });
    return record;
  }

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
  return record;
}

export async function savePhase4FrameworkScore(params: {
  userId: string;
  projectId: string;
  opportunityId: string;
  framework: "ice" | "moscow" | "value_vs_effort" | "kano";
  inputs: Record<string, unknown>;
}): Promise<FrameworkScoreRecord> {
  const { userId, projectId, opportunityId, framework, inputs } = params;
  const opps = await listOpportunitiesForProject(userId, projectId);
  if (!opps.some((o) => o.id === opportunityId)) {
    throw new Error("Opportunity not found.");
  }

  const existingScores = await listFrameworkScoresForProject(
    userId,
    projectId,
    framework
  );
  const prev = existingScores.find((s) => s.opportunityId === opportunityId);
  const now = new Date().toISOString();

  let evalResult;
  if (framework === "ice") {
    evalResult = IceFramework.calculate(inputs as unknown as IceInput);
  } else if (framework === "moscow") {
    evalResult = MoscowFramework.calculate(inputs as unknown as MoscowInput);
  } else if (framework === "value_vs_effort") {
    evalResult = ValueVsEffortFramework.calculate(
      inputs as unknown as ValueVsEffortInput
    );
  } else {
    evalResult = KanoFramework.calculate(inputs as unknown as KanoInput);
  }

  const record: FrameworkScoreRecord = {
    id: prev?.id ?? crypto.randomUUID(),
    projectId,
    opportunityId,
    userId,
    framework,
    inputs,
    calculatedScore: evalResult.numericScore,
    categoryLabel: evalResult.categoryLabel,
    rationale: evalResult.formulaBreakdown,
    isProvisional: Boolean(evalResult.isProvisional),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
  };

  return upsertScoreRecord(record);
}

export async function suggestFrameworkScores(
  userId: string,
  projectId: string,
  framework: "ice" | "moscow" | "value_vs_effort" | "kano"
): Promise<FrameworkScoreRecord[]> {
  const project = await getProjectForUser(userId, projectId);
  if (!project) throw new Error("Project not found.");

  const [opps, allScores] = await Promise.all([
    listOpportunitiesForProject(userId, projectId),
    listFrameworkScoresForProject(userId, projectId),
  ]);
  const activeOpps = opps.filter((o) => o.status !== "rejected");
  if (activeOpps.length === 0) {
    throw new Error("Create or approve Opportunities first.");
  }

  const riceMap = new Map(
    allScores
      .filter((s) => s.framework === "rice")
      .map((s) => [s.opportunityId, s])
  );

  const results: FrameworkScoreRecord[] = [];
  for (const opp of activeOpps) {
    const riceScore = riceMap.get(opp.id);
    const riceInputs = (riceScore?.inputs ?? {}) as Partial<RiceInputsPayload>;

    if (framework === "ice") {
      const impact = riceInputs.impact
        ? Math.min(10, Math.max(1, Math.round(riceInputs.impact * 3)))
        : opp.mentionCount >= 5
          ? 8
          : 6;
      const confidence = riceInputs.confidence
        ? Math.min(10, Math.max(1, Math.round(riceInputs.confidence / 10)))
        : 7;
      const ease =
        riceInputs.effort !== null && riceInputs.effort !== undefined
          ? Math.min(10, Math.max(1, Math.round(10 - riceInputs.effort * 2)))
          : 6;

      const saved = await savePhase4FrameworkScore({
        userId,
        projectId,
        opportunityId: opp.id,
        framework: "ice",
        inputs: {
          impact,
          impactOrigin: "AI estimate",
          confidence,
          confidenceOrigin: "AI estimate",
          ease,
          easeOrigin: "AI estimate",
        } satisfies IceInput,
      });
      results.push(saved);
    } else if (framework === "moscow") {
      const { bucket, reason } = suggestMoscowFromOpportunity(opp, riceScore?.calculatedScore ?? null);
      const existing = allScores.find(
        (s) => s.opportunityId === opp.id && s.framework === "moscow"
      );
      const prevInputs = (existing?.inputs ?? {}) as Partial<MoscowInput>;

      const saved = await savePhase4FrameworkScore({
        userId,
        projectId,
        opportunityId: opp.id,
        framework: "moscow",
        inputs: {
          suggestedBucket: bucket,
          aiReason: reason,
          decidedBucket: prevInputs.decidedBucket ?? null,
          decisionOrigin: prevInputs.decidedBucket
            ? "Entered by user"
            : "AI estimate",
        } satisfies MoscowInput,
      });
      results.push(saved);
    } else if (framework === "value_vs_effort") {
      const value = riceInputs.impact
        ? Math.min(10, Math.max(1, Math.round(riceInputs.impact * 3)))
        : opp.mentionCount >= 5
          ? 8
          : 6;
      // Preserve user-entered effort if available from RICE, otherwise keep null for user entry
      const mappedEffort =
        riceInputs.effort !== null && riceInputs.effort !== undefined
          ? Math.min(10, Math.max(1, Math.round(riceInputs.effort * 2.5)))
          : null;

      const saved = await savePhase4FrameworkScore({
        userId,
        projectId,
        opportunityId: opp.id,
        framework: "value_vs_effort",
        inputs: {
          value,
          valueOrigin: "AI estimate",
          effort: mappedEffort,
          effortOrigin: "Entered by user",
        } satisfies ValueVsEffortInput,
      });
      results.push(saved);
    } else if (framework === "kano") {
      const existing = allScores.find(
        (s) => s.opportunityId === opp.id && s.framework === "kano"
      );
      const prevInputs = (existing?.inputs ?? {}) as Partial<KanoInput>;
      // Never overwrite confirmed survey data with review-based provisional estimate
      if (prevInputs.source === "survey" && prevInputs.surveySummary) {
        results.push(existing!);
        continue;
      }
      const category = suggestProvisionalKanoCategory(opp);
      const saved = await savePhase4FrameworkScore({
        userId,
        projectId,
        opportunityId: opp.id,
        framework: "kano",
        inputs: {
          source: "reviews",
          category,
          origin: "AI estimate",
        } satisfies KanoInput,
      });
      results.push(saved);
    }
  }

  return results;
}

function suggestMoscowFromOpportunity(
  opp: Opportunity,
  riceScore: number | null
): { bucket: MoscowBucket; reason: string } {
  const text = `${opp.title} ${opp.problemStatement}`.toLowerCase();
  if (
    /(stuck|pending|refund|kyc|otp|crash|fraud|double|login|fail)/i.test(text) ||
    (riceScore !== null && riceScore >= 1000) ||
    opp.mentionCount >= 5
  ) {
    return {
      bucket: "must",
      reason: `Core reliability/onboarding blocker backed by ${opp.mentionCount} customer mentions.`,
    };
  }
  if (
    /(merchant|gst|voice|budget|support|battery|freeze)/i.test(text) ||
    (riceScore !== null && riceScore >= 400) ||
    opp.mentionCount >= 3
  ) {
    return {
      bucket: "should",
      reason: `High-value improvement for key segments with ${opp.mentionCount} citations.`,
    };
  }
  if (opp.mentionCount >= 1) {
    return {
      bucket: "could",
      reason: `Nice-to-have enhancement requested in ${opp.mentionCount} feedback item(s).`,
    };
  }
  return {
    bucket: "wont",
    reason: "Insufficient feedback signal for this cycle.",
  };
}

function suggestProvisionalKanoCategory(opp: Opportunity): KanoCategoryCode {
  const text = `${opp.title} ${opp.problemStatement}`.toLowerCase();
  if (/(stuck|pending|refund|kyc|otp|crash|fail|login)/i.test(text)) {
    return "M"; // Must-Be
  }
  if (/(speed|slow|freeze|battery|voice|gst|settlement|support)/i.test(text)) {
    return "O"; // One-Dimensional Performance
  }
  return "A"; // Attractive Delighter
}

export async function importKanoSurveyForProject(params: {
  userId: string;
  projectId: string;
  rows: Array<{
    opportunityId?: string;
    feature?: string;
    functional: string;
    dysfunctional: string;
    respondent?: string;
  }>;
  useSample?: boolean;
}): Promise<{
  savedCount: number;
  updatedOpportunities: number;
  unmatchedRows: number;
}> {
  const { userId, projectId, useSample } = params;
  const opps = await listOpportunitiesForProject(userId, projectId);
  if (opps.length === 0) {
    throw new Error("Generate or create Opportunities before uploading a Kano survey.");
  }

  const rawRows = useSample
    ? buildSampleKanoSurveyRows(opps.map((o) => o.title))
    : params.rows;

  const newResponses: KanoSurveyResponseRecord[] = [];
  let unmatchedRows = 0;
  const now = new Date().toISOString();

  for (const row of rawRows) {
    const funcAns = normalizeKanoAnswer(row.functional);
    const dysAns = normalizeKanoAnswer(row.dysfunctional);
    if (!funcAns || !dysAns) {
      unmatchedRows += 1;
      continue;
    }

    const opp =
      ("opportunityId" in row && row.opportunityId
        ? opps.find((o) => o.id === row.opportunityId)
        : undefined) ??
      (row.feature
        ? opps.find(
            (o) =>
              o.title.toLowerCase() === row.feature!.trim().toLowerCase() ||
              o.title.toLowerCase().includes(row.feature!.trim().toLowerCase())
          )
        : undefined);

    if (!opp) {
      unmatchedRows += 1;
      continue;
    }

    const evaluatedCategory = evaluateKanoPair(funcAns, dysAns);
    newResponses.push({
      id: crypto.randomUUID(),
      projectId,
      opportunityId: opp.id,
      userId,
      respondentLabel: row.respondent?.trim() || null,
      functionalAnswer: funcAns,
      dysfunctionalAnswer: dysAns,
      evaluatedCategory,
      createdAt: now,
    });
  }

  if (newResponses.length === 0) {
    throw new Error(
      "No valid functional/dysfunctional pairs matched your project opportunities."
    );
  }

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.kanoSurveyResponses.push(...newResponses);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("kano_survey_responses").insert(
      newResponses.map((r) => ({
        id: r.id,
        project_id: r.projectId,
        opportunity_id: r.opportunityId,
        user_id: r.userId,
        respondent_label: r.respondentLabel,
        functional_answer: r.functionalAnswer,
        dysfunctional_answer: r.dysfunctionalAnswer,
        evaluated_category: r.evaluatedCategory,
      }))
    );
  }

  // Re-evaluate Kano scores from all survey responses per matched opportunity
  const allResponses = await listKanoResponsesForProject(userId, projectId);
  const grouped = new Map<string, KanoSurveyResponseRecord[]>();
  for (const resp of allResponses) {
    const list = grouped.get(resp.opportunityId) ?? [];
    list.push(resp);
    grouped.set(resp.opportunityId, list);
  }

  let updatedOpportunities = 0;
  for (const [oppId, respList] of grouped.entries()) {
    const summary = evaluateKanoSurveyResponses(
      respList.map((r) => ({
        functional: r.functionalAnswer,
        dysfunctional: r.dysfunctionalAnswer,
      }))
    );
    if (!summary) continue;

    await savePhase4FrameworkScore({
      userId,
      projectId,
      opportunityId: oppId,
      framework: "kano",
      inputs: {
        source: "survey",
        category: summary.winningCategory,
        origin: "From data",
        surveySummary: summary,
      } satisfies KanoInput,
    });
    updatedOpportunities += 1;
  }

  return {
    savedCount: newResponses.length,
    updatedOpportunities,
    unmatchedRows,
  };
}
