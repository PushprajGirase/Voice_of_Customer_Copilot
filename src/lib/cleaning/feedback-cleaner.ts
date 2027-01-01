import type {
  ColumnMapping,
  LanguageHint,
  RawFeedbackRow,
} from "@/lib/types";

export const MINIMUM_FEEDBACK_THRESHOLD = 30;

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Matches international (+91 98765 43210, +1 (415) 555-0199), 10-digit Indian mobile (9876543210, 09876543210),
// and hyphen/space-grouped phone numbers while skipping ISO/slash dates via callback validation.
const PHONE_CANDIDATE_REGEX =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\b0?\d{2,5}[\s.-]?)\d{3,5}[\s.-]?\d{3,5}\b|\b0?[6-9]\d{9}\b/g;

const ISO_DATE_LIKE_REGEX = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/;
const SLASH_DATE_LIKE_REGEX = /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/;

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;
const LATIN_WORD_REGEX = /[A-Za-z]/;

const HINGLISH_MARKERS = new Set([
  "nahi",
  "nhi",
  "hai",
  "hain",
  "ho",
  "hota",
  "hoti",
  "karo",
  "karna",
  "kiya",
  "kya",
  "kyu",
  "kyun",
  "bahut",
  "bohot",
  "bhot",
  "accha",
  "achha",
  "bekaar",
  "bekar",
  "dikkat",
  "pareshani",
  "paisa",
  "paise",
  "rupaye",
  "chahiye",
  "bhai",
  "yaar",
  "bhaiya",
  "kaam",
  "samajh",
  "lekin",
  "aur",
  "mera",
  "meri",
  "mere",
  "tera",
  "aapka",
  "abhi",
  "jaldi",
  "bhi",
  "thik",
  "theek",
  "lagta",
  "chal",
  "chalta",
  "chalti",
  "ruk",
  "ruko",
  "milta",
  "milti",
  "kata",
  "kat",
  "gaya",
  "gayi",
  "wala",
  "wali",
  "wale",
  "se",
  "mein",
  "pe",
  "ko",
  "ka",
  "ki",
  "ke",
]);

export interface PIIMaskResult {
  maskedText: string;
  piiMaskedCount: number;
  piiTypes: string[];
}

export function maskPII(input: string): PIIMaskResult {
  let maskedText = input;
  let emailCount = 0;
  let phoneCount = 0;

  maskedText = maskedText.replace(EMAIL_REGEX, () => {
    emailCount += 1;
    return "[EMAIL_REDACTED]";
  });

  maskedText = maskedText.replace(PHONE_CANDIDATE_REGEX, (match) => {
    const trimmed = match.trim();
    if (
      ISO_DATE_LIKE_REGEX.test(trimmed) ||
      SLASH_DATE_LIKE_REGEX.test(trimmed)
    ) {
      return match;
    }
    const digitsOnly = trimmed.replace(/\D/g, "");
    // Require 10 to 15 digits for phone numbers to avoid masking order IDs or ratings
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return match;
    }
    phoneCount += 1;
    return "[PHONE_REDACTED]";
  });

  const piiTypes: string[] = [];
  if (emailCount > 0) piiTypes.push("email");
  if (phoneCount > 0) piiTypes.push("phone");

  return {
    maskedText,
    piiMaskedCount: emailCount + phoneCount,
    piiTypes,
  };
}

export function normalizeTextWhitespace(input: string): string {
  return input
    .replace(/\r\n/g, "\n")
    .replace(/[\t\u00A0]+/g, " ")
    .replace(/ +/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function computeNormalizedHash(text: string): string {
  const canonical = text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  // Dual 32-bit FNV-1a hashes to produce a collision-resistant 16-char hex digest
  // that works identically in Node.js and browser environments.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < canonical.length; i++) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${part1}${part2}_${canonical.length}`;
}

export function detectLanguageHint(text: string): LanguageHint {
  const hasDevanagari = DEVANAGARI_REGEX.test(text);
  const hasLatin = LATIN_WORD_REGEX.test(text);

  if (hasDevanagari && hasLatin) {
    // Mixed Devanagari + Latin words (common in Indian support tickets & Play Store reviews)
    const devanagariCount = (text.match(/[\u0900-\u097F]/g) ?? []).length;
    const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;
    return devanagariCount > latinCount * 2 ? "hindi" : "mixed";
  }

  if (hasDevanagari) {
    return "hindi";
  }

  const tokens = text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

  let hinglishHits = 0;
  for (const token of tokens) {
    if (HINGLISH_MARKERS.has(token)) {
      hinglishHits += 1;
    }
  }

  if (hinglishHits >= 2) {
    return "hinglish";
  }

  return "english";
}

export function parseFeedbackDate(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const value = String(raw).trim();
  if (!value) return null;

  // Handle DD/MM/YYYY or DD-MM-YYYY cleanly
  const dmyMatch = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const first = Number(dmyMatch[1]);
    const second = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    // If first > 12, definitely DD/MM/YYYY; otherwise prefer DD/MM/YYYY for Indian/global dates when <= 31
    const day = first > 12 ? first : second > 12 ? second : first;
    const month = first > 12 ? second : second > 12 ? first : second;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  // Handle YYYY-MM-DD directly
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 1990 && year <= 2100) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
  }

  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function parseFeedbackRating(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0 && raw <= 10
      ? Math.round(raw * 100) / 100
      : null;
  }
  const str = String(raw).trim();
  const match = str.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num < 0 || num > 10) return null;
  return Math.round(num * 100) / 100;
}

export interface CleanedFeedbackCandidate {
  cleanedText: string;
  textHash: string;
  feedbackDate: string | null;
  rating: number | null;
  source: string | null;
  userSegment: string | null;
  languageHint: LanguageHint;
  piiMaskedCount: number;
  piiTypes: string[];
  rawMetadata: Record<string, string>;
}

export interface CleaningPipelineResult {
  totalRows: number;
  keptRows: number;
  emptyRowsSkipped: number;
  duplicatesRemoved: number;
  piiMaskedTotal: number;
  items: CleanedFeedbackCandidate[];
}

export function cleanFeedbackRows(
  rows: RawFeedbackRow[],
  mapping: ColumnMapping,
  existingHashes: Set<string> = new Set()
): CleaningPipelineResult {
  const seenHashes = new Set<string>(existingHashes);
  const items: CleanedFeedbackCandidate[] = [];

  let emptyRowsSkipped = 0;
  let duplicatesRemoved = 0;
  let piiMaskedTotal = 0;

  for (const row of rows) {
    const rawTextValue = row[mapping.text];
    if (rawTextValue === null || rawTextValue === undefined) {
      emptyRowsSkipped += 1;
      continue;
    }

    const normalized = normalizeTextWhitespace(String(rawTextValue));
    if (!normalized) {
      emptyRowsSkipped += 1;
      continue;
    }

    const { maskedText, piiMaskedCount, piiTypes } = maskPII(normalized);
    const textHash = computeNormalizedHash(maskedText);

    if (seenHashes.has(textHash)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenHashes.add(textHash);
    piiMaskedTotal += piiMaskedCount;

    const feedbackDate = mapping.date
      ? parseFeedbackDate(row[mapping.date])
      : null;
    const rating = mapping.rating
      ? parseFeedbackRating(row[mapping.rating])
      : null;
    const source = mapping.source
      ? cleanOptionalField(row[mapping.source])
      : null;
    const userSegment = mapping.userSegment
      ? cleanOptionalField(row[mapping.userSegment])
      : null;

    // Preserve unmapped columns (with PII masked) in rawMetadata for auditability
    const mappedCols = new Set(
      [
        mapping.text,
        mapping.date,
        mapping.rating,
        mapping.source,
        mapping.userSegment,
      ].filter(Boolean) as string[]
    );
    const rawMetadata: Record<string, string> = {};
    for (const [key, val] of Object.entries(row)) {
      if (!mappedCols.has(key) && val !== null && val !== undefined && String(val).trim() !== "") {
        rawMetadata[key] = maskPII(String(val).trim()).maskedText;
      }
    }

    items.push({
      cleanedText: maskedText,
      textHash,
      feedbackDate,
      rating,
      source,
      userSegment,
      languageHint: detectLanguageHint(maskedText),
      piiMaskedCount,
      piiTypes,
      rawMetadata,
    });
  }

  return {
    totalRows: rows.length,
    keptRows: items.length,
    emptyRowsSkipped,
    duplicatesRemoved,
    piiMaskedTotal,
    items,
  };
}

function cleanOptionalField(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = normalizeTextWhitespace(String(raw));
  if (!trimmed) return null;
  return maskPII(trimmed).maskedText;
}

export function guessColumnMapping(headers: string[]): ColumnMapping {
  const lower = headers.map((h) => ({ raw: h, norm: h.toLowerCase().trim() }));

  const findMatch = (candidates: string[]): string | undefined => {
    for (const candidate of candidates) {
      const exact = lower.find((h) => h.norm === candidate);
      if (exact) return exact.raw;
    }
    for (const candidate of candidates) {
      const partial = lower.find((h) => h.norm.includes(candidate));
      if (partial) return partial.raw;
    }
    return undefined;
  };

  return {
    text:
      findMatch([
        "feedback",
        "text",
        "comment",
        "review",
        "message",
        "body",
        "description",
        "verbatims",
        "content",
      ]) ??
      headers[0] ??
      "",
    date: findMatch(["date", "created", "timestamp", "time", "submitted"]),
    rating: findMatch(["rating", "score", "stars", "nps", "csat"]),
    source: findMatch(["source", "channel", "platform", "origin"]),
    userSegment: findMatch([
      "segment",
      "user_segment",
      "plan",
      "tier",
      "persona",
      "customer_type",
      "role",
    ]),
  };
}
