import type { OriginLabel } from "@/lib/types";
import type {
  FrameworkEvaluationResult,
  PrioritisationFrameworkModule,
} from "@/lib/frameworks/types";

export const VALID_RICE_IMPACTS = [0.25, 0.5, 1, 2, 3] as const;
export type RiceImpactValue = (typeof VALID_RICE_IMPACTS)[number];

export interface RiceInput {
  /** Estimated active users affected per quarter (Mention count is NOT Reach). */
  reach: number | null;
  reachOrigin: OriginLabel;
  /** Standard RICE Impact scale: 0.25, 0.5, 1, 2, or 3 */
  impact: RiceImpactValue | null;
  impactOrigin: OriginLabel;
  /** Confidence percentage: 0 to 100 */
  confidence: number | null;
  confidenceOrigin: OriginLabel;
  /** Person-months of effort — MUST be entered by user, never AI-invented */
  effort: number | null;
  effortOrigin: OriginLabel;
}

export function isValidRiceImpact(value: number): value is RiceImpactValue {
  return (VALID_RICE_IMPACTS as readonly number[]).includes(value);
}

/**
 * RICE Framework: (Reach x Impact x Confidence%) / Effort
 * All calculations run strictly in deterministic code.
 */
export const RiceFramework: PrioritisationFrameworkModule<RiceInput> = {
  key: "rice",
  label: "RICE",
  shortFormula: "(Reach × Impact × Confidence%) / Effort",
  description:
    "Reach is quarterly users (never mention count), Impact is 0.25–3, Confidence is %, and Effort is person-months entered by the user.",

  calculate(input: RiceInput): FrameworkEvaluationResult {
    const missingFields: string[] = [];

    if (input.reach === null || !Number.isFinite(input.reach) || input.reach < 0) {
      missingFields.push("Reach (users/quarter)");
    }
    if (input.impact === null || !isValidRiceImpact(input.impact)) {
      missingFields.push("Impact (0.25–3)");
    }
    if (
      input.confidence === null ||
      !Number.isFinite(input.confidence) ||
      input.confidence < 0 ||
      input.confidence > 100
    ) {
      missingFields.push("Confidence (%)");
    }
    if (
      input.effort === null ||
      !Number.isFinite(input.effort) ||
      input.effort <= 0
    ) {
      missingFields.push("Effort (person-months > 0)");
    }

    if (missingFields.length > 0) {
      return {
        framework: "rice",
        numericScore: null,
        categoryLabel: "Not enough data",
        missingFields,
        formulaBreakdown: `Missing: ${missingFields.join(", ")}`,
      };
    }

    const reach = input.reach as number;
    const impact = input.impact as number;
    const confidencePct = input.confidence as number;
    const effort = input.effort as number;

    const rawScore = (reach * impact * (confidencePct / 100)) / effort;
    const numericScore = Math.round(rawScore * 100) / 100;

    return {
      framework: "rice",
      numericScore,
      categoryLabel:
        numericScore >= 500
          ? "High Priority"
          : numericScore >= 150
            ? "Medium Priority"
            : "Lower Priority",
      missingFields: [],
      formulaBreakdown: `(${reach} × ${impact} × ${confidencePct}%) / ${effort} = ${numericScore}`,
    };
  },
};
