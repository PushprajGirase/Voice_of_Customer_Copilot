import type { EvalFailureItem, ThemeSentiment } from "@/lib/types";
import type { EvalTaggedItemInput } from "@/lib/sample-data/eval-sample";

export interface EvalPredictionItem {
  predictedTheme: string;
  predictedSentiment: ThemeSentiment | null;
  quote: string;
  quoteValid: boolean;
}

export interface ComputedEvalMetrics {
  totalItems: number;
  themePrecision: number;
  themeRecall: number;
  sentimentAccuracy: number;
  quoteValidityRate: number;
  failures: EvalFailureItem[];
}

export function normalizeThemeLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function themesMatch(expected: string, predicted: string): boolean {
  const normExp = normalizeThemeLabel(expected);
  const normPred = normalizeThemeLabel(predicted);
  if (!normExp || !normPred) return false;
  if (normExp === normPred) return true;
  if (normExp.includes(normPred) || normPred.includes(normExp)) return true;

  const expTokens = new Set(normExp.split(" ").filter((t) => t.length > 2));
  const predTokens = new Set(normPred.split(" ").filter((t) => t.length > 2));
  if (expTokens.size === 0 || predTokens.size === 0) return false;

  let overlap = 0;
  for (const t of expTokens) {
    if (predTokens.has(t)) overlap += 1;
  }
  const jaccard = overlap / (expTokens.size + predTokens.size - overlap);
  return jaccard >= 0.45 || overlap >= 2;
}

/**
 * Computes macro Theme Precision & Recall, Sentiment Accuracy, Quote Validity Rate,
 * and the detailed list of failures strictly in code.
 */
export function computeEvalMetrics(
  items: EvalTaggedItemInput[],
  predictionsByCode: Map<string, EvalPredictionItem>
): ComputedEvalMetrics {
  const themeStats = new Map<
    string,
    { tp: number; fp: number; fn: number }
  >();
  const ensureTheme = (name: string) => {
    const key = normalizeThemeLabel(name);
    if (!themeStats.has(key)) themeStats.set(key, { tp: 0, fp: 0, fn: 0 });
    return themeStats.get(key)!;
  };

  let sentimentCorrect = 0;
  let quoteValidCount = 0;
  const failures: EvalFailureItem[] = [];

  for (const item of items) {
    const pred = predictionsByCode.get(item.itemCode);
    const predTheme = pred?.predictedTheme ?? "Unclassified";
    const predSentiment = pred?.predictedSentiment ?? null;
    const predQuote = pred?.quote ?? "";
    const quoteValid = Boolean(pred?.quoteValid);

    if (quoteValid) quoteValidCount += 1;

    const sentimentMatched = predSentiment === item.expectedSentiment;
    if (sentimentMatched) sentimentCorrect += 1;

    const themeMatched = themesMatch(item.expectedTheme, predTheme);
    const expBucket = ensureTheme(item.expectedTheme);
    if (themeMatched) {
      expBucket.tp += 1;
    } else {
      expBucket.fn += 1;
      const predBucket = ensureTheme(predTheme);
      predBucket.fp += 1;
    }

    const failureReasons: string[] = [];
    if (!themeMatched) {
      failureReasons.push(
        `Theme mismatch (expected "${item.expectedTheme}", got "${predTheme}")`
      );
    }
    if (!sentimentMatched) {
      failureReasons.push(
        `Sentiment mismatch (expected "${item.expectedSentiment}", got "${predSentiment ?? "none"}")`
      );
    }
    if (!quoteValid) {
      failureReasons.push("Quote failed source verification");
    }

    if (failureReasons.length > 0) {
      failures.push({
        itemCode: item.itemCode,
        textSnippet: item.text.slice(0, 140),
        expectedTheme: item.expectedTheme,
        predictedTheme: predTheme,
        expectedSentiment: item.expectedSentiment,
        predictedSentiment: predSentiment,
        predictedQuote: predQuote || null,
        quoteValid,
        failureReasons,
      });
    }
  }

  const expectedThemeKeys = Array.from(
    new Set(items.map((i) => normalizeThemeLabel(i.expectedTheme)))
  );
  let sumPrecision = 0;
  let sumRecall = 0;
  for (const key of expectedThemeKeys) {
    const st = themeStats.get(key) ?? { tp: 0, fp: 0, fn: 0 };
    const p = st.tp + st.fp > 0 ? st.tp / (st.tp + st.fp) : 0;
    const r = st.tp + st.fn > 0 ? st.tp / (st.tp + st.fn) : 0;
    sumPrecision += p;
    sumRecall += r;
  }

  const themePrecision =
    expectedThemeKeys.length > 0
      ? Math.round((sumPrecision / expectedThemeKeys.length) * 1000) / 10
      : 0;
  const themeRecall =
    expectedThemeKeys.length > 0
      ? Math.round((sumRecall / expectedThemeKeys.length) * 1000) / 10
      : 0;
  const sentimentAccuracy =
    Math.round((sentimentCorrect / items.length) * 1000) / 10;
  const quoteValidityRate =
    Math.round((quoteValidCount / items.length) * 1000) / 10;

  return {
    totalItems: items.length,
    themePrecision,
    themeRecall,
    sentimentAccuracy,
    quoteValidityRate,
    failures,
  };
}
