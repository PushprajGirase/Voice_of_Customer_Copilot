import assert from "node:assert/strict";
import {
  cleanFeedbackRows,
  computeNormalizedHash,
  detectLanguageHint,
  guessColumnMapping,
  maskPII,
  parseFeedbackDate,
  parseFeedbackRating,
} from "./feedback-cleaner.ts";
import { SAMPLE_FEEDBACK_ROWS } from "../sample-data/voc-sample.ts";

// 1. PII masking: emails & phones without corrupting dates or amounts
{
  const text =
    "On 2026-11-03 payment failed for ₹4500. Email me at rahul.sharma@example.com or call +91 98765 43210 / 9811223344.";
  const res = maskPII(text);
  assert.equal(res.piiMaskedCount, 3);
  assert.deepEqual(res.piiTypes.sort(), ["email", "phone"]);
  assert.ok(res.maskedText.includes("[EMAIL_REDACTED]"));
  assert.ok(res.maskedText.includes("[PHONE_REDACTED]"));
  assert.ok(res.maskedText.includes("2026-11-03"), "Must not mask ISO dates");
  assert.ok(res.maskedText.includes("₹4500"), "Must not mask rupee amounts");
}

// 2. US / international parenthesized phone format
{
  const text = "US support number +1 (415) 555-0199 failed OTP.";
  const res = maskPII(text);
  assert.equal(res.piiMaskedCount, 1);
  assert.equal(res.maskedText, "US support number [PHONE_REDACTED] failed OTP.");
}

// 3. Hindi (Devanagari), Hinglish, and English language detection
{
  assert.equal(
    detectLanguageHint("पेमेंट फेल होने के बाद रिफंड आने में 3 दिन लग गए।"),
    "hindi"
  );
  assert.equal(
    detectLanguageHint(
      "Bhai app bahut slow open hota hai jab network thoda weak ho"
    ),
    "hinglish"
  );
  assert.equal(
    detectLanguageHint("QR scanner opens instantly at metro stations."),
    "english"
  );
}

// 4. Date & rating parsing
{
  assert.equal(parseFeedbackDate("2026-11-04"), "2026-11-04");
  assert.equal(parseFeedbackDate("14/08/2026"), "2026-08-14");
  assert.equal(parseFeedbackRating("4.5 stars"), 4.5);
  assert.equal(parseFeedbackRating("5/5"), 5);
}

// 5. Deduplication + sample dataset verification
{
  const existing = new Set<string>([
    computeNormalizedHash("Already stored item"),
  ]);
  const sampleResult = cleanFeedbackRows(
    [
      ...SAMPLE_FEEDBACK_ROWS,
      { feedback_text: "  already   stored   item ", date: "2026-11-01" },
    ],
    {
      text: "feedback_text",
      date: "date",
      rating: "rating",
      source: "source",
      userSegment: "user_segment",
    },
    existing
  );
  // 44 sample rows + 1 already stored = 45 total; 3 sample duplicates + 1 existing = 4 duplicates removed; 41 kept
  assert.equal(sampleResult.totalRows, 45);
  assert.equal(sampleResult.duplicatesRemoved, 4);
  assert.equal(sampleResult.keptRows, 41);
  assert.ok(sampleResult.piiMaskedTotal >= 6);
  assert.ok(
    sampleResult.items.every(
      (i) =>
        !i.cleanedText.includes("rahul.sharma@example.com") &&
        !i.cleanedText.includes("98765") &&
        !i.cleanedText.includes("priya.verma@acme.in")
    )
  );
}

// 6. Column auto-mapping heuristic
{
  const mapped = guessColumnMapping([
    "Created Date",
    "Customer Comment",
    "CSAT Score",
    "Channel",
    "User Segment",
  ]);
  assert.equal(mapped.text, "Customer Comment");
  assert.equal(mapped.date, "Created Date");
  assert.equal(mapped.rating, "CSAT Score");
  assert.equal(mapped.source, "Channel");
  assert.equal(mapped.userSegment, "User Segment");
}

console.log("All Phase 1 cleaning pipeline tests passed!");
