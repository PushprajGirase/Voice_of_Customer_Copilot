import type { OriginLabel } from "@/lib/types";
import type {
  FrameworkEvaluationResult,
  PrioritisationFrameworkModule,
} from "@/lib/frameworks/types";

export type MoscowBucket = "must" | "should" | "could" | "wont";

export interface MoscowInput {
  suggestedBucket: MoscowBucket | null;
  aiReason: string | null;
  decidedBucket: MoscowBucket | null;
  decisionOrigin: OriginLabel;
}

const MOSCOW_LABELS: Record<MoscowBucket, string> = {
  must: "Must Have",
  should: "Should Have",
  could: "Could Have",
  wont: "Won't Have",
};

const MOSCOW_NUMERIC_WEIGHT: Record<MoscowBucket, number> = {
  must: 4,
  should: 3,
  could: 2,
  wont: 1,
};

export const MoscowFramework: PrioritisationFrameworkModule<MoscowInput> = {
  key: "moscow",
  label: "MoSCoW",
  shortFormula: "Must / Should / Could / Won't",
  description:
    "AI suggests a bucket with a reason; the human PM decides via the drag-and-drop board.",

  calculate(input: MoscowInput): FrameworkEvaluationResult {
    const activeBucket = input.decidedBucket ?? input.suggestedBucket;
    if (!activeBucket) {
      return {
        framework: "moscow",
        numericScore: null,
        categoryLabel: "Not enough data",
        missingFields: ["MoSCoW Bucket"],
        formulaBreakdown: "Pending AI suggestion or user decision",
      };
    }

    const decidedLabel = input.decidedBucket
      ? "User decided"
      : "AI suggested (awaiting user decision)";

    return {
      framework: "moscow",
      numericScore: MOSCOW_NUMERIC_WEIGHT[activeBucket],
      categoryLabel: MOSCOW_LABELS[activeBucket],
      missingFields: [],
      formulaBreakdown: `${MOSCOW_LABELS[activeBucket]} (${decidedLabel})`,
    };
  },
};
