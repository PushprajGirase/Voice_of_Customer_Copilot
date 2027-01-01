import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getProjectForUser,
  importAndCleanFeedback,
} from "@/lib/data/repository";
import { mutateSandboxDb, readSandboxDb } from "@/lib/data/sandbox-store";
import { runEvaluationSuite } from "@/lib/evals/eval-runner";
import {
  SAMPLE_EVAL_DATASET_NAME,
  SAMPLE_EVAL_ITEMS,
  type EvalTaggedItemInput,
} from "@/lib/sample-data/eval-sample";
import { fetchRowsFromConnector } from "@/lib/integrations/feed-fetcher";
import { guessColumnMapping } from "@/lib/cleaning/feedback-cleaner";
import type {
  ColumnMapping,
  ConnectorType,
  EvalRunRecord,
  IntegrationProviderType,
  ProjectIntegrationRecord,
  ScheduleCadence,
  ScheduledImportRecord,
} from "@/lib/types";

interface DbEvalRunRow {
  id: string;
  project_id: string;
  user_id: string;
  dataset_name: string;
  prompt_version: string;
  provider_name: string;
  total_items: number;
  theme_precision: number;
  theme_recall: number;
  sentiment_accuracy: number;
  quote_validity_rate: number;
  failures: EvalRunRecord["failures"];
  created_at: string;
}

interface DbScheduleRow {
  id: string;
  project_id: string;
  user_id: string;
  name: string;
  connector_type: ConnectorType;
  feed_url: string;
  cadence: ScheduleCadence;
  column_mapping: ColumnMapping;
  enabled: boolean;
  last_run_at: string | null;
  next_run_at: string | null;
  last_status: string | null;
  last_summary: string | null;
  created_at: string;
  updated_at: string;
}

interface DbIntegrationRow {
  id: string;
  project_id: string;
  user_id: string;
  provider: IntegrationProviderType;
  label: string;
  webhook_token: string;
  enabled: boolean;
  last_event_at: string | null;
  events_received: number;
  created_at: string;
}

function mapEvalRow(r: DbEvalRunRow): EvalRunRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    userId: r.user_id,
    datasetName: r.dataset_name,
    promptVersion: r.prompt_version,
    providerName: r.provider_name,
    totalItems: r.total_items,
    themePrecision: Number(r.theme_precision),
    themeRecall: Number(r.theme_recall),
    sentimentAccuracy: Number(r.sentiment_accuracy),
    quoteValidityRate: Number(r.quote_validity_rate),
    failures: r.failures ?? [],
    createdAt: r.created_at,
  };
}

function mapScheduleRow(r: DbScheduleRow): ScheduledImportRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    userId: r.user_id,
    name: r.name,
    connectorType: r.connector_type,
    feedUrl: r.feed_url,
    cadence: r.cadence,
    columnMapping: r.column_mapping,
    enabled: r.enabled,
    lastRunAt: r.last_run_at,
    nextRunAt: r.next_run_at,
    lastStatus: r.last_status,
    lastSummary: r.last_summary,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapIntegrationRow(r: DbIntegrationRow): ProjectIntegrationRecord {
  return {
    id: r.id,
    projectId: r.project_id,
    userId: r.user_id,
    provider: r.provider,
    label: r.label,
    webhookToken: r.webhook_token,
    enabled: r.enabled,
    lastEventAt: r.last_event_at,
    eventsReceived: r.events_received,
    createdAt: r.created_at,
  };
}

function computeNextRunIso(cadence: ScheduleCadence, from = new Date()): string {
  const ms =
    cadence === "hourly"
      ? 60 * 60 * 1000
      : cadence === "daily"
        ? 24 * 60 * 60 * 1000
        : 7 * 24 * 60 * 60 * 1000;
  return new Date(from.getTime() + ms).toISOString();
}

export async function listEvalRunsForProject(
  userId: string,
  projectId: string
): Promise<EvalRunRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.evalRuns
      .filter((e) => e.projectId === projectId && e.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("eval_runs")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbEvalRunRow[]).map(mapEvalRow);
}

export async function executeAndSaveEvalRun(params: {
  userId: string;
  projectId: string;
  datasetName: string;
  promptVersion: string;
  items?: EvalTaggedItemInput[];
  useSample?: boolean;
}): Promise<EvalRunRecord> {
  const project = await getProjectForUser(params.userId, params.projectId);
  if (!project) throw new Error("Project not found.");

  const taggedItems = params.useSample
    ? SAMPLE_EVAL_ITEMS
    : (params.items ?? []);

  const result = await runEvaluationSuite({
    items: taggedItems,
    promptVersion: params.promptVersion.trim(),
  });

  const record: EvalRunRecord = {
    id: crypto.randomUUID(),
    projectId: params.projectId,
    userId: params.userId,
    datasetName: params.useSample
      ? SAMPLE_EVAL_DATASET_NAME
      : params.datasetName.trim(),
    promptVersion: result.promptVersion,
    providerName: result.providerName,
    totalItems: result.totalItems,
    themePrecision: result.themePrecision,
    themeRecall: result.themeRecall,
    sentimentAccuracy: result.sentimentAccuracy,
    quoteValidityRate: result.quoteValidityRate,
    failures: result.failures,
    createdAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.evalRuns.push(record);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("eval_runs").insert({
      id: record.id,
      project_id: record.projectId,
      user_id: record.userId,
      dataset_name: record.datasetName,
      prompt_version: record.promptVersion,
      provider_name: record.providerName,
      total_items: record.totalItems,
      theme_precision: record.themePrecision,
      theme_recall: record.themeRecall,
      sentiment_accuracy: record.sentimentAccuracy,
      quote_validity_rate: record.quoteValidityRate,
      failures: record.failures,
    });
    if (error) throw new Error(error.message);
  }

  return record;
}

export async function listScheduledImportsForProject(
  userId: string,
  projectId: string
): Promise<ScheduledImportRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.scheduledImports
      .filter((s) => s.projectId === projectId && s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("scheduled_imports")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbScheduleRow[]).map(mapScheduleRow);
}

export async function createScheduledImport(params: {
  userId: string;
  projectId: string;
  name: string;
  connectorType: ConnectorType;
  feedUrl: string;
  cadence: ScheduleCadence;
  columnMapping?: ColumnMapping;
}): Promise<ScheduledImportRecord> {
  const project = await getProjectForUser(params.userId, params.projectId);
  if (!project) throw new Error("Project not found.");

  const now = new Date();
  const record: ScheduledImportRecord = {
    id: crypto.randomUUID(),
    projectId: params.projectId,
    userId: params.userId,
    name: params.name.trim(),
    connectorType: params.connectorType,
    feedUrl: params.feedUrl.trim(),
    cadence: params.cadence,
    columnMapping: params.columnMapping ?? {
      text: "feedback_text",
      date: "date",
      rating: "rating",
      source: "source",
      userSegment: "user_segment",
    },
    enabled: true,
    lastRunAt: null,
    nextRunAt: computeNextRunIso(params.cadence, now),
    lastStatus: "Scheduled",
    lastSummary: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.scheduledImports.push(record);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("scheduled_imports").insert({
      id: record.id,
      project_id: record.projectId,
      user_id: record.userId,
      name: record.name,
      connector_type: record.connectorType,
      feed_url: record.feedUrl,
      cadence: record.cadence,
      column_mapping: record.columnMapping,
      enabled: record.enabled,
      next_run_at: record.nextRunAt,
      last_status: record.lastStatus,
    });
    if (error) throw new Error(error.message);
  }

  return record;
}

export async function runScheduledImportNow(
  userId: string,
  projectId: string,
  scheduleId: string
): Promise<{
  schedule: ScheduledImportRecord;
  keptRows: number;
  duplicatesRemoved: number;
  piiMaskedTotal: number;
}> {
  const schedules = await listScheduledImportsForProject(userId, projectId);
  const existing = schedules.find((s) => s.id === scheduleId);
  if (!existing) throw new Error("Schedule not found.");

  const now = new Date();
  try {
    const { rows, rawContent } = await fetchRowsFromConnector({
      connectorType: existing.connectorType,
      feedUrl: existing.feedUrl,
    });

    const headers = Object.keys(rows[0] ?? {});
    const resolvedMapping =
      existing.columnMapping.text && headers.includes(existing.columnMapping.text)
        ? existing.columnMapping
        : guessColumnMapping(headers);

    const importRes = await importAndCleanFeedback({
      userId,
      projectId,
      filename: `scheduled-${existing.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
      sourceType: existing.connectorType === "csv_url" ? "csv" : "paste",
      mapping: resolvedMapping,
      rows,
      rawFileContent: rawContent.slice(0, 500_000),
    });

    const updated: ScheduledImportRecord = {
      ...existing,
      lastRunAt: now.toISOString(),
      nextRunAt: computeNextRunIso(existing.cadence, now),
      lastStatus: "Completed",
      lastSummary: `Kept ${importRes.cleaningSummary.keptRows} clean rows (${importRes.cleaningSummary.duplicatesRemoved} dupes removed, ${importRes.cleaningSummary.piiMaskedTotal} PII masked).`,
      updatedAt: now.toISOString(),
    };

    await saveScheduleUpdate(updated);
    return {
      schedule: updated,
      keptRows: importRes.cleaningSummary.keptRows,
      duplicatesRemoved: importRes.cleaningSummary.duplicatesRemoved,
      piiMaskedTotal: importRes.cleaningSummary.piiMaskedTotal,
    };
  } catch (err) {
    const failed: ScheduledImportRecord = {
      ...existing,
      lastRunAt: now.toISOString(),
      nextRunAt: computeNextRunIso(existing.cadence, now),
      lastStatus: "Failed",
      lastSummary: err instanceof Error ? err.message : "Feed fetch failed.",
      updatedAt: now.toISOString(),
    };
    await saveScheduleUpdate(failed);
    throw err;
  }
}

async function saveScheduleUpdate(record: ScheduledImportRecord) {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      const idx = db.scheduledImports.findIndex((s) => s.id === record.id);
      if (idx !== -1) db.scheduledImports[idx] = record;
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("scheduled_imports")
    .update({
      enabled: record.enabled,
      last_run_at: record.lastRunAt,
      next_run_at: record.nextRunAt,
      last_status: record.lastStatus,
      last_summary: record.lastSummary,
      updated_at: record.updatedAt,
    })
    .eq("id", record.id)
    .eq("user_id", record.userId);
}

export async function toggleOrDeleteScheduledImport(
  userId: string,
  projectId: string,
  scheduleId: string,
  action: "toggle" | "delete"
): Promise<void> {
  if (action === "delete") {
    if (!isSupabaseConfigured()) {
      await mutateSandboxDb((db) => {
        db.scheduledImports = db.scheduledImports.filter(
          (s) => !(s.id === scheduleId && s.projectId === projectId && s.userId === userId)
        );
      });
      return;
    }
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("scheduled_imports")
      .delete()
      .eq("id", scheduleId)
      .eq("project_id", projectId)
      .eq("user_id", userId);
    return;
  }

  const schedules = await listScheduledImportsForProject(userId, projectId);
  const existing = schedules.find((s) => s.id === scheduleId);
  if (!existing) throw new Error("Schedule not found.");
  await saveScheduleUpdate({
    ...existing,
    enabled: !existing.enabled,
    updatedAt: new Date().toISOString(),
  });
}

export async function listIntegrationsForProject(
  userId: string,
  projectId: string
): Promise<ProjectIntegrationRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.projectIntegrations
      .filter((i) => i.projectId === projectId && i.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_integrations")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as DbIntegrationRow[]).map(mapIntegrationRow);
}

export async function createProjectIntegration(params: {
  userId: string;
  projectId: string;
  provider: IntegrationProviderType;
  label: string;
}): Promise<ProjectIntegrationRecord> {
  const project = await getProjectForUser(params.userId, params.projectId);
  if (!project) throw new Error("Project not found.");

  const record: ProjectIntegrationRecord = {
    id: crypto.randomUUID(),
    projectId: params.projectId,
    userId: params.userId,
    provider: params.provider,
    label: params.label.trim(),
    webhookToken: `voc_${crypto.randomBytes(18).toString("hex")}`,
    enabled: true,
    lastEventAt: null,
    eventsReceived: 0,
    createdAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.projectIntegrations.push(record);
    });
  } else {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("project_integrations").insert({
      id: record.id,
      project_id: record.projectId,
      user_id: record.userId,
      provider: record.provider,
      label: record.label,
      webhook_token: record.webhookToken,
      enabled: record.enabled,
    });
    if (error) throw new Error(error.message);
  }
  return record;
}

export async function deleteProjectIntegration(
  userId: string,
  projectId: string,
  integrationId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.projectIntegrations = db.projectIntegrations.filter(
        (i) =>
          !(
            i.id === integrationId &&
            i.projectId === projectId &&
            i.userId === userId
          )
      );
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("project_integrations")
    .delete()
    .eq("id", integrationId)
    .eq("project_id", projectId)
    .eq("user_id", userId);
}

export async function verifyAndIngestWebhookPayload(params: {
  projectId: string;
  token: string;
  items: Array<Record<string, unknown>>;
}): Promise<{
  provider: IntegrationProviderType;
  keptRows: number;
  duplicatesRemoved: number;
  piiMaskedTotal: number;
}> {
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    const integration = db.projectIntegrations.find(
      (i) =>
        i.projectId === params.projectId &&
        i.webhookToken === params.token &&
        i.enabled
    );
    if (!integration) {
      throw new Error("Invalid or disabled webhook token.");
    }

    const rows = params.items.map((item) => ({
      feedback_text: String(item.text ?? item.feedback_text ?? item.comment ?? ""),
      date: item.date ? String(item.date) : now.slice(0, 10),
      rating: item.rating !== undefined && item.rating !== null ? Number(item.rating) : null,
      source: item.source ? String(item.source) : integration.provider,
      user_segment: item.user_segment
        ? String(item.user_segment)
        : item.userSegment
          ? String(item.userSegment)
          : null,
    }));

    const res = await importAndCleanFeedback({
      userId: integration.userId,
      projectId: params.projectId,
      filename: `webhook-${integration.provider}-${now.slice(0, 10)}.json`,
      sourceType: "paste",
      mapping: {
        text: "feedback_text",
        date: "date",
        rating: "rating",
        source: "source",
        userSegment: "user_segment",
      },
      rows,
      rawFileContent: JSON.stringify(params.items),
    });

    await mutateSandboxDb((mutDb) => {
      const idx = mutDb.projectIntegrations.findIndex(
        (i) => i.id === integration.id
      );
      if (idx !== -1) {
        mutDb.projectIntegrations[idx].lastEventAt = now;
        mutDb.projectIntegrations[idx].eventsReceived +=
          res.cleaningSummary.keptRows;
      }
    });

    return {
      provider: integration.provider,
      keptRows: res.cleaningSummary.keptRows,
      duplicatesRemoved: res.cleaningSummary.duplicatesRemoved,
      piiMaskedTotal: res.cleaningSummary.piiMaskedTotal,
    };
  }

  // Supabase mode uses service-role admin client after validating project_id + webhook_token
  const admin = createSupabaseAdminClient();
  const { data: integ } = await admin
    .from("project_integrations")
    .select("*")
    .eq("project_id", params.projectId)
    .eq("webhook_token", params.token)
    .eq("enabled", true)
    .maybeSingle();

  if (!integ) {
    throw new Error("Invalid or disabled webhook token.");
  }

  const typed = mapIntegrationRow(integ as DbIntegrationRow);
  const rows = params.items.map((item) => ({
    feedback_text: String(item.text ?? item.feedback_text ?? item.comment ?? ""),
    date: item.date ? String(item.date) : now.slice(0, 10),
    rating: item.rating !== undefined && item.rating !== null ? Number(item.rating) : null,
    source: item.source ? String(item.source) : typed.provider,
    user_segment: item.user_segment
      ? String(item.user_segment)
      : item.userSegment
        ? String(item.userSegment)
        : null,
  }));

  const res = await importAndCleanFeedback({
    userId: typed.userId,
    projectId: params.projectId,
    filename: `webhook-${typed.provider}-${now.slice(0, 10)}.json`,
    sourceType: "paste",
    mapping: {
      text: "feedback_text",
      date: "date",
      rating: "rating",
      source: "source",
      userSegment: "user_segment",
    },
    rows,
    rawFileContent: JSON.stringify(params.items),
    supabaseClientOverride: admin,
  });

  await admin
    .from("project_integrations")
    .update({
      last_event_at: now,
      events_received: typed.eventsReceived + res.cleaningSummary.keptRows,
    })
    .eq("id", typed.id);

  return {
    provider: typed.provider,
    keptRows: res.cleaningSummary.keptRows,
    duplicatesRemoved: res.cleaningSummary.duplicatesRemoved,
    piiMaskedTotal: res.cleaningSummary.piiMaskedTotal,
  };
}

export async function runDueScheduledImports(): Promise<{
  checked: number;
  succeeded: number;
  failed: number;
}> {
  const now = new Date();
  const nowIso = now.toISOString();

  let dueSchedules: ScheduledImportRecord[] = [];
  let adminClient: ReturnType<typeof createSupabaseAdminClient> | undefined;

  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    dueSchedules = db.scheduledImports.filter(
      (s) => s.enabled && (!s.nextRunAt || s.nextRunAt <= nowIso)
    );
  } else {
    adminClient = createSupabaseAdminClient();
    const { data, error } = await adminClient
      .from("scheduled_imports")
      .select("*")
      .eq("enabled", true);
    if (error) throw new Error(error.message);
    dueSchedules = (data as DbScheduleRow[])
      .map(mapScheduleRow)
      .filter((s) => !s.nextRunAt || s.nextRunAt <= nowIso);
  }

  let succeeded = 0;
  let failed = 0;

  for (const sched of dueSchedules) {
    try {
      const { rows, rawContent } = await fetchRowsFromConnector({
        connectorType: sched.connectorType,
        feedUrl: sched.feedUrl,
      });
      const headers = Object.keys(rows[0] ?? {});
      const resolvedMapping =
        sched.columnMapping.text && headers.includes(sched.columnMapping.text)
          ? sched.columnMapping
          : guessColumnMapping(headers);

      const importRes = await importAndCleanFeedback({
        userId: sched.userId,
        projectId: sched.projectId,
        filename: `scheduled-${sched.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
        sourceType: sched.connectorType === "csv_url" ? "csv" : "paste",
        mapping: resolvedMapping,
        rows,
        rawFileContent: rawContent.slice(0, 500_000),
        supabaseClientOverride: adminClient,
      });

      const updated: ScheduledImportRecord = {
        ...sched,
        lastRunAt: nowIso,
        nextRunAt: computeNextRunIso(sched.cadence, now),
        lastStatus: "Completed",
        lastSummary: `Kept ${importRes.cleaningSummary.keptRows} clean rows (${importRes.cleaningSummary.duplicatesRemoved} dupes removed).`,
        updatedAt: nowIso,
      };
      if (adminClient) {
        await adminClient
          .from("scheduled_imports")
          .update({
            last_run_at: updated.lastRunAt,
            next_run_at: updated.nextRunAt,
            last_status: updated.lastStatus,
            last_summary: updated.lastSummary,
            updated_at: updated.updatedAt,
          })
          .eq("id", updated.id);
      } else {
        await saveScheduleUpdate(updated);
      }
      succeeded += 1;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Cron sync failed.";
      if (adminClient) {
        await adminClient
          .from("scheduled_imports")
          .update({
            last_run_at: nowIso,
            next_run_at: computeNextRunIso(sched.cadence, now),
            last_status: "Failed",
            last_summary: errMsg,
            updated_at: nowIso,
          })
          .eq("id", sched.id);
      } else {
        await saveScheduleUpdate({
          ...sched,
          lastRunAt: nowIso,
          nextRunAt: computeNextRunIso(sched.cadence, now),
          lastStatus: "Failed",
          lastSummary: errMsg,
          updatedAt: nowIso,
        });
      }
      failed += 1;
    }
  }

  return { checked: dueSchedules.length, succeeded, failed };
}
