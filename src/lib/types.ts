export type OriginLabel = "From data" | "AI estimate" | "Entered by user";

export type LanguageHint = "english" | "hindi" | "hinglish" | "mixed";

export type ImportSourceType = "csv" | "xlsx" | "paste" | "sample";

export type ReviewStatus = "pending" | "approved" | "rejected";

export type SwotQuadrant = "strength" | "weakness" | "opportunity" | "threat";

export type SwotConfidence = "high" | "medium" | "low" | "not_enough_data";

export type ThemeSentiment = "positive" | "negative" | "neutral" | "mixed";

export type ThemeSeverity = "critical" | "high" | "medium" | "low";

export type ThemeTrend = "rising" | "falling" | "stable" | "not_enough_data";

export interface UserSession {
  id: string;
  email: string;
  mode: "supabase" | "sandbox";
}

export interface Project {
  id: string;
  userId: string;
  company: string;
  product: string;
  industry: string;
  businessGoal: string;
  targetUsers: string;
  competitors: string | null;
  marketNotes: string | null;
  swotApprovedAt: string | null;
  createdAt: string;
  updatedAt: string;
  feedbackCount?: number;
}

export interface ColumnMapping {
  text: string;
  date?: string;
  rating?: string;
  source?: string;
  userSegment?: string;
}

export interface ImportRecord {
  id: string;
  projectId: string;
  userId: string;
  filename: string;
  sourceType: ImportSourceType;
  storagePath: string | null;
  columnMapping: ColumnMapping;
  totalRows: number;
  keptRows: number;
  duplicatesRemoved: number;
  piiMaskedCount: number;
  status: "completed" | "failed";
  errorMessage: string | null;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  projectId: string;
  importId: string;
  userId: string;
  feedbackCode: string;
  cleanedText: string;
  textHash: string;
  feedbackDate: string | null;
  rating: number | null;
  source: string | null;
  userSegment: string | null;
  languageHint: LanguageHint;
  piiMaskedCount: number;
  piiTypes: string[];
  originLabel: OriginLabel;
  rawMetadata: Record<string, string>;
  createdAt: string;
}

export interface VerifiedQuoteEvidence {
  feedbackId: string;
  feedbackCode: string;
  quote: string;
  verified: boolean;
  languageHint?: LanguageHint;
  source?: string | null;
  rating?: number | null;
  userSegment?: string | null;
}

export interface SwotPoint {
  id: string;
  projectId: string;
  userId: string;
  quadrant: SwotQuadrant;
  title: string;
  description: string;
  evidence: VerifiedQuoteEvidence[];
  mentionCount: number;
  confidence: SwotConfidence;
  isHypothesis: boolean;
  originLabel: OriginLabel;
  status: ReviewStatus;
  editedByUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Theme {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  description: string;
  sentiment: ThemeSentiment;
  severity: ThemeSeverity;
  severityOrigin: OriginLabel;
  trend: ThemeTrend;
  affectedSegments: string[];
  mentionCount: number;
  percentage: number;
  verifiedQuotes: VerifiedQuoteEvidence[];
  originLabel: OriginLabel;
  status: ReviewStatus;
  editedByUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ThemeFeedbackLink {
  id: string;
  projectId: string;
  themeId: string;
  feedbackId: string;
  userId: string;
  quote: string;
  verified: boolean;
  createdAt: string;
}

export interface AnalysisRun {
  id: string;
  projectId: string;
  userId: string;
  kind: "swot" | "themes";
  providerName: string;
  promptVersion: string;
  totalBatches: number;
  completedBatches: number;
  processedFeedbackIds: string[];
  status: "running" | "completed" | "failed";
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectInput {
  company: string;
  product: string;
  industry: string;
  businessGoal: string;
  targetUsers: string;
  competitors?: string | null;
  marketNotes?: string | null;
}

export interface RawFeedbackRow {
  [key: string]: string | number | boolean | null | undefined;
}

export interface Opportunity {
  id: string;
  projectId: string;
  userId: string;
  themeId: string | null;
  title: string;
  problemStatement: string;
  candidateSolution: string;
  targetSegment: string | null;
  evidence: VerifiedQuoteEvidence[];
  mentionCount: number;
  originLabel: OriginLabel;
  status: ReviewStatus;
  editedByUser: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RiceInputsPayload {
  reach: number | null;
  reachOrigin: OriginLabel;
  impact: 0.25 | 0.5 | 1 | 2 | 3 | null;
  impactOrigin: OriginLabel;
  confidence: number | null;
  confidenceOrigin: OriginLabel;
  effort: number | null;
  effortOrigin: OriginLabel;
}

export interface FrameworkScoreRecord {
  id: string;
  projectId: string;
  opportunityId: string;
  userId: string;
  framework: "rice" | "ice" | "moscow" | "kano" | "value_vs_effort";
  inputs: RiceInputsPayload | Record<string, unknown>;
  calculatedScore: number | null;
  categoryLabel: string | null;
  rationale: string | null;
  isProvisional: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RoadmapBucket = "now" | "next" | "later";

export interface RoadmapItem {
  id: string;
  projectId: string;
  opportunityId: string | null;
  userId: string;
  bucket: RoadmapBucket;
  title: string;
  reason: string;
  successMetric: string;
  riceScore: number | null;
  evidenceCodes: string[];
  originLabel: OriginLabel;
  status: ReviewStatus;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRecord {
  id: string;
  projectId: string;
  userId: string;
  title: string;
  summaryStats: Record<string, unknown>;
  createdAt: string;
}

export interface KanoSurveyResponseRecord {
  id: string;
  projectId: string;
  opportunityId: string;
  userId: string;
  respondentLabel: string | null;
  functionalAnswer: "like" | "expect" | "neutral" | "tolerate" | "dislike";
  dysfunctionalAnswer: "like" | "expect" | "neutral" | "tolerate" | "dislike";
  evaluatedCategory: "M" | "O" | "A" | "I" | "R" | "Q";
  createdAt: string;
}

export interface EvalFailureItem {
  itemCode: string;
  textSnippet: string;
  expectedTheme: string;
  predictedTheme: string | null;
  expectedSentiment: ThemeSentiment;
  predictedSentiment: ThemeSentiment | null;
  predictedQuote: string | null;
  quoteValid: boolean;
  failureReasons: string[];
}

export interface EvalRunRecord {
  id: string;
  projectId: string;
  userId: string;
  datasetName: string;
  promptVersion: string;
  providerName: string;
  totalItems: number;
  themePrecision: number;
  themeRecall: number;
  sentimentAccuracy: number;
  quoteValidityRate: number;
  failures: EvalFailureItem[];
  createdAt: string;
}

export type ScheduleCadence = "hourly" | "daily" | "weekly";
export type ConnectorType = "csv_url" | "json_feed" | "app_store_feed";

export interface ScheduledImportRecord {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  connectorType: ConnectorType;
  feedUrl: string;
  cadence: ScheduleCadence;
  columnMapping: ColumnMapping;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastStatus: string | null;
  lastSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export type IntegrationProviderType =
  | "webhook"
  | "zendesk"
  | "intercom"
  | "play_store";

export interface ProjectIntegrationRecord {
  id: string;
  projectId: string;
  userId: string;
  provider: IntegrationProviderType;
  label: string;
  webhookToken: string;
  enabled: boolean;
  lastEventAt: string | null;
  eventsReceived: number;
  createdAt: string;
}
