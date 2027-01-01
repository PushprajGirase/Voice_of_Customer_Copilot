import type { OriginLabel } from "@/lib/types";
import type {
  FrameworkEvaluationResult,
  PrioritisationFrameworkModule,
} from "@/lib/frameworks/types";

export interface IceInput {
  impact: number | null;
  impactOrigin: OriginLabel;
  confidence: number | null;
  confidenceOrigin: OriginLabel;
  ease: number | null;
  easeOrigin: OriginLabel;
}

function isValidScale1To10(v: number | null): v is number {
  return v !== null && Number.isFinite(v) && v >= 1 && v <= 10;
}

/**
 * ICE Framework: Impact x Confidence x Ease (each 1 to 10).
 * Score range: 1 to 1000, calculated strictly in code.
 */
export const IceFramework: PrioritisationFrameworkModule<IceInput> = {
  key: "ice",
  label: "ICE",
  shortFormula: "Impact × Confidence × Ease (1–10 each)",
  description:
    "Fast scoring across Impact, Confidence, and Ease on a 1–10 scale.",

  calculate(input: IceInput): FrameworkEvaluationResult {
    const missingFields: string[] = [];
    if (!isValidScale1To10(input.impact)) missingFields.push("Impact (1–10)");
    if (!isValidScale1To10(input.confidence)) {
      missingFields.push("Confidence (1–10)");
    }
    if (!isValidScale1To10(input.ease)) missingFields.push("Ease (1–10)");

    if (missingFields.length > 0) {
      return {
        framework: "ice",
        numericScore: null,
        categoryLabel: "Not enough data",
        missingFields,
        formulaBreakdown: `Missing: ${missingFields.join(", ")}`,
      };
    }

    const impact = input.impact as number;
    const confidence = input.confidence as number;
    const ease = input.ease as number;
    const numericScore = Math.round(impact * confidence * ease * 100) / 100;

    return {
      framework: "ice",
      numericScore,
      categoryLabel:
        numericScore >= 500
          ? "High ICE"
          : numericScore >= 200
            ? "Medium ICE"
            : "Low ICE",
      missingFields: [],
      formulaBreakdown: `${impact} × ${confidence} × ${ease} = ${numericScore}`,
    };
  },
};
