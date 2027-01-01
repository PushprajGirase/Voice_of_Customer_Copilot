import type { FeedbackItem, VerifiedQuoteEvidence } from "@/lib/types";

export interface QuoteVerificationResult {
  verified: boolean;
  exactQuote: string | null;
  reason?: string;
}

/**
 * Verifies in code that `candidateQuote` exists verbatim inside `sourceText`.
 * Preserves Hindi (Devanagari), Hinglish, and English characters.
 * Rejects fabricated, paraphrased, or mismatched quotes.
 */
export function verifyQuoteInSource(
  sourceText: string,
  candidateQuote: string
): QuoteVerificationResult {
  const cleanedSource = sourceText.trim();
  const cleanedCandidate = candidateQuote
    .trim()
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .trim();

  if (!cleanedSource || !cleanedCandidate) {
    return {
      verified: false,
      exactQuote: null,
      reason: "Empty quote or source text.",
    };
  }

  // Require at least 6 chars unless the entire source feedback itself is very short
  if (cleanedCandidate.length < 6 && cleanedSource.length > 12) {
    return {
      verified: false,
      exactQuote: null,
      reason: "Quote too short to verify unambiguously.",
    };
  }

  const directIdx = cleanedSource.indexOf(cleanedCandidate);
  if (directIdx !== -1) {
    return {
      verified: true,
      exactQuote: cleanedSource.slice(directIdx, directIdx + cleanedCandidate.length),
    };
  }

  // Case-insensitive exact match for Latin text (returns exact slice from sourceText)
  const lowerSource = cleanedSource.toLowerCase();
  const lowerCandidate = cleanedCandidate.toLowerCase();
  const ciIdx = lowerSource.indexOf(lowerCandidate);
  if (ciIdx !== -1) {
    return {
      verified: true,
      exactQuote: cleanedSource.slice(ciIdx, ciIdx + cleanedCandidate.length),
    };
  }

  // Whitespace-normalized match while extracting the original substring from sourceText
  const normalizedCandidate = cleanedCandidate.replace(/\s+/g, " ");
  const escapedTokens = normalizedCandidate
    .split(" ")
    .filter(Boolean)
    .map((tok) => tok.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (escapedTokens.length > 0) {
    const flexibleWsRegex = new RegExp(escapedTokens.join("\\s+"), "i");
    const match = cleanedSource.match(flexibleWsRegex);
    if (match && match[0]) {
      return {
        verified: true,
        exactQuote: match[0],
      };
    }
  }

  return {
    verified: false,
    exactQuote: null,
    reason: "Quote does not exist verbatim in the referenced feedback text.",
  };
}

export interface CandidateEvidenceInput {
  feedbackCode?: string;
  feedbackId?: string;
  quote: string;
}

export interface EvidenceVerificationOutput {
  verifiedEvidence: VerifiedQuoteEvidence[];
  rejectedCount: number;
  rejectedReasons: string[];
}

export function verifyEvidenceBatch(
  candidates: CandidateEvidenceInput[],
  feedbackItems: FeedbackItem[]
): EvidenceVerificationOutput {
  const byId = new Map<string, FeedbackItem>();
  const byCode = new Map<string, FeedbackItem>();
  for (const item of feedbackItems) {
    byId.set(item.id, item);
    byCode.set(item.feedbackCode.toUpperCase(), item);
  }

  const verifiedEvidence: VerifiedQuoteEvidence[] = [];
  const seenFeedbackIds = new Set<string>();
  const rejectedReasons: string[] = [];
  let rejectedCount = 0;

  for (const cand of candidates) {
    const item =
      (cand.feedbackId ? byId.get(cand.feedbackId) : undefined) ??
      (cand.feedbackCode
        ? byCode.get(cand.feedbackCode.trim().toUpperCase())
        : undefined);

    if (!item) {
      rejectedCount += 1;
      rejectedReasons.push(
        `Unknown feedback reference (${cand.feedbackCode ?? cand.feedbackId ?? "missing"})`
      );
      continue;
    }

    if (seenFeedbackIds.has(item.id)) {
      continue;
    }

    const check = verifyQuoteInSource(item.cleanedText, cand.quote);
    if (!check.verified || !check.exactQuote) {
      rejectedCount += 1;
      rejectedReasons.push(
        `${item.feedbackCode}: ${check.reason ?? "Quote mismatch"}`
      );
      continue;
    }

    seenFeedbackIds.add(item.id);
    verifiedEvidence.push({
      feedbackId: item.id,
      feedbackCode: item.feedbackCode,
      quote: check.exactQuote,
      verified: true,
      languageHint: item.languageHint,
      source: item.source,
      rating: item.rating,
      userSegment: item.userSegment,
    });
  }

  return {
    verifiedEvidence,
    rejectedCount,
    rejectedReasons,
  };
}
