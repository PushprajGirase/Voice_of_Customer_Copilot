import assert from "node:assert/strict";
import { RiceFramework, isValidRiceImpact } from "./rice.ts";

// 1. Valid RICE formula calculation
{
  const result = RiceFramework.calculate({
    reach: 2000,
    reachOrigin: "AI estimate",
    impact: 2,
    impactOrigin: "AI estimate",
    confidence: 80,
    confidenceOrigin: "AI estimate",
    effort: 2,
    effortOrigin: "Entered by user",
  });
  // (2000 * 2 * 0.80) / 2 = 1600
  assert.equal(result.numericScore, 1600);
  assert.equal(result.missingFields.length, 0);
}

// 2. Missing Effort (must be entered by user) -> Not enough data
{
  const result = RiceFramework.calculate({
    reach: 1500,
    reachOrigin: "AI estimate",
    impact: 3,
    impactOrigin: "AI estimate",
    confidence: 75,
    confidenceOrigin: "AI estimate",
    effort: null,
    effortOrigin: "Entered by user",
  });
  assert.equal(result.numericScore, null);
  assert.equal(result.categoryLabel, "Not enough data");
  assert.ok(result.missingFields.includes("Effort (person-months > 0)"));
}

// 3. Impact scale validation
{
  assert.equal(isValidRiceImpact(0.25), true);
  assert.equal(isValidRiceImpact(0.5), true);
  assert.equal(isValidRiceImpact(1), true);
  assert.equal(isValidRiceImpact(2), true);
  assert.equal(isValidRiceImpact(3), true);
  assert.equal(isValidRiceImpact(4), false);
}

console.log("All Phase 3 RICE framework tests passed!");
