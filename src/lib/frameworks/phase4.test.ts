import assert from "node:assert/strict";
import { IceFramework } from "./ice.ts";
import { MoscowFramework } from "./moscow.ts";
import { ValueVsEffortFramework } from "./value-vs-effort.ts";
import {
  evaluateKanoPair,
  evaluateKanoSurveyResponses,
  KanoFramework,
  normalizeKanoAnswer,
} from "./kano.ts";
import { buildFrameworkComparison } from "./comparison.ts";
import type { FrameworkScoreRecord, Opportunity } from "../types.ts";

// 1. ICE calculation
{
  const res = IceFramework.calculate({
    impact: 8,
    impactOrigin: "AI estimate",
    confidence: 7,
    confidenceOrigin: "AI estimate",
    ease: 9,
    easeOrigin: "Entered by user",
  });
  assert.equal(res.numericScore, 504);
  assert.equal(res.categoryLabel, "High ICE");

  const missing = IceFramework.calculate({
    impact: 8,
    impactOrigin: "AI estimate",
    confidence: null,
    confidenceOrigin: "AI estimate",
    ease: 9,
    easeOrigin: "Entered by user",
  });
  assert.equal(missing.numericScore, null);
  assert.equal(missing.categoryLabel, "Not enough data");
}

// 2. Value vs Effort 2x2 matrix
{
  const qw = ValueVsEffortFramework.calculate({
    value: 9,
    valueOrigin: "AI estimate",
    effort: 3,
    effortOrigin: "Entered by user",
  });
  assert.equal(qw.categoryLabel, "Quick Wins");
  assert.equal(qw.numericScore, 3);

  const mp = ValueVsEffortFramework.calculate({
    value: 8,
    valueOrigin: "AI estimate",
    effort: 8,
    effortOrigin: "Entered by user",
  });
  assert.equal(mp.categoryLabel, "Major Projects");

  const tt = ValueVsEffortFramework.calculate({
    value: 3,
    valueOrigin: "AI estimate",
    effort: 8,
    effortOrigin: "Entered by user",
  });
  assert.equal(tt.categoryLabel, "Thankless Tasks");
}

// 3. Kano standard evaluation table & provisional label
{
  assert.equal(evaluateKanoPair("like", "dislike"), "O");
  assert.equal(evaluateKanoPair("expect", "dislike"), "M");
  assert.equal(evaluateKanoPair("like", "neutral"), "A");
  assert.equal(evaluateKanoPair("neutral", "tolerate"), "I");
  assert.equal(evaluateKanoPair("dislike", "like"), "R");
  assert.equal(evaluateKanoPair("like", "like"), "Q");

  assert.equal(normalizeKanoAnswer("I like it that way"), "like");
  assert.equal(normalizeKanoAnswer("It must be that way"), "expect");
  assert.equal(normalizeKanoAnswer("I dislike it that way"), "dislike");

  const survey = evaluateKanoSurveyResponses([
    { functional: "expect", dysfunctional: "dislike" }, // M
    { functional: "expect", dysfunctional: "dislike" }, // M
    { functional: "like", dysfunctional: "dislike" }, // O
    { functional: "like", dysfunctional: "neutral" }, // A
  ]);
  assert.ok(survey);
  assert.equal(survey.winningCategory, "M");
  assert.equal(survey.counts.M, 2);

  const surveyRes = KanoFramework.calculate({
    source: "survey",
    category: null,
    origin: "From data",
    surveySummary: survey,
  });
  assert.equal(surveyRes.isProvisional, false);
  assert.equal(surveyRes.categoryLabel, "Must-Be");

  const reviewRes = KanoFramework.calculate({
    source: "reviews",
    category: "M",
    origin: "AI estimate",
  });
  assert.equal(reviewRes.isProvisional, true);
  assert.ok(reviewRes.categoryLabel?.includes("Provisional"));
}

// 4. MoSCoW
{
  const moscowRes = MoscowFramework.calculate({
    suggestedBucket: "must",
    aiReason: "Critical payment failure blocker",
    decidedBucket: null,
    decisionOrigin: "AI estimate",
  });
  assert.equal(moscowRes.categoryLabel, "Must Have");
  assert.equal(moscowRes.numericScore, 4);
}

// 5. Comparison disagreement detection
{
  const opps: Opportunity[] = [
    {
      id: "opp-1",
      projectId: "p1",
      userId: "u1",
      themeId: null,
      title: "High RICE Low Ease Feature",
      problemStatement: "p",
      candidateSolution: "s",
      targetSegment: null,
      evidence: [],
      mentionCount: 5,
      originLabel: "AI estimate",
      status: "approved",
      editedByUser: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "opp-2",
      projectId: "p1",
      userId: "u1",
      themeId: null,
      title: "Quick Win Low Reach Feature",
      problemStatement: "p",
      candidateSolution: "s",
      targetSegment: null,
      evidence: [],
      mentionCount: 2,
      originLabel: "AI estimate",
      status: "approved",
      editedByUser: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "opp-3",
      projectId: "p1",
      userId: "u1",
      themeId: null,
      title: "Balanced Feature",
      problemStatement: "p",
      candidateSolution: "s",
      targetSegment: null,
      evidence: [],
      mentionCount: 3,
      originLabel: "AI estimate",
      status: "approved",
      editedByUser: false,
      createdAt: "",
      updatedAt: "",
    },
  ];
  const scores: FrameworkScoreRecord[] = [
    {
      id: "s1",
      projectId: "p1",
      opportunityId: "opp-1",
      userId: "u1",
      framework: "rice",
      inputs: {},
      calculatedScore: 2000,
      categoryLabel: "High Priority",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s2",
      projectId: "p1",
      opportunityId: "opp-1",
      userId: "u1",
      framework: "ice",
      inputs: {},
      calculatedScore: 120,
      categoryLabel: "Low ICE",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s3",
      projectId: "p1",
      opportunityId: "opp-1",
      userId: "u1",
      framework: "value_vs_effort",
      inputs: {},
      calculatedScore: 1.0,
      categoryLabel: "Major Projects",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s4",
      projectId: "p1",
      opportunityId: "opp-2",
      userId: "u1",
      framework: "rice",
      inputs: {},
      calculatedScore: 200,
      categoryLabel: "Medium Priority",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s5",
      projectId: "p1",
      opportunityId: "opp-2",
      userId: "u1",
      framework: "ice",
      inputs: {},
      calculatedScore: 720,
      categoryLabel: "High ICE",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s6",
      projectId: "p1",
      opportunityId: "opp-3",
      userId: "u1",
      framework: "rice",
      inputs: {},
      calculatedScore: 800,
      categoryLabel: "High Priority",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "s7",
      projectId: "p1",
      opportunityId: "opp-3",
      userId: "u1",
      framework: "ice",
      inputs: {},
      calculatedScore: 400,
      categoryLabel: "Medium ICE",
      rationale: null,
      isProvisional: false,
      createdAt: "",
      updatedAt: "",
    },
  ];

  const comparison = buildFrameworkComparison(opps, scores);
  const row1 = comparison.find((r) => r.opportunityId === "opp-1");
  assert.ok(row1);
  assert.equal(row1.hasDisagreement, true);
  assert.ok(row1.disagreementReasons.length >= 1);
}

console.log("All Phase 4 framework & comparison tests passed!");
