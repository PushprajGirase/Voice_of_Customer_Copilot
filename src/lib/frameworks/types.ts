import type { OriginLabel } from "@/lib/types";

export type FrameworkKey =
  | "rice"
  | "ice"
  | "moscow"
  | "kano"
  | "value_vs_effort";

export interface FrameworkFieldWithOrigin<T> {
  value: T;
  origin: OriginLabel;
}

export interface FrameworkEvaluationResult {
  framework: FrameworkKey;
  numericScore: number | null;
  categoryLabel: string | null;
  missingFields: string[];
  formulaBreakdown: string;
  isProvisional?: boolean;
}

/**
 * Shared interface implemented by every prioritisation framework module
 * (RICE in Phase 3; ICE, MoSCoW, Kano, Value vs Effort in Phase 4).
 */
export interface PrioritisationFrameworkModule<TInput> {
  readonly key: FrameworkKey;
  readonly label: string;
  readonly shortFormula: string;
  readonly description: string;
  calculate(input: TInput): FrameworkEvaluationResult;
}
