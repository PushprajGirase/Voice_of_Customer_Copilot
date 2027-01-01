import assert from "node:assert/strict";
import { computeEvalMetrics, type EvalPredictionItem } from "./eval-metrics.ts";
import { SAMPLE_EVAL_ITEMS } from "../sample-data/eval-sample.ts";

// 1. Exact predictions yield 100% precision, recall, sentiment accuracy, quote validity, and 0 failures
{
  const preds = new Map<string, EvalPredictionItem>();
  for (const item of SAMPLE_EVAL_ITEMS) {
    preds.set(item.itemCode, {
      predictedTheme: item.expectedTheme,
      predictedSentiment: item.expectedSentiment,
      quote: item.text.slice(0, 30),
      quoteValid: true,
    });
  }
  const res = computeEvalMetrics(SAMPLE_EVAL_ITEMS, preds);
  assert.equal(res.totalItems, 54);
  assert.equal(res.themePrecision, 100);
  assert.equal(res.themeRecall, 100);
  assert.equal(res.sentimentAccuracy, 100);
  assert.equal(res.quoteValidityRate, 100);
  assert.equal(res.failures.length, 0);
}

// 2. Deliberate theme, sentiment, and invalid quote failures are tracked accurately
{
  const preds = new Map<string, EvalPredictionItem>();
  for (const item of SAMPLE_EVAL_ITEMS) {
    preds.set(item.itemCode, {
      predictedTheme: item.expectedTheme,
      predictedSentiment: item.expectedSentiment,
      quote: item.text.slice(0, 30),
      quoteValid: true,
    });
  }
  preds.set("EV-01", {
    predictedTheme: "Wrong Theme",
    predictedSentiment: "positive",
    quote: "Fabricated quote",
    quoteValid: false,
  });

  const res = computeEvalMetrics(SAMPLE_EVAL_ITEMS, preds);
  assert.equal(res.failures.length, 1);
  assert.equal(res.failures[0].itemCode, "EV-01");
  assert.equal(res.failures[0].failureReasons.length, 3);
  assert.ok(res.quoteValidityRate < 100);
  assert.ok(res.sentimentAccuracy < 100);
  assert.ok(res.themeRecall < 100);
}

console.log("All Phase 5 eval metrics unit tests passed!");
