import { z } from "zod";
import {
  generateValidatedJSON,
  getActiveLLMProvider,
} from "@/lib/llm/provider";
import { isValidRiceImpact, type RiceImpactValue } from "@/lib/frameworks/rice";
import type {
  Opportunity,
  Project,
  RiceInputsPayload,
  RoadmapBucket,
  Theme,
} from "@/lib/types";

const OpportunityDraftSchema = z.object({
  themeId: z.string().optional(),
  title: z.string().min(3).max(160),
  problemStatement: z.string().min(10).max(800),
  candidateSolution: z.string().min(10).max(800),
  suggestedReachPerQuarter: z.number().min(10).max(10000000),
  suggestedImpact: z.number(),
  suggestedConfidencePct: z.number().min(5).max(100),
  rationale: z.string().min(5).max(400),
});

const OpportunitiesResponseSchema = z.object({
  opportunities: z.array(OpportunityDraftSchema).min(1),
});

export interface GeneratedOpportunityWithRice {
  themeId: string | null;
  title: string;
  problemStatement: string;
  candidateSolution: string;
  targetSegment: string | null;
  evidence: Theme["verifiedQuotes"];
  mentionCount: number;
  riceInputs: RiceInputsPayload;
  rationale: string;
}

function snapToValidImpact(val: number): RiceImpactValue {
  const valid: RiceImpactValue[] = [0.25, 0.5, 1, 2, 3];
  let best = valid[0];
  let bestDiff = Math.abs(val - best);
  for (const candidate of valid) {
    const diff = Math.abs(val - candidate);
    if (diff < bestDiff) {
      best = candidate;
      bestDiff = diff;
    }
  }
  return best;
}

export async function generateOpportunitiesFromThemes(params: {
  project: Project;
  approvedThemes: Theme[];
}): Promise<GeneratedOpportunityWithRice[]> {
  const { project, approvedThemes } = params;
  if (approvedThemes.length === 0) {
    throw new Error(
      "Approve at least one theme on the Themes page before generating Opportunities."
    );
  }

  const llmProvider = getActiveLLMProvider();
  if (!llmProvider) {
    return approvedThemes.map((theme) =>
      buildHeuristicOpportunity(project, theme)
    );
  }

  const systemPrompt = [
    "You are a senior Product Manager converting approved customer feedback themes into Opportunities.",
    "STRICT RULES:",
    "1. For each approved theme, produce one clear Problem Statement and one actionable Candidate Solution.",
    "2. Suggest initial RICE inputs: suggestedReachPerQuarter (estimated quarterly users affected, NOT feedback mention count), suggestedImpact (MUST be one of 0.25, 0.5, 1, 2, 3), and suggestedConfidencePct (0-100).",
    "3. Do NOT invent Effort — Effort in person-months is always entered by the human user.",
    "4. Return JSON: { opportunities: [{ themeId, title, problemStatement, candidateSolution, suggestedReachPerQuarter, suggestedImpact, suggestedConfidencePct, rationale }] }.",
  ].join("\n");

  const userPrompt = [
    `Company: ${project.company}`,
    `Product: ${project.product}`,
    `Business Goal: ${project.businessGoal}`,
    `Target Users: ${project.targetUsers}`,
    "",
    "Approved Themes:",
    JSON.stringify(
      approvedThemes.map((t) => ({
        themeId: t.id,
        name: t.name,
        description: t.description,
        severity: t.severity,
        sentiment: t.sentiment,
        mentionCount: t.mentionCount,
        affectedSegments: t.affectedSegments,
        sampleQuotes: t.verifiedQuotes.slice(0, 3).map((q) => ({
          feedbackCode: q.feedbackCode,
          quote: q.quote,
        })),
      }))
    ),
  ].join("\n");

  const parsed = await generateValidatedJSON(
    llmProvider,
    { systemPrompt, userPrompt, temperature: 0.2 },
    OpportunitiesResponseSchema
  );

  const themeById = new Map(approvedThemes.map((t) => [t.id, t]));
  return parsed.opportunities.map((opp, idx) => {
    const matchedTheme =
      (opp.themeId ? themeById.get(opp.themeId) : undefined) ??
      approvedThemes[idx % approvedThemes.length];

    const impact = isValidRiceImpact(opp.suggestedImpact)
      ? opp.suggestedImpact
      : snapToValidImpact(opp.suggestedImpact);

    return {
      themeId: matchedTheme?.id ?? null,
      title: opp.title.trim(),
      problemStatement: opp.problemStatement.trim(),
      candidateSolution: opp.candidateSolution.trim(),
      targetSegment: matchedTheme?.affectedSegments[0] ?? null,
      evidence: matchedTheme?.verifiedQuotes ?? [],
      mentionCount: matchedTheme?.mentionCount ?? 0,
      riceInputs: {
        reach: Math.round(opp.suggestedReachPerQuarter),
        reachOrigin: "AI estimate",
        impact,
        impactOrigin: "AI estimate",
        confidence: Math.round(opp.suggestedConfidencePct),
        confidenceOrigin: "AI estimate",
        effort: null,
        effortOrigin: "Entered by user",
      },
      rationale: opp.rationale.trim(),
    };
  });
}

function buildHeuristicOpportunity(
  project: Project,
  theme: Theme
): GeneratedOpportunityWithRice {
  const segment =
    theme.affectedSegments.length > 0
      ? theme.affectedSegments.join(", ")
      : project.targetUsers;

  const impactBySeverity: Record<Theme["severity"], RiceImpactValue> = {
    critical: 3,
    high: 2,
    medium: 1,
    low: 0.5,
  };

  // Distinct from mention count: estimate quarterly affected users by severity & share
  const estimatedQuarterlyReach =
    theme.severity === "critical"
      ? 2500
      : theme.severity === "high"
        ? 1500
        : theme.severity === "medium"
          ? 800
          : 400;

  const confidencePct =
    theme.mentionCount >= 5
      ? 85
      : theme.mentionCount >= 3
        ? 70
        : 55;

  const solutionMap: Array<{ match: RegExp; title: string; solution: string }> = [
    {
      match: /(payment|pending|refund|settlement)/i,
      title: "Real-Time UPI Status Recovery & Auto-Refund Tracker",
      solution:
        "Add live NPCI transaction status polling, double-pay protection guardrails, and an in-app 3-step refund countdown tracker.",
    },
    {
      match: /(speed|freeze|battery|os|crash)/i,
      title: "Low-Network Fast Mode & Camera/Biometric Stability Fix",
      solution:
        "Optimize cold start on 2G/3G networks, release scanner camera lock promptly to stop battery drain, and patch iOS Face ID fallback.",
    },
    {
      match: /(kyc|sim|otp|onboarding)/i,
      title: "Resilient KYC Retry & Multi-Channel OTP Flow",
      solution:
        "Add guided Aadhaar lighting checks, dual-SIM binding diagnostics, and email/WhatsApp backup verification for number updates.",
    },
    {
      match: /(support|ticket|bot)/i,
      title: "Priority Fraud/Refund Human Escalation Lane",
      solution:
        "Route stuck-payment and fraud flags directly past the FAQ bot to a live specialist with ticket SLA tracking.",
    },
    {
      match: /(ad|clutter|cashback|banner)/i,
      title: "Clean Payment-First Home Screen & Relevant Rewards",
      solution:
        "De-clutter cross-sell loan banners from the primary scan/pay view and replace low-value coupons with transparent wallet rewards.",
    },
    {
      match: /(merchant|gst|voice|soundbox)/i,
      title: "Merchant GST Ledger Export & Multi-Cashier Mode",
      solution:
        "Ship one-click monthly GST CSV/PDF settlement exports, read-only cashier sub-logins, and improved soundbox heartbeat alerts.",
    },
    {
      match: /(qr|upi lite|widget)/i,
      title: "Expand One-Tap UPI Lite & Lock-Screen Quick Pay",
      solution:
        "Promote UPI Lite auto-top-up for recurring micro-payments and bring quick-scan widgets to Android alongside iOS.",
    },
    {
      match: /(expense|split|budget|ledger)/i,
      title: "Proactive 80% Budget Alerts & Custom Expense Tags",
      solution:
        "Trigger pre-limit budget warnings at 80%, support custom tags and bill photo attachments on splits, and enable nickname search.",
    },
  ];

  const matchedSolution = solutionMap.find((s) => s.match.test(theme.name));

  return {
    themeId: theme.id,
    title: matchedSolution?.title ?? `Resolve: ${theme.name}`,
    problemStatement: `${segment} experience friction around "${theme.name}" (${theme.description}), cited in ${theme.mentionCount} verified feedback item(s) (${theme.percentage}% of feedback).`,
    candidateSolution:
      matchedSolution?.solution ??
      `Design and ship a targeted product improvement addressing "${theme.name}" backed by customer quotes.`,
    targetSegment: theme.affectedSegments[0] ?? null,
    evidence: theme.verifiedQuotes,
    mentionCount: theme.mentionCount,
    riceInputs: {
      reach: estimatedQuarterlyReach,
      reachOrigin: "AI estimate",
      impact: impactBySeverity[theme.severity],
      impactOrigin: "AI estimate",
      confidence: confidencePct,
      confidenceOrigin: "AI estimate",
      effort: null,
      effortOrigin: "Entered by user",
    },
    rationale: `Reach (${estimatedQuarterlyReach}/qtr) reflects estimated quarterly users affected in ${project.product}, NOT the ${theme.mentionCount} feedback mentions. Enter Effort (person-months) to compute final RICE score.`,
  };
}

export function suggestRoadmapAllocation(
  scoredOpportunities: Array<{
    opportunity: Opportunity;
    riceScore: number | null;
  }>
): Array<{
  opportunityId: string;
  bucket: RoadmapBucket;
  title: string;
  reason: string;
  successMetric: string;
  riceScore: number | null;
  evidenceCodes: string[];
}> {
  const sorted = [...scoredOpportunities].sort((a, b) => {
    const scoreA = a.riceScore ?? -1;
    const scoreB = b.riceScore ?? -1;
    return scoreB - scoreA;
  });

  return sorted.map((entry, idx) => {
    const { opportunity, riceScore } = entry;
    const bucket: RoadmapBucket =
      idx < 2 ? "now" : idx < 5 ? "next" : "later";
    const codes = opportunity.evidence.map((e) => e.feedbackCode);

    const reason =
      riceScore !== null
        ? `Ranked #${idx + 1} with RICE score ${riceScore}, grounded in ${opportunity.mentionCount} verified feedback citations (${codes.slice(0, 4).join(", ") || "manual"}).`
        : `Pending Effort input for RICE scoring; backed by ${opportunity.mentionCount} verified feedback citations (${codes.slice(0, 4).join(", ") || "manual"}).`;

    const successMetric =
      opportunity.targetSegment
        ? `Reduce negative feedback for "${opportunity.title}" among ${opportunity.targetSegment} by 40% within 60 days of release.`
        : `Improve customer satisfaction and reduce support mentions related to "${opportunity.title}" by 35% next quarter.`;

    return {
      opportunityId: opportunity.id,
      bucket,
      title: opportunity.title,
      reason,
      successMetric,
      riceScore,
      evidenceCodes: codes,
    };
  });
}
