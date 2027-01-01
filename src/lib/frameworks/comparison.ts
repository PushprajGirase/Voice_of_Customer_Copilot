import type { FrameworkScoreRecord, Opportunity } from "@/lib/types";

export type PriorityTier = "High" | "Medium" | "Low" | "Unscored";

export interface OpportunityComparisonRow {
  opportunityId: string;
  title: string;
  riceScore: number | null;
  riceRank: number | null;
  riceTier: PriorityTier;
  iceScore: number | null;
  iceRank: number | null;
  iceTier: PriorityTier;
  moscowBucket: string | null;
  moscowTier: PriorityTier;
  valueEffortQuadrant: string | null;
  valueEffortRatio: number | null;
  valueEffortTier: PriorityTier;
  kanoCategory: string | null;
  kanoProvisional: boolean;
  kanoTier: PriorityTier;
  hasDisagreement: boolean;
  disagreementReasons: string[];
}

function assignRanks(
  entries: Array<{ id: string; score: number | null }>
): Map<string, number | null> {
  const scored = entries
    .filter((e): e is { id: string; score: number } => e.score !== null)
    .sort((a, b) => b.score - a.score);

  const map = new Map<string, number | null>();
  for (const e of entries) map.set(e.id, null);

  let currentRank = 1;
  for (let i = 0; i < scored.length; i++) {
    if (i > 0 && scored[i].score < scored[i - 1].score) {
      currentRank = i + 1;
    }
    map.set(scored[i].id, currentRank);
  }
  return map;
}

function tierFromRank(rank: number | null, totalScored: number): PriorityTier {
  if (rank === null || totalScored === 0) return "Unscored";
  if (totalScored <= 2) return rank === 1 ? "High" : "Medium";
  const ratio = rank / totalScored;
  if (ratio <= 0.34) return "High";
  if (ratio <= 0.67) return "Medium";
  return "Low";
}

function tierFromMoscow(label: string | null): PriorityTier {
  if (!label) return "Unscored";
  const lower = label.toLowerCase();
  if (lower.includes("must")) return "High";
  if (lower.includes("should")) return "Medium";
  if (lower.includes("could") || lower.includes("won")) return "Low";
  return "Unscored";
}

function tierFromValueEffort(quadrant: string | null): PriorityTier {
  if (!quadrant || quadrant === "Not enough data") return "Unscored";
  if (quadrant === "Quick Wins") return "High";
  if (quadrant === "Major Projects" || quadrant === "Fill-Ins") return "Medium";
  return "Low";
}

function tierFromKano(label: string | null): PriorityTier {
  if (!label || label === "Not enough data") return "Unscored";
  if (label.startsWith("Must-Be") || label.startsWith("One-Dimensional")) {
    return "High";
  }
  if (label.startsWith("Attractive")) return "Medium";
  return "Low";
}

/**
 * Compares rankings & priority tiers across RICE, ICE, MoSCoW, Value vs Effort, and Kano,
 * highlighting strictly in code where frameworks disagree.
 */
export function buildFrameworkComparison(
  opportunities: Opportunity[],
  scores: FrameworkScoreRecord[]
): OpportunityComparisonRow[] {
  const activeOpps = opportunities.filter((o) => o.status !== "rejected");
  const getScore = (oppId: string, fw: FrameworkScoreRecord["framework"]) =>
    scores.find((s) => s.opportunityId === oppId && s.framework === fw);

  const riceRanks = assignRanks(
    activeOpps.map((o) => ({
      id: o.id,
      score: getScore(o.id, "rice")?.calculatedScore ?? null,
    }))
  );
  const iceRanks = assignRanks(
    activeOpps.map((o) => ({
      id: o.id,
      score: getScore(o.id, "ice")?.calculatedScore ?? null,
    }))
  );

  const riceScoredCount = Array.from(riceRanks.values()).filter(
    (v) => v !== null
  ).length;
  const iceScoredCount = Array.from(iceRanks.values()).filter(
    (v) => v !== null
  ).length;

  return activeOpps.map((opp) => {
    const rice = getScore(opp.id, "rice");
    const ice = getScore(opp.id, "ice");
    const moscow = getScore(opp.id, "moscow");
    const ve = getScore(opp.id, "value_vs_effort");
    const kano = getScore(opp.id, "kano");

    const riceRank = riceRanks.get(opp.id) ?? null;
    const iceRank = iceRanks.get(opp.id) ?? null;

    const riceTier = tierFromRank(riceRank, riceScoredCount);
    const iceTier = tierFromRank(iceRank, iceScoredCount);
    const moscowTier = tierFromMoscow(moscow?.categoryLabel ?? null);
    const valueEffortTier = tierFromValueEffort(ve?.categoryLabel ?? null);
    const kanoTier = tierFromKano(kano?.categoryLabel ?? null);

    const disagreementReasons: string[] = [];

    if (riceRank !== null && iceRank !== null && Math.abs(riceRank - iceRank) >= 2) {
      disagreementReasons.push(
        `Rank shift: RICE #${riceRank} vs ICE #${iceRank}`
      );
    }

    const activeTiers = [
      { name: "RICE", tier: riceTier },
      { name: "ICE", tier: iceTier },
      { name: "MoSCoW", tier: moscowTier },
      { name: "Value/Effort", tier: valueEffortTier },
      { name: "Kano", tier: kanoTier },
    ].filter((t) => t.tier !== "Unscored");

    const highFws = activeTiers
      .filter((t) => t.tier === "High")
      .map((t) => t.name);
    const lowFws = activeTiers
      .filter((t) => t.tier === "Low")
      .map((t) => t.name);

    if (highFws.length > 0 && lowFws.length > 0) {
      disagreementReasons.push(
        `Tier conflict: High in ${highFws.join(", ")} vs Low in ${lowFws.join(", ")}`
      );
    }

    if (
      riceTier === "High" &&
      ve?.categoryLabel === "Major Projects"
    ) {
      disagreementReasons.push(
        "High RICE reach/impact, but Value/Effort flags high effort (Major Project)"
      );
    }

    return {
      opportunityId: opp.id,
      title: opp.title,
      riceScore: rice?.calculatedScore ?? null,
      riceRank,
      riceTier,
      iceScore: ice?.calculatedScore ?? null,
      iceRank,
      iceTier,
      moscowBucket: moscow?.categoryLabel ?? null,
      moscowTier,
      valueEffortQuadrant: ve?.categoryLabel ?? null,
      valueEffortRatio: ve?.calculatedScore ?? null,
      valueEffortTier,
      kanoCategory: kano?.categoryLabel ?? null,
      kanoProvisional: kano?.isProvisional ?? false,
      kanoTier,
      hasDisagreement: disagreementReasons.length > 0,
      disagreementReasons,
    };
  });
}
