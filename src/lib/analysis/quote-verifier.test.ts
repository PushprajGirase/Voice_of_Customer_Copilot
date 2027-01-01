import assert from "node:assert/strict";
import {
  verifyEvidenceBatch,
  verifyQuoteInSource,
} from "./quote-verifier.ts";
import {
  calculateSwotConfidence,
  calculateThemeMetrics,
} from "./metrics-calculator.ts";
import type { FeedbackItem } from "../types.ts";

const mockFeedback: FeedbackItem[] = [
  {
    id: "uuid-1",
    projectId: "proj-1",
    importId: "imp-1",
    userId: "user-1",
    feedbackCode: "FB-001",
    cleanedText:
      "Payment stuck in pending state for 40 minutes at a kirana store. Contact me at [EMAIL_REDACTED].",
    textHash: "h1",
    feedbackDate: "2026-11-01",
    rating: 1,
    source: "Support Ticket",
    userSegment: "New User",
    languageHint: "english",
    piiMaskedCount: 1,
    piiTypes: ["email"],
    originLabel: "From data",
    rawMetadata: {},
    createdAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "uuid-2",
    projectId: "proj-1",
    importId: "imp-1",
    userId: "user-1",
    feedbackCode: "FB-002",
    cleanedText:
      "पेमेंट फेल होने के बाद रिफंड आने में 3 दिन लग गए, कस्टमर सपोर्ट से कोई सही जवाब नहीं मिला।",
    textHash: "h2",
    feedbackDate: "2026-11-05",
    rating: 1,
    source: "Play Store",
    userSegment: "SMB Merchant",
    languageHint: "hindi",
    piiMaskedCount: 0,
    piiTypes: [],
    originLabel: "From data",
    rawMetadata: {},
    createdAt: "2026-11-05T00:00:00Z",
  },
  {
    id: "uuid-3",
    projectId: "proj-1",
    importId: "imp-1",
    userId: "user-1",
    feedbackCode: "FB-003",
    cleanedText:
      "Bhai app bahut slow open hota hai jab network thoda weak ho, UPI PIN screen 8 second tak freeze rehti hai.",
    textHash: "h3",
    feedbackDate: "2026-11-18",
    rating: 2,
    source: "Play Store",
    userSegment: "College Student",
    languageHint: "hinglish",
    piiMaskedCount: 0,
    piiTypes: [],
    originLabel: "From data",
    rawMetadata: {},
    createdAt: "2026-11-18T00:00:00Z",
  },
  {
    id: "uuid-4",
    projectId: "proj-1",
    importId: "imp-1",
    userId: "user-1",
    feedbackCode: "FB-004",
    cleanedText:
      "UPI QR scan opens in under a second now after the latest update.",
    textHash: "h4",
    feedbackDate: "2026-11-22",
    rating: 5,
    source: "Play Store",
    userSegment: "Power User",
    languageHint: "english",
    piiMaskedCount: 0,
    piiTypes: [],
    originLabel: "From data",
    rawMetadata: {},
    createdAt: "2026-11-22T00:00:00Z",
  },
];

// 1. Exact English & Hindi quote verification passes; hallucinated quote is rejected
{
  const okEng = verifyQuoteInSource(
    mockFeedback[0].cleanedText,
    "Payment stuck in pending state for 40 minutes"
  );
  assert.equal(okEng.verified, true);

  const okHindi = verifyQuoteInSource(
    mockFeedback[1].cleanedText,
    "रिफंड आने में 3 दिन लग गए"
  );
  assert.equal(okHindi.verified, true);

  const hallucinated = verifyQuoteInSource(
    mockFeedback[0].cleanedText,
    "User wants dark mode and crypto wallet"
  );
  assert.equal(hallucinated.verified, false);
  assert.equal(hallucinated.exactQuote, null);
}

// 2. Batch verifier rejects unknown IDs & hallucinated quotes while keeping valid ones
{
  const batch = verifyEvidenceBatch(
    [
      {
        feedbackCode: "FB-001",
        quote: "Payment stuck in pending state for 40 minutes",
      },
      {
        feedbackCode: "FB-002",
        quote: "This quote was fabricated by an LLM",
      },
      {
        feedbackCode: "FB-999",
        quote: "Unknown ID",
      },
    ],
    mockFeedback
  );
  assert.equal(batch.verifiedEvidence.length, 1);
  assert.equal(batch.verifiedEvidence[0].feedbackCode, "FB-001");
  assert.equal(batch.rejectedCount, 2);
}

// 3. Metrics calculated strictly in code
{
  const metrics = calculateThemeMetrics(mockFeedback.slice(0, 3), 10);
  assert.equal(metrics.mentionCount, 3);
  assert.equal(metrics.percentage, 30);
  assert.equal(metrics.sentiment, "negative");
  assert.equal(metrics.trend, "not_enough_data"); // < 4 dated items
  assert.deepEqual(metrics.affectedSegments.length, 3);

  const fourDated = calculateThemeMetrics(mockFeedback, 10);
  assert.equal(fourDated.mentionCount, 4);
  assert.equal(fourDated.percentage, 40);
  assert.equal(fourDated.trend, "stable");

  assert.equal(calculateSwotConfidence(5, false), "high");
  assert.equal(calculateSwotConfidence(2, false), "medium");
  assert.equal(calculateSwotConfidence(1, false), "low");
  assert.equal(calculateSwotConfidence(0, false), "not_enough_data");
  assert.equal(calculateSwotConfidence(1, true), "low");
}

console.log("All Phase 2 quote verification & metrics tests passed!");
