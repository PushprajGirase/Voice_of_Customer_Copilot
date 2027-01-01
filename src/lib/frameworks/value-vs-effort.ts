import type { OriginLabel } from "@/lib/types";
import type {
  FrameworkEvaluationResult,
  PrioritisationFrameworkModule,
} from "@/lib/frameworks/types";

export interface ValueVsEffortInput {
  value: number | null;
  valueOrigin: OriginLabel;
  effort: number | null;
  effortOrigin: OriginLabel;
}

export type ValueEffortQuadrant =
  | "Quick Wins"
  | "Major Projects"
  | "Fill-Ins"
  | "Thankless Tasks";

export function classifyValueEffortQuadrant(
  value: number,
  effort: number
): ValueEffortQuadrant {
  if (value >= 5.5 && effort <= 5.5) return "Quick Wins";
  if (value >= 5.5 && effort > 5.5) return "Major Projects";
  if (value < 5.5 && effort <= 5.5) return "Fill-Ins";
  return "Thankless Tasks";
}

/**
 * Value vs Effort 2x2 Matrix (both axes 1–10).
 */
export const ValueVsEffortFramework: PrioritisationFrameworkModule<ValueVsEffortInput> =
  {
    key: "value_vs_effort",
    label: "Value vs Effort",
    shortFormula: "Value (1–10) vs Effort (1–10) → 2×2 Matrix",
    description:
      "Plots Value against Effort to separate Quick Wins from Major Projects and Thankless Tasks.",

    calculate(input: ValueVsEffortInput): FrameworkEvaluationResult {
      const missingFields: string[] = [];
      if (
        input.value === null ||
        !Number.isFinite(input.value) ||
        input.value < 1 ||
        input.value > 10
      ) {
        missingFields.push("Value (1–10)");
      }
      if (
        input.effort === null ||
        !Number.isFinite(input.effort) ||
        input.effort < 1 ||
        input.effort > 10
      ) {
        missingFields.push("Effort (1–10)");
      }

      if (missingFields.length > 0) {
        return {
          framework: "value_vs_effort",
          numericScore: null,
          categoryLabel: "Not enough data",
          missingFields,
          formulaBreakdown: `Missing: ${missingFields.join(", ")}`,
        };
      }

      const value = input.value as number;
      const effort = input.effort as number;
      const quadrant = classifyValueEffortQuadrant(value, effort);
      const ratio = Math.round((value / effort) * 100) / 100;

      return {
        framework: "value_vs_effort",
        numericScore: ratio,
        categoryLabel: quadrant,
        missingFields: [],
        formulaBreakdown: `Value ${value} / Effort ${effort} = ${ratio} (${quadrant})`,
      };
    },
  };
