import type { OriginLabel } from "@/lib/types";
import type {
  FrameworkEvaluationResult,
  PrioritisationFrameworkModule,
} from "@/lib/frameworks/types";

export type KanoAnswer = "like" | "expect" | "neutral" | "tolerate" | "dislike";

export type KanoCategoryCode = "M" | "O" | "A" | "I" | "R" | "Q";

export const KANO_CATEGORY_LABELS: Record<KanoCategoryCode, string> = {
  M: "Must-Be",
  O: "One-Dimensional (Performance)",
  A: "Attractive (Delighter)",
  I: "Indifferent",
  R: "Reverse",
  Q: "Questionable",
};

const KANO_PRIORITY_SCORE: Record<KanoCategoryCode, number> = {
  M: 5,
  O: 4,
  A: 3,
  I: 2,
  Q: 1,
  R: 0,
};

/**
 * Standard 5x5 Kano Evaluation Table (Matzler & Hinterhuber / Sauerwein).
 * Rows = Functional answer, Columns = Dysfunctional answer.
 */
export const KANO_EVALUATION_TABLE: Record<
  KanoAnswer,
  Record<KanoAnswer, KanoCategoryCode>
> = {
  like: {
    like: "Q",
    expect: "A",
    neutral: "A",
    tolerate: "A",
    dislike: "O",
  },
  expect: {
    like: "R",
    expect: "I",
    neutral: "I",
    tolerate: "I",
    dislike: "M",
  },
  neutral: {
    like: "R",
    expect: "I",
    neutral: "I",
    tolerate: "I",
    dislike: "M",
  },
  tolerate: {
    like: "R",
    expect: "I",
    neutral: "I",
    tolerate: "I",
    dislike: "M",
  },
  dislike: {
    like: "R",
    expect: "R",
    neutral: "R",
    tolerate: "R",
    dislike: "Q",
  },
};

export interface KanoSurveyPair {
  functional: KanoAnswer;
  dysfunctional: KanoAnswer;
}

export interface KanoEvaluationSummary {
  counts: Record<KanoCategoryCode, number>;
  totalResponses: number;
  winningCategory: KanoCategoryCode;
  betterScore: number | null;
  worseScore: number | null;
}

export function normalizeKanoAnswer(raw: string): KanoAnswer | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === "1" || s.includes("like") && !s.includes("dislike")) return "like";
  if (s === "2" || s.includes("must") || s.includes("expect")) return "expect";
  if (s === "3" || s.includes("neutral")) return "neutral";
  if (s === "4" || s.includes("live") || s.includes("tolerate")) return "tolerate";
  if (s === "5" || s.includes("dislike")) return "dislike";
  return null;
}

export function evaluateKanoPair(
  functional: KanoAnswer,
  dysfunctional: KanoAnswer
): KanoCategoryCode {
  return KANO_EVALUATION_TABLE[functional][dysfunctional];
}

export function evaluateKanoSurveyResponses(
  pairs: KanoSurveyPair[]
): KanoEvaluationSummary | null {
  if (pairs.length === 0) return null;

  const counts: Record<KanoCategoryCode, number> = {
    M: 0,
    O: 0,
    A: 0,
    I: 0,
    R: 0,
    Q: 0,
  };

  for (const pair of pairs) {
    const code = evaluateKanoPair(pair.functional, pair.dysfunctional);
    counts[code] += 1;
  }

  // Standard priority tie-breaker: M > O > A > I > R > Q
  const precedence: KanoCategoryCode[] = ["M", "O", "A", "I", "R", "Q"];
  let winningCategory: KanoCategoryCode = "I";
  let bestCount = -1;
  for (const code of precedence) {
    if (counts[code] > bestCount) {
      bestCount = counts[code];
      winningCategory = code;
    }
  }

  const denom = counts.A + counts.O + counts.M + counts.I;
  const betterScore =
    denom > 0 ? Math.round(((counts.A + counts.O) / denom) * 100) / 100 : null;
  const worseScore =
    denom > 0
      ? Math.round(-((counts.O + counts.M) / denom) * 100) / 100
      : null;

  return {
    counts,
    totalResponses: pairs.length,
    winningCategory,
    betterScore,
    worseScore,
  };
}

export interface KanoInput {
  source: "survey" | "reviews";
  category: KanoCategoryCode | null;
  origin: OriginLabel;
  surveySummary?: KanoEvaluationSummary | null;
}

export const KanoFramework: PrioritisationFrameworkModule<KanoInput> = {
  key: "kano",
  label: "Kano",
  shortFormula: "Functional + Dysfunctional Survey Pairs",
  description:
    "Uses the standard 5×5 Kano evaluation table on uploaded survey pairs. Classifications based only on reviews are strictly marked Provisional.",

  calculate(input: KanoInput): FrameworkEvaluationResult {
    const activeCategory =
      input.source === "survey" && input.surveySummary
        ? input.surveySummary.winningCategory
        : input.category;

    if (!activeCategory) {
      return {
        framework: "kano",
        numericScore: null,
        categoryLabel: "Not enough data",
        missingFields: ["Kano Survey Pairs or Classification"],
        formulaBreakdown: "Upload functional/dysfunctional survey pairs",
        isProvisional: input.source === "reviews",
      };
    }

    const isProvisional = input.source === "reviews";
    const baseLabel = KANO_CATEGORY_LABELS[activeCategory];
    const displayLabel = isProvisional
      ? `${baseLabel} (Provisional)`
      : baseLabel;

    const breakdown =
      input.source === "survey" && input.surveySummary
        ? `${baseLabel} from ${input.surveySummary.totalResponses} survey pairs (Better: ${input.surveySummary.betterScore ?? "—"}, Worse: ${input.surveySummary.worseScore ?? "—"})`
        : `${baseLabel} — Provisional (inferred from reviews only; upload Kano survey to confirm)`;

    return {
      framework: "kano",
      numericScore: KANO_PRIORITY_SCORE[activeCategory],
      categoryLabel: displayLabel,
      missingFields: [],
      formulaBreakdown: breakdown,
      isProvisional,
    };
  },
};
