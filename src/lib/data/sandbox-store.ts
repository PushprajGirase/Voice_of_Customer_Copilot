import { promises as fs } from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import type {
  AnalysisRun,
  EvalRunRecord,
  FeedbackItem,
  FrameworkScoreRecord,
  ImportRecord,
  KanoSurveyResponseRecord,
  Opportunity,
  Project,
  ProjectIntegrationRecord,
  ReportRecord,
  RoadmapItem,
  ScheduledImportRecord,
  SwotPoint,
  Theme,
  ThemeFeedbackLink,
} from "@/lib/types";

export interface SandboxUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

export interface ProductEventRecord {
  id: string;
  userId: string;
  projectId: string | null;
  eventName: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SandboxDatabase {
  users: SandboxUserRecord[];
  projects: Project[];
  imports: ImportRecord[];
  feedbackItems: FeedbackItem[];
  swotPoints: SwotPoint[];
  themes: Theme[];
  themeFeedbackLinks: ThemeFeedbackLink[];
  analysisRuns: AnalysisRun[];
  opportunities: Opportunity[];
  frameworkScores: FrameworkScoreRecord[];
  roadmapItems: RoadmapItem[];
  reports: ReportRecord[];
  kanoSurveyResponses: KanoSurveyResponseRecord[];
  evalRuns: EvalRunRecord[];
  scheduledImports: ScheduledImportRecord[];
  projectIntegrations: ProjectIntegrationRecord[];
  productEvents: ProductEventRecord[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "voc-copilot-sandbox")
  : path.join(process.cwd(), ".voc-local-data");
const DB_PATH = path.join(DATA_DIR, "store.json");
const RAW_DIR = path.join(DATA_DIR, "raw-imports");

const EMPTY_DB: SandboxDatabase = {
  users: [],
  projects: [],
  imports: [],
  feedbackItems: [],
  swotPoints: [],
  themes: [],
  themeFeedbackLinks: [],
  analysisRuns: [],
  opportunities: [],
  frameworkScores: [],
  roadmapItems: [],
  reports: [],
  kanoSurveyResponses: [],
  evalRuns: [],
  scheduledImports: [],
  projectIntegrations: [],
  productEvents: [],
};

let writeQueue: Promise<void> = Promise.resolve();

async function ensureDirs() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(RAW_DIR, { recursive: true });
}

export async function readSandboxDb(): Promise<SandboxDatabase> {
  await ensureDirs();
  try {
    const content = await fs.readFile(DB_PATH, "utf8");
    const parsed = JSON.parse(content) as Partial<SandboxDatabase>;
    return {
      users: parsed.users ?? [],
      projects: (parsed.projects ?? []).map((p) => ({
        ...p,
        swotApprovedAt: p.swotApprovedAt ?? null,
      })),
      imports: parsed.imports ?? [],
      feedbackItems: parsed.feedbackItems ?? [],
      swotPoints: parsed.swotPoints ?? [],
      themes: parsed.themes ?? [],
      themeFeedbackLinks: parsed.themeFeedbackLinks ?? [],
      analysisRuns: parsed.analysisRuns ?? [],
      opportunities: parsed.opportunities ?? [],
      frameworkScores: parsed.frameworkScores ?? [],
      roadmapItems: parsed.roadmapItems ?? [],
      reports: parsed.reports ?? [],
      kanoSurveyResponses: parsed.kanoSurveyResponses ?? [],
      evalRuns: parsed.evalRuns ?? [],
      scheduledImports: parsed.scheduledImports ?? [],
      projectIntegrations: parsed.projectIntegrations ?? [],
      productEvents: parsed.productEvents ?? [],
    };
  } catch {
    return structuredClone(EMPTY_DB);
  }
}

export async function mutateSandboxDb<T>(
  mutator: (db: SandboxDatabase) => Promise<T> | T
): Promise<T> {
  let result!: T;
  writeQueue = writeQueue.then(async () => {
    const db = await readSandboxDb();
    result = await mutator(db);
    await ensureDirs();
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
  });
  await writeQueue;
  return result;
}

export async function saveSandboxRawFile(
  userId: string,
  projectId: string,
  importId: string,
  filename: string,
  content: string | Buffer
): Promise<string> {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const relPath = path.join(userId, projectId, `${importId}_${safeName}`);
  const fullPath = path.join(RAW_DIR, relPath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, content);
  return relPath.replace(/\\/g, "/");
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}
