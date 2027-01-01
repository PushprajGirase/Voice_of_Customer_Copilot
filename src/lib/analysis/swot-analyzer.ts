import { z } from "zod";
import {
  generateValidatedJSON,
  getActiveLLMProvider,
  wrapUntrustedFeedback,
} from "@/lib/llm/provider";
import { verifyEvidenceBatch } from "@/lib/analysis/quote-verifier";
import { calculateSwotConfidence } from "@/lib/analysis/metrics-calculator";
import type {
  FeedbackItem,
  Project,
  SwotConfidence,
  SwotQuadrant,
  VerifiedQuoteEvidence,
} from "@/lib/types";

export const SWOT_PROMPT_VERSION = "v2.0-swot-verified";
export const ANALYSIS_BATCH_SIZE = 20;

const SwotCandidateSchema = z.object({
  quadrant: z.enum(["strength", "weakness", "opportunity", "threat"]),
  title: z.string().min(3).max(160),
  description: z.string().min(5).max(600),
  evidence: z
    .array(
      z.object({
        feedbackCode: z.string().min(2),
        quote: z.string().min(4),
      })
    )
    .default([]),
});

const SwotBatchResponseSchema = z.object({
  points: z.array(SwotCandidateSchema).min(1),
});

export interface GeneratedSwotDraft {
  quadrant: SwotQuadrant;
  title: string;
  description: string;
  evidence: VerifiedQuoteEvidence[];
  mentionCount: number;
  confidence: SwotConfidence;
  isHypothesis: boolean;
  originLabel: "From data" | "AI estimate";
}

export interface SwotBatchResult {
  providerLabel: string;
  promptVersion: string;
  batchIndex: number;
  totalBatches: number;
  processedFeedbackIds: string[];
  drafts: GeneratedSwotDraft[];
  rejectedQuotesCount: number;
}

export async function runSwotBatchAnalysis(params: {
  project: Project;
  allFeedback: FeedbackItem[];
  batchItems: FeedbackItem[];
  batchIndex: number;
  totalBatches: number;
}): Promise<SwotBatchResult> {
  const { project, allFeedback, batchItems, batchIndex, totalBatches } = params;
  const hasMarketContext = Boolean(
    project.competitors?.trim() || project.marketNotes?.trim()
  );

  const llmProvider = getActiveLLMProvider();
  if (!llmProvider) {
    return runHeuristicSwotBatch({
      project,
      allFeedback,
      batchItems,
      batchIndex,
      totalBatches,
      hasMarketContext,
    });
  }

  const systemPrompt = [
    "You are a senior Product Manager building an evidence-backed SWOT analysis.",
    "STRICT RULES:",
    "1. Strengths and Weaknesses MUST cite exact verbatim quotes from the provided feedback items using their exact feedbackCode.",
    "2. Keep quotes in their original language (English, Hindi Devanagari, or Hinglish). Never translate quotes.",
    "3. Do NOT invent quotes or feedback IDs. If no evidence exists, return an empty evidence array.",
    hasMarketContext
      ? "4. Ground Opportunities and Threats in the user's competitor/market notes and feedback gaps."
      : "4. The user did NOT supply competitor or market notes. Propose Opportunities and Threats strictly as cautious hypotheses grounded in feedback signals where available.",
    "5. Return valid JSON matching: { points: [{ quadrant: 'strength'|'weakness'|'opportunity'|'threat', title, description, evidence: [{ feedbackCode, quote }] }] }.",
  ].join("\n");

  const userPrompt = [
    `Company: ${project.company}`,
    `Product: ${project.product}`,
    `Industry: ${project.industry}`,
    `Business Goal: ${project.businessGoal}`,
    `Target Users: ${project.targetUsers}`,
    `Competitors: ${project.competitors || "None supplied"}`,
    `Market Notes: ${project.marketNotes || "None supplied"}`,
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
    SwotBatchResponseSchema
  );

  let rejectedQuotesCount = 0;
  const drafts: GeneratedSwotDraft[] = [];

  for (const point of parsed.points) {
    const verification = verifyEvidenceBatch(point.evidence ?? [], allFeedback);
    rejectedQuotesCount += verification.rejectedCount;

    const isOppOrThreat =
      point.quadrant === "opportunity" || point.quadrant === "threat";
    const isHypothesis = isOppOrThreat && !hasMarketContext;
    const mentionCount = verification.verifiedEvidence.length;
    const confidence = calculateSwotConfidence(mentionCount, isHypothesis);

    drafts.push({
      quadrant: point.quadrant,
      title: point.title.trim(),
      description: point.description.trim(),
      evidence: verification.verifiedEvidence,
      mentionCount,
      confidence,
      isHypothesis,
      originLabel:
        mentionCount > 0 && !isHypothesis ? "From data" : "AI estimate",
    });
  }

  return {
    providerLabel: `${llmProvider.name} (${llmProvider.model})`,
    promptVersion: SWOT_PROMPT_VERSION,
    batchIndex,
    totalBatches,
    processedFeedbackIds: batchItems.map((i) => i.id),
    drafts,
    rejectedQuotesCount,
  };
}

interface HeuristicSwotRule {
  quadrant: SwotQuadrant;
  title: string;
  description: string;
  keywords: RegExp;
  requiresMarketContext?: boolean;
}

const HEURISTIC_SWOT_RULES: HeuristicSwotRule[] = [
  {
    quadrant: "strength",
    title: "Fast QR Scanning & Frictionless Low-Ticket Payments",
    description:
      "Users praise sub-second QR scanning, UPI Lite pin-free payments, and iOS lock-screen widget convenience.",
    keywords:
      /\b(qr|upi lite|smooth|fast|instant|widget|super helpful|voice alert|5 stars|easy tha|lifesaver)\b/i,
  },
  {
    quadrant: "strength",
    title: "Smart Expense Categorization & Automated Insights",
    description:
      "Power users and students value auto-categorization, split-bill ledgers, and clean autopay/digest flows.",
    keywords:
      /\b(auto-categorizing|expense|spending insights|split bill|flatmate|autopay|dark mode|डार्क मोड|खर्च चार्ट|receipt pdf)\b/i,
  },
  {
    quadrant: "weakness",
    title: "Payment Failures, Pending States & Slow Refunds",
    description:
      "Critical friction around stuck UPI transactions, double-debits on slow networks, and multi-day refund delays.",
    keywords:
      /(stuck|pending|failed|फेल|रिफंड|दो बार कट|settlement.*ruka|ruka hua|error|बैंक बैलेंस|sim card|सिम कार्ड|वेरिफिकेशन)/i,
  },
  {
    quadrant: "weakness",
    title: "App Performance Freeze, Battery Drain & Login/KYC Friction",
    description:
      "Users on weak networks or recent OS updates report 8-second freezes, Face ID breakage, KYC loops, and OTP migration blockers.",
    keywords:
      /(slow|freeze|battery drain|crashes|biometric|face id|kyc|otp|नए यूज़र्स|कन्फ्यूजिंग|बैनर)/i,
  },
  {
    quadrant: "weakness",
    title: "Support Escalation Gaps & Home-Screen Ad Clutter",
    description:
      "Customers complain about looping support bots, bouncing emails, and intrusive loan/insurance banners.",
    keywords:
      /(support bot|live agent|bounced|closed without|कोई सही जवाब नहीं|loan ads|spam|scratch cards|useless)/i,
  },
  {
    quadrant: "opportunity",
    title: "SMB Merchant GST Exports, Multi-Staff Mode & Voice Alerts",
    description:
      "Small merchants explicitly request GST-ready CSV/PDF summaries, cashier-only logins, and reliable bilingual voice confirmations.",
    keywords:
      /(merchant|gst|multi-staff|cashier|voice alert|साउंडबॉक्स|settlement summary|0\.5% fee)/i,
  },
  {
    quadrant: "opportunity",
    title: "Proactive Budget Alerts & Custom Expense Tagging",
    description:
      "Engaged users ask for 80% threshold warnings, bill photo attachments, and custom tags like 'Tax Deductible'.",
    keywords: /(80%|custom expense tags|attach grocery|nicknames|bill fetch)/i,
  },
  {
    quadrant: "threat",
    title: "Competitor Switching During Bill-Fetch & Reliability Outages",
    description:
      "Users explicitly compare failed bill fetches and slow refunds against competing payment apps.",
    keywords: /(google pay|phonepe|paytm|cred|while .* fetched immediately|bounced)/i,
  },
  {
    quadrant: "threat",
    title: "Trust Erosion from Double-Debits & Unresponsive Fraud Support",
    description:
      "Unresolved settlement holds and unreachable live support for urgent flags risk permanent user churn.",
    keywords: /(fraud|दो बार कट|debited.*didn't get|nri upi|broken)/i,
  },
];

function extractBestQuote(text: string): string {
  // Pick the first substantive sentence or up to 160 chars verbatim from source text
  const sentenceMatch = text.match(/^.{15,180}?[।.!?](?:\s|$)/);
  if (sentenceMatch) return sentenceMatch[0].trim();
  return text.slice(0, Math.min(text.length, 160)).trim();
}

function runHeuristicSwotBatch(params: {
  project: Project;
  allFeedback: FeedbackItem[];
  batchItems: FeedbackItem[];
  batchIndex: number;
  totalBatches: number;
  hasMarketContext: boolean;
}): SwotBatchResult {
  const { project, allFeedback, batchItems, batchIndex, totalBatches, hasMarketContext } =
    params;

  const drafts: GeneratedSwotDraft[] = [];

  for (const rule of HEURISTIC_SWOT_RULES) {
    const matched = batchItems.filter((item) =>
      rule.keywords.test(item.cleanedText)
    );
    if (matched.length === 0) continue;

    const candidateEvidence = matched.slice(0, 6).map((item) => ({
      feedbackCode: item.feedbackCode,
      quote: extractBestQuote(item.cleanedText),
    }));

    const verification = verifyEvidenceBatch(candidateEvidence, allFeedback);
    const isOppOrThreat =
      rule.quadrant === "opportunity" || rule.quadrant === "threat";
    const isHypothesis = isOppOrThreat && !hasMarketContext;
    const mentionCount = verification.verifiedEvidence.length;

    let description = rule.description;
    if (isOppOrThreat && hasMarketContext && project.competitors) {
      description = `${rule.description} (Contextualized against competitors: ${project.competitors}.)`;
    }

    drafts.push({
      quadrant: rule.quadrant,
      title: rule.title,
      description,
      evidence: verification.verifiedEvidence,
      mentionCount,
      confidence: calculateSwotConfidence(mentionCount, isHypothesis),
      isHypothesis,
      originLabel: isHypothesis ? "AI estimate" : "From data",
    });
  }

  // Ensure every quadrant has at least one clear output on batch 0 even on small custom CSVs
  if (batchIndex === 0) {
    const quadrantsPresent = new Set(drafts.map((d) => d.quadrant));
    if (!quadrantsPresent.has("opportunity")) {
      drafts.push({
        quadrant: "opportunity",
        title: hasMarketContext
          ? `Differentiate ${project.product} on Reliability`
          : "Localized Onboarding & Proactive Reliability Alerts (Hypothesis)",
        description: hasMarketContext
          ? `Leverage competitor context (${project.competitors || project.marketNotes}) to close top user friction gaps.`
          : "No competitor or market notes were supplied; validate market demand before committing engineering scope.",
        evidence: [],
        mentionCount: 0,
        confidence: "not_enough_data",
        isHypothesis: !hasMarketContext,
        originLabel: "AI estimate",
      });
    }
    if (!quadrantsPresent.has("threat")) {
      drafts.push({
        quadrant: "threat",
        title: hasMarketContext
          ? "Competitive Feature Parity Pressure"
          : "Retention Drop from Unresolved Friction (Hypothesis)",
        description: hasMarketContext
          ? `Monitor competing alternatives (${project.competitors || project.marketNotes}) on core reliability metrics.`
          : "No competitor or market notes were supplied; treat churn risk assumptions as hypotheses to validate.",
        evidence: [],
        mentionCount: 0,
        confidence: "not_enough_data",
        isHypothesis: !hasMarketContext,
        originLabel: "AI estimate",
      });
    }
  }

  return {
    providerLabel: "heuristic-local (No LLM API key in .env.local)",
    promptVersion: SWOT_PROMPT_VERSION,
    batchIndex,
    totalBatches,
    processedFeedbackIds: batchItems.map((i) => i.id),
    drafts,
    rejectedQuotesCount: 0,
  };
}
