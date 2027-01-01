import { z } from "zod";
import {
  generateValidatedJSON,
  getActiveLLMProvider,
  wrapUntrustedFeedback,
} from "@/lib/llm/provider";
import { verifyEvidenceBatch } from "@/lib/analysis/quote-verifier";
import { calculateThemeMetrics } from "@/lib/analysis/metrics-calculator";
import type {
  FeedbackItem,
  Project,
  ThemeSentiment,
  ThemeSeverity,
  ThemeTrend,
  VerifiedQuoteEvidence,
} from "@/lib/types";

export const THEME_PROMPT_VERSION = "v2.0-themes-verified";

const ThemeCandidateSchema = z.object({
  name: z.string().min(3).max(140),
  description: z.string().min(5).max(500),
  sentiment: z.enum(["positive", "negative", "neutral", "mixed"]),
  severity: z.enum(["critical", "high", "medium", "low"]),
  links: z
    .array(
      z.object({
        feedbackCode: z.string().min(2),
        quote: z.string().min(4),
      })
    )
    .min(1),
});

const ThemeBatchResponseSchema = z.object({
  themes: z.array(ThemeCandidateSchema).min(1),
});

export interface GeneratedThemeDraft {
  name: string;
  description: string;
  sentiment: ThemeSentiment;
  severity: ThemeSeverity;
  trend: ThemeTrend;
  affectedSegments: string[];
  mentionCount: number;
  percentage: number;
  verifiedQuotes: VerifiedQuoteEvidence[];
}

export interface ThemeBatchResult {
  providerLabel: string;
  promptVersion: string;
  batchIndex: number;
  totalBatches: number;
  processedFeedbackIds: string[];
  drafts: GeneratedThemeDraft[];
  rejectedQuotesCount: number;
}

export async function runThemeBatchAnalysis(params: {
  project: Project;
  allFeedback: FeedbackItem[];
  batchItems: FeedbackItem[];
  batchIndex: number;
  totalBatches: number;
}): Promise<ThemeBatchResult> {
  const { project, allFeedback, batchItems, batchIndex, totalBatches } = params;
  const feedbackById = new Map(allFeedback.map((f) => [f.id, f]));

  const llmProvider = getActiveLLMProvider();
  if (!llmProvider) {
    return runHeuristicThemeBatch({
      allFeedback,
      batchItems,
      batchIndex,
      totalBatches,
      feedbackById,
    });
  }

  const systemPrompt = [
    "You are a senior Product Manager clustering customer feedback into themes and pain points.",
    "STRICT RULES:",
    "1. Cluster feedback items by concrete user problem or delight theme.",
    "2. For EVERY linked feedback item, return its exact feedbackCode and an EXACT verbatim quote copied from that item's text.",
    "3. Keep quotes in their original language (English, Hindi Devanagari, or Hinglish). Never translate or paraphrase.",
    "4. Do NOT calculate counts, percentages, or trends—code computes those automatically.",
    "5. Return JSON: { themes: [{ name, description, sentiment: 'positive'|'negative'|'neutral'|'mixed', severity: 'critical'|'high'|'medium'|'low', links: [{ feedbackCode, quote }] }] }.",
  ].join("\n");

  const userPrompt = [
    `Company: ${project.company}`,
    `Product: ${project.product}`,
    `Business Goal: ${project.businessGoal}`,
    "",
    wrapUntrustedFeedback(
      batchItems.map((item) => ({
        feedbackCode: item.feedbackCode,
        text: item.cleanedText,
        rating: item.rating,
        source: item.source,
        userSegment: item.userSegment,
        date: item.feedbackDate,
      }))
    ),
  ].join("\n");

  const parsed = await generateValidatedJSON(
    llmProvider,
    { systemPrompt, userPrompt, temperature: 0.15 },
    ThemeBatchResponseSchema
  );

  let rejectedQuotesCount = 0;
  const drafts: GeneratedThemeDraft[] = [];

  for (const theme of parsed.themes) {
    const verification = verifyEvidenceBatch(theme.links, allFeedback);
    rejectedQuotesCount += verification.rejectedCount;
    if (verification.verifiedEvidence.length === 0) continue;

    const linkedItems = verification.verifiedEvidence
      .map((ev) => feedbackById.get(ev.feedbackId))
      .filter((x): x is FeedbackItem => Boolean(x));

    const metrics = calculateThemeMetrics(
      linkedItems,
      allFeedback.length,
      theme.sentiment
    );

    drafts.push({
      name: theme.name.trim(),
      description: theme.description.trim(),
      sentiment: metrics.sentiment,
      severity: theme.severity,
      trend: metrics.trend,
      affectedSegments: metrics.affectedSegments,
      mentionCount: metrics.mentionCount,
      percentage: metrics.percentage,
      verifiedQuotes: verification.verifiedEvidence,
    });
  }

  return {
    providerLabel: `${llmProvider.name} (${llmProvider.model})`,
    promptVersion: THEME_PROMPT_VERSION,
    batchIndex,
    totalBatches,
    processedFeedbackIds: batchItems.map((i) => i.id),
    drafts,
    rejectedQuotesCount,
  };
}

interface HeuristicClusterRule {
  name: string;
  description: string;
  fallbackSentiment: ThemeSentiment;
  severity: ThemeSeverity;
  keywords: RegExp;
}

const HEURISTIC_THEME_RULES: HeuristicClusterRule[] = [
  {
    name: "Payment Failures, Pending States & Refund Delays",
    description:
      "Transactions getting stuck in pending states, double-debits on slow networks, and multi-day refund turnaround times.",
    fallbackSentiment: "negative",
    severity: "critical",
    keywords:
      /(stuck|pending|failed|फेल|रिफंड|दो बार कट|settlement.*ruka|ruka hua|बैंक बैलेंस|bill fetch)/i,
  },
  {
    name: "App Speed, Network Lag & OS/Battery Issues",
    description:
      "App freezing on weak connections, Android 15 scanner battery drain, Redmi gallery crashes, and iOS Face ID regression.",
    fallbackSentiment: "negative",
    severity: "high",
    keywords:
      /(slow|freeze|battery drain|crashes|biometric|face id|weak ho|redmi)/i,
  },
  {
    name: "KYC, SIM Verification & OTP Onboarding Friction",
    description:
      "Repeated Aadhaar KYC rejections, SIM binding errors, broken NRI SMS OTPs, and phone-number change lockouts.",
    fallbackSentiment: "negative",
    severity: "high",
    keywords: /(kyc|सिम कार्ड|वेरिफिकेशन|otp|sms verification|custom vpa)/i,
  },
  {
    name: "Customer Support Loops & Ticket Resolution",
    description:
      "Automated FAQ bots blocking live-agent escalation for urgent payment/refund tickets and bounced support emails.",
    fallbackSentiment: "negative",
    severity: "high",
    keywords:
      /(support bot|live agent|bounced|closed without|कोई सही जवाब नहीं|refund)/i,
  },
  {
    name: "Home Screen Ad Clutter & Cashback Quality",
    description:
      "Loan/insurance banners crowding core payment actions, notification spam, and low-value scratch-card coupons.",
    fallbackSentiment: "negative",
    severity: "medium",
    keywords:
      /(loan|इंश्योरेंस बैनर|कन्फ्यूजिंग|scratch cards|spam|referral bonus)/i,
  },
  {
    name: "SMB Merchant Tools, Voice Alerts & Settlements",
    description:
      "Merchants love Hindi QR voice alerts and nightly summaries, while requesting GST exports, multi-staff logins, and lower instant-settlement fees.",
    fallbackSentiment: "mixed",
    severity: "high",
    keywords:
      /(merchant|gst|multi-staff|cashier|voice alert|साउंडबॉक्स|settlement summary|0\.5% fee)/i,
  },
  {
    name: "Fast QR Scanning & UPI Lite Experience",
    description:
      "Praise for sub-second QR scanning, lock-screen widgets, pin-free UPI Lite rides, and wrong-UPI-ID safety warnings.",
    fallbackSentiment: "positive",
    severity: "low",
    keywords:
      /(qr scan|upi lite|widget|wrong upi id|credit card bill|smooth|4,500)/i,
  },
  {
    name: "Smart Expense Categorization & Split Ledgers",
    description:
      "Strong adoption of auto-categorized expenses, weekly digests, and flatmate splits alongside requests for 80% budget alerts and custom tags.",
    fallbackSentiment: "positive",
    severity: "low",
    keywords:
      /(auto-categorizing|expense|spending insights|split bill|flatmate|autopay|डार्क मोड|receipt pdf|budget alerts|search)/i,
  },
];

function extractBestQuote(text: string): string {
  const sentenceMatch = text.match(/^.{15,180}?[।.!?](?:\s|$)/);
  if (sentenceMatch) return sentenceMatch[0].trim();
  return text.slice(0, Math.min(text.length, 160)).trim();
}

function runHeuristicThemeBatch(params: {
  allFeedback: FeedbackItem[];
  batchItems: FeedbackItem[];
  batchIndex: number;
  totalBatches: number;
  feedbackById: Map<string, FeedbackItem>;
}): ThemeBatchResult {
  const { allFeedback, batchItems, batchIndex, totalBatches, feedbackById } =
    params;

  const assignedIds = new Set<string>();
  const drafts: GeneratedThemeDraft[] = [];

  for (const rule of HEURISTIC_THEME_RULES) {
    const matched = batchItems.filter((item) =>
      rule.keywords.test(item.cleanedText)
    );
    if (matched.length === 0) continue;

    for (const m of matched) assignedIds.add(m.id);

    const verification = verifyEvidenceBatch(
      matched.map((item) => ({
        feedbackCode: item.feedbackCode,
        quote: extractBestQuote(item.cleanedText),
      })),
      allFeedback
    );

    if (verification.verifiedEvidence.length === 0) continue;

    const linkedItems = verification.verifiedEvidence
      .map((ev) => feedbackById.get(ev.feedbackId))
      .filter((x): x is FeedbackItem => Boolean(x));

    const metrics = calculateThemeMetrics(
      linkedItems,
      allFeedback.length,
      rule.fallbackSentiment
    );

    drafts.push({
      name: rule.name,
      description: rule.description,
      sentiment: metrics.sentiment,
      severity: rule.severity,
      trend: metrics.trend,
      affectedSegments: metrics.affectedSegments,
      mentionCount: metrics.mentionCount,
      percentage: metrics.percentage,
      verifiedQuotes: verification.verifiedEvidence,
    });
  }

  // Catch any unassigned items in general feedback cluster so no custom CSV rows are lost
  const unassigned = batchItems.filter((item) => !assignedIds.has(item.id));
  if (unassigned.length > 0) {
    const verification = verifyEvidenceBatch(
      unassigned.map((item) => ({
        feedbackCode: item.feedbackCode,
        quote: extractBestQuote(item.cleanedText),
      })),
      allFeedback
    );
    if (verification.verifiedEvidence.length > 0) {
      const linkedItems = verification.verifiedEvidence
        .map((ev) => feedbackById.get(ev.feedbackId))
        .filter((x): x is FeedbackItem => Boolean(x));
      const metrics = calculateThemeMetrics(
        linkedItems,
        allFeedback.length,
        "mixed"
      );
      drafts.push({
        name: "General Product Usability & Feature Requests",
        description:
          "Additional customer observations that do not fall into a narrower cluster.",
        sentiment: metrics.sentiment,
        severity: "medium",
        trend: metrics.trend,
        affectedSegments: metrics.affectedSegments,
        mentionCount: metrics.mentionCount,
        percentage: metrics.percentage,
        verifiedQuotes: verification.verifiedEvidence,
      });
    }
  }

  return {
    providerLabel: "heuristic-local (No LLM API key in .env.local)",
    promptVersion: THEME_PROMPT_VERSION,
    batchIndex,
    totalBatches,
    processedFeedbackIds: batchItems.map((i) => i.id),
    drafts,
    rejectedQuotesCount: 0,
  };
}
