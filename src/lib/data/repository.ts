import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  cleanFeedbackRows,
  type CleaningPipelineResult,
} from "@/lib/cleaning/feedback-cleaner";
import {
  mutateSandboxDb,
  readSandboxDb,
  saveSandboxRawFile,
} from "@/lib/data/sandbox-store";
import type {
  ColumnMapping,
  FeedbackItem,
  ImportRecord,
  ImportSourceType,
  Project,
  ProjectInput,
  RawFeedbackRow,
} from "@/lib/types";

interface DbProjectRow {
  id: string;
  user_id: string;
  company: string;
  product: string;
  industry: string;
  business_goal: string;
  target_users: string;
  competitors: string | null;
  market_notes: string | null;
  swot_approved_at: string | null;
  created_at: string;
  updated_at: string;
}

interface DbImportRow {
  id: string;
  project_id: string;
  user_id: string;
  filename: string;
  source_type: ImportSourceType;
  storage_path: string | null;
  column_mapping: ColumnMapping;
  total_rows: number;
  kept_rows: number;
  duplicates_removed: number;
  pii_masked_count: number;
  status: "completed" | "failed";
  error_message: string | null;
  created_at: string;
}

interface DbFeedbackRow {
  id: string;
  project_id: string;
  import_id: string;
  user_id: string;
  feedback_code: string;
  cleaned_text: string;
  text_hash: string;
  feedback_date: string | null;
  rating: number | null;
  source: string | null;
  user_segment: string | null;
  language_hint: FeedbackItem["languageHint"];
  pii_masked_count: number;
  pii_types: string[];
  origin_label: FeedbackItem["originLabel"];
  raw_metadata: Record<string, string>;
  created_at: string;
}

function mapProjectRow(row: DbProjectRow, feedbackCount?: number): Project {
  return {
    id: row.id,
    userId: row.user_id,
    company: row.company,
    product: row.product,
    industry: row.industry,
    businessGoal: row.business_goal,
    targetUsers: row.target_users,
    competitors: row.competitors,
    marketNotes: row.market_notes,
    swotApprovedAt: row.swot_approved_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    feedbackCount,
  };
}

function mapImportRow(row: DbImportRow): ImportRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    userId: row.user_id,
    filename: row.filename,
    sourceType: row.source_type,
    storagePath: row.storage_path,
    columnMapping: row.column_mapping,
    totalRows: row.total_rows,
    keptRows: row.kept_rows,
    duplicatesRemoved: row.duplicates_removed,
    piiMaskedCount: row.pii_masked_count,
    status: row.status,
    errorMessage: row.error_message,
    createdAt: row.created_at,
  };
}

function mapFeedbackRow(row: DbFeedbackRow): FeedbackItem {
  return {
    id: row.id,
    projectId: row.project_id,
    importId: row.import_id,
    userId: row.user_id,
    feedbackCode: row.feedback_code,
    cleanedText: row.cleaned_text,
    textHash: row.text_hash,
    feedbackDate: row.feedback_date,
    rating: row.rating !== null ? Number(row.rating) : null,
    source: row.source,
    userSegment: row.user_segment,
    languageHint: row.language_hint,
    piiMaskedCount: row.pii_masked_count,
    piiTypes: row.pii_types ?? [],
    originLabel: row.origin_label,
    rawMetadata: row.raw_metadata ?? {},
    createdAt: row.created_at,
  };
}

export async function listProjectsForUser(userId: string): Promise<Project[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.projects
      .filter((p) => p.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((p) => ({
        ...p,
        feedbackCount: db.feedbackItems.filter(
          (f) => f.projectId === p.id && f.userId === userId
        ).length,
      }));
  }

  const supabase = await createSupabaseServerClient();
  const { data: projects, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);
  if (!projects || projects.length === 0) return [];

  const { data: countsData } = await supabase
    .from("feedback_items")
    .select("project_id")
    .eq("user_id", userId);

  const countsMap = new Map<string, number>();
  for (const row of countsData ?? []) {
    countsMap.set(row.project_id, (countsMap.get(row.project_id) ?? 0) + 1);
  }

  return (projects as DbProjectRow[]).map((row) =>
    mapProjectRow(row, countsMap.get(row.id) ?? 0)
  );
}

export async function getProjectForUser(
  userId: string,
  projectId: string
): Promise<Project | null> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    const found = db.projects.find(
      (p) => p.id === projectId && p.userId === userId
    );
    if (!found) return null;
    return {
      ...found,
      feedbackCount: db.feedbackItems.filter(
        (f) => f.projectId === found.id && f.userId === userId
      ).length,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const { count } = await supabase
    .from("feedback_items")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("user_id", userId);

  return mapProjectRow(data as DbProjectRow, count ?? 0);
}

export async function createProjectForUser(
  userId: string,
  input: ProjectInput
): Promise<Project> {
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return mutateSandboxDb((db) => {
      const project: Project = {
        id: crypto.randomUUID(),
        userId,
        company: input.company.trim(),
        product: input.product.trim(),
        industry: input.industry.trim(),
        businessGoal: input.businessGoal.trim(),
        targetUsers: input.targetUsers.trim(),
        competitors: input.competitors?.trim() || null,
        marketNotes: input.marketNotes?.trim() || null,
        swotApprovedAt: null,
        createdAt: now,
        updatedAt: now,
        feedbackCount: 0,
      };
      db.projects.push(project);
      db.productEvents.push({
        id: crypto.randomUUID(),
        userId,
        projectId: project.id,
        eventName: "project_created",
        metadata: { product: project.product },
        createdAt: now,
      });
      return project;
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: userId,
      company: input.company.trim(),
      product: input.product.trim(),
      industry: input.industry.trim(),
      business_goal: input.businessGoal.trim(),
      target_users: input.targetUsers.trim(),
      competitors: input.competitors?.trim() || null,
      market_notes: input.marketNotes?.trim() || null,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await supabase.from("product_events").insert({
    user_id: userId,
    project_id: data.id,
    event_name: "project_created",
    metadata: { product: data.product },
  });

  return mapProjectRow(data as DbProjectRow, 0);
}

export async function updateProjectForUser(
  userId: string,
  projectId: string,
  input: ProjectInput
): Promise<Project> {
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    return mutateSandboxDb((db) => {
      const index = db.projects.findIndex(
        (p) => p.id === projectId && p.userId === userId
      );
      if (index === -1) throw new Error("Project not found.");
      const updated: Project = {
        ...db.projects[index],
        company: input.company.trim(),
        product: input.product.trim(),
        industry: input.industry.trim(),
        businessGoal: input.businessGoal.trim(),
        targetUsers: input.targetUsers.trim(),
        competitors: input.competitors?.trim() || null,
        marketNotes: input.marketNotes?.trim() || null,
        updatedAt: now,
      };
      db.projects[index] = updated;
      return updated;
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("projects")
    .update({
      company: input.company.trim(),
      product: input.product.trim(),
      industry: input.industry.trim(),
      business_goal: input.businessGoal.trim(),
      target_users: input.targetUsers.trim(),
      competitors: input.competitors?.trim() || null,
      market_notes: input.marketNotes?.trim() || null,
      updated_at: now,
    })
    .eq("id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapProjectRow(data as DbProjectRow);
}

export async function deleteProjectForUser(
  userId: string,
  projectId: string
): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateSandboxDb((db) => {
      db.projects = db.projects.filter(
        (p) => !(p.id === projectId && p.userId === userId)
      );
      db.imports = db.imports.filter(
        (i) => !(i.projectId === projectId && i.userId === userId)
      );
      db.feedbackItems = db.feedbackItems.filter(
        (f) => !(f.projectId === projectId && f.userId === userId)
      );
    });
    return;
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function listImportsForProject(
  userId: string,
  projectId: string
): Promise<ImportRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.imports
      .filter((i) => i.projectId === projectId && i.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("imports")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data as DbImportRow[]).map(mapImportRow);
}

export async function listFeedbackForProject(
  userId: string,
  projectId: string
): Promise<FeedbackItem[]> {
  if (!isSupabaseConfigured()) {
    const db = await readSandboxDb();
    return db.feedbackItems
      .filter((f) => f.projectId === projectId && f.userId === userId)
      .sort((a, b) => a.feedbackCode.localeCompare(b.feedbackCode));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("feedback_items")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("feedback_code", { ascending: true });

  if (error) throw new Error(error.message);
  return (data as DbFeedbackRow[]).map(mapFeedbackRow);
}

export interface ExecuteImportInput {
  userId: string;
  projectId: string;
  filename: string;
  sourceType: ImportSourceType;
  mapping: ColumnMapping;
  rows: RawFeedbackRow[];
  rawFileContent?: string;
  supabaseClientOverride?: SupabaseClient;
}

export interface ExecuteImportResult {
  importRecord: ImportRecord;
  cleaningSummary: CleaningPipelineResult;
  totalProjectFeedbackCount: number;
}

export async function importAndCleanFeedback(
  input: ExecuteImportInput
): Promise<ExecuteImportResult> {
  const client = input.supabaseClientOverride;

  let existingItems: FeedbackItem[];
  if (client) {
    const { data: proj } = await client
      .from("projects")
      .select("id")
      .eq("id", input.projectId)
      .eq("user_id", input.userId)
      .maybeSingle();
    if (!proj) throw new Error("Project not found or access denied.");

    const { data: fbRows, error: fbErr } = await client
      .from("feedback_items")
      .select("*")
      .eq("project_id", input.projectId)
      .eq("user_id", input.userId)
      .order("feedback_code", { ascending: true });
    if (fbErr) throw new Error(fbErr.message);
    existingItems = (fbRows as DbFeedbackRow[]).map(mapFeedbackRow);
  } else {
    const project = await getProjectForUser(input.userId, input.projectId);
    if (!project) {
      throw new Error("Project not found or access denied.");
    }
    existingItems = await listFeedbackForProject(
      input.userId,
      input.projectId
    );
  }
  const existingHashes = new Set(existingItems.map((i) => i.textHash));
  const cleaningSummary = cleanFeedbackRows(
    input.rows,
    input.mapping,
    existingHashes
  );

  const now = new Date().toISOString();
  const importId = crypto.randomUUID();
  const startingIndex = existingItems.length + 1;

  if (!isSupabaseConfigured()) {
    let storagePath: string | null = null;
    if (input.rawFileContent) {
      storagePath = await saveSandboxRawFile(
        input.userId,
        input.projectId,
        importId,
        input.filename,
        input.rawFileContent
      );
    }

    return mutateSandboxDb((db) => {
      const importRecord: ImportRecord = {
        id: importId,
        projectId: input.projectId,
        userId: input.userId,
        filename: input.filename,
        sourceType: input.sourceType,
        storagePath,
        columnMapping: input.mapping,
        totalRows: cleaningSummary.totalRows,
        keptRows: cleaningSummary.keptRows,
        duplicatesRemoved: cleaningSummary.duplicatesRemoved,
        piiMaskedCount: cleaningSummary.piiMaskedTotal,
        status: "completed",
        errorMessage: null,
        createdAt: now,
      };
      db.imports.push(importRecord);

      const newItems: FeedbackItem[] = cleaningSummary.items.map((item, idx) => ({
        id: crypto.randomUUID(),
        projectId: input.projectId,
        importId,
        userId: input.userId,
        feedbackCode: `FB-${String(startingIndex + idx).padStart(3, "0")}`,
        cleanedText: item.cleanedText,
        textHash: item.textHash,
        feedbackDate: item.feedbackDate,
        rating: item.rating,
        source: item.source,
        userSegment: item.userSegment,
        languageHint: item.languageHint,
        piiMaskedCount: item.piiMaskedCount,
        piiTypes: item.piiTypes,
        originLabel: "From data",
        rawMetadata: item.rawMetadata,
        createdAt: now,
      }));
      db.feedbackItems.push(...newItems);

      const projectIdx = db.projects.findIndex((p) => p.id === input.projectId);
      if (projectIdx !== -1) {
        db.projects[projectIdx].updatedAt = now;
      }

      db.productEvents.push({
        id: crypto.randomUUID(),
        userId: input.userId,
        projectId: input.projectId,
        eventName:
          input.sourceType === "sample"
            ? "sample_dataset_loaded"
            : "import_completed",
        metadata: {
          keptRows: cleaningSummary.keptRows,
          duplicatesRemoved: cleaningSummary.duplicatesRemoved,
          piiMaskedTotal: cleaningSummary.piiMaskedTotal,
        },
        createdAt: now,
      });

      const totalProjectFeedbackCount = db.feedbackItems.filter(
        (f) => f.projectId === input.projectId && f.userId === input.userId
      ).length;

      return {
        importRecord,
        cleaningSummary,
        totalProjectFeedbackCount,
      };
    });
  }

  const supabase = client ?? (await createSupabaseServerClient());

  let storagePath: string | null = null;
  if (input.rawFileContent) {
    const safeName = input.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectPath = `${input.userId}/${input.projectId}/${importId}_${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from("raw-imports")
      .upload(objectPath, Buffer.from(input.rawFileContent, "utf8"), {
        contentType: "text/csv;charset=utf-8",
        upsert: false,
      });
    if (!uploadError) {
      storagePath = objectPath;
    }
  }

  const { data: importData, error: importError } = await supabase
    .from("imports")
    .insert({
      id: importId,
      project_id: input.projectId,
      user_id: input.userId,
      filename: input.filename,
      source_type: input.sourceType,
      storage_path: storagePath,
      column_mapping: input.mapping,
      total_rows: cleaningSummary.totalRows,
      kept_rows: cleaningSummary.keptRows,
      duplicates_removed: cleaningSummary.duplicatesRemoved,
      pii_masked_count: cleaningSummary.piiMaskedTotal,
      status: "completed",
    })
    .select("*")
    .single();

  if (importError) throw new Error(importError.message);

  if (cleaningSummary.items.length > 0) {
    const rowsToInsert = cleaningSummary.items.map((item, idx) => ({
      project_id: input.projectId,
      import_id: importId,
      user_id: input.userId,
      feedback_code: `FB-${String(startingIndex + idx).padStart(3, "0")}`,
      cleaned_text: item.cleanedText,
      text_hash: item.textHash,
      feedback_date: item.feedbackDate,
      rating: item.rating,
      source: item.source,
      user_segment: item.userSegment,
      language_hint: item.languageHint,
      pii_masked_count: item.piiMaskedCount,
      pii_types: item.piiTypes,
      origin_label: "From data" as const,
      raw_metadata: item.rawMetadata,
    }));

    // Insert in batches of 200 to support large files cleanly
    for (let i = 0; i < rowsToInsert.length; i += 200) {
      const batch = rowsToInsert.slice(i, i + 200);
      const { error: insertError } = await supabase
        .from("feedback_items")
        .insert(batch);
      if (insertError) throw new Error(insertError.message);
    }
  }

  await supabase
    .from("projects")
    .update({ updated_at: now })
    .eq("id", input.projectId)
    .eq("user_id", input.userId);

  await supabase.from("product_events").insert({
    user_id: input.userId,
    project_id: input.projectId,
    event_name:
      input.sourceType === "sample"
        ? "sample_dataset_loaded"
        : "import_completed",
    metadata: {
      keptRows: cleaningSummary.keptRows,
      duplicatesRemoved: cleaningSummary.duplicatesRemoved,
      piiMaskedTotal: cleaningSummary.piiMaskedTotal,
    },
  });

  return {
    importRecord: mapImportRow(importData as DbImportRow),
    cleaningSummary,
    totalProjectFeedbackCount: existingItems.length + cleaningSummary.keptRows,
  };
}
