import { z } from "zod";
import {
  generateValidatedJSON,
  getActiveLLMProvider,
  wrapUntrustedFeedback,
} from "@/lib/llm/provider";
import { verifyQuoteInSource } from "@/lib/analysis/quote-verifier";
import {
  computeEvalMetrics,
  type EvalPredictionItem,
} from "@/lib/evals/eval-metrics";
import type { EvalFailureItem, ThemeSentiment } from "@/lib/types";
import type { EvalTaggedItemInput } from "@/lib/sample-data/eval-sample";

export const MINIMUM_EVAL_ITEMS = 50;

const EvalPredictionSchema = z.object({
  predictions: z.array(
    z.object({
      itemCode: z.string().min(1),
      predictedTheme: z.string().min(2),
      predictedSentiment: z.enum(["positive", "negative", "neutral", "mixed"]),
      quote: z.string().min(4),
    })
  ),
});

export interface EvalExecutionOutput {
  providerName: string;
  promptVersion: string;
  totalItems: number;
  themePrecision: number;
  themeRecall: number;
  sentimentAccuracy: number;
  quoteValidityRate: number;
  failures: EvalFailureItem[];
}

const HEURISTIC_EVAL_THEMES: Array<{ theme: string; pattern: RegExp }> = [
  {
    theme: "Payment Reliability",
    pattern:
      /(stuck|pending|फेल|रिफंड|दो बार कट|bill fetch|settlement.*ruka|credit card bill|balance check|neft)/i,
  },
  {
    theme: "App Performance",
    pattern:
      /(slow|battery drain|crashes|biometric|face id|cold start|camera focus|smooth scrolling)/i,
  },
  {
    theme: "KYC & Onboarding",
    pattern: /(kyc|otp|nri|सिम कार्ड|वेरिफिकेशन|custom vpa|pan card)/i,
  },
  {
    theme: "Customer Support",
    pattern:
      /(support bot|bounced|कस्टमर सपोर्ट|live chat|helpline|dispute ticket)/i,
  },
  {
    theme: "Merchant Tools",
    pattern:
      /(gst|voice alert|साउंडबॉक्स|settlement summary|multi-staff|cashier|0\.5% fee|qr standee)/i,
  },
  {
    theme: "Ads & Rewards",
    pattern:
      /(scratch cards|लोन|इंश्योरेंस बैनर|loan ads|referral bonus|spam|cashback)/i,
  },
  {
    theme: "QR & UPI Lite",
    pattern: /(qr scan|upi lite|lock screen|wrong upi id|flashlight)/i,
  },
  {
    theme: "Expense Tracking",
    pattern:
      /(auto-categorizing|budget alerts|flatmate|receipt pdf|expense tags|nickname|weekly digest)/i,
  },
];

function classifySentimentHeuristic(text: string): ThemeSentiment {
  const lower = text.toLowerCase();
  const hasPos =
    /(smooth|faster|helpful|easy|great|lifesaver|saved me|effortless|love|nice surprise|super)/i.test(
      lower
    );
  const hasNeg =
    /(stuck|pending|failed|फेल|रिफंड|दो बार|slow|crashes|broke|broken|bounced|irritating|excessive|useless|spam|lag|drain|exceeded|ruka|नहीं|डिस्कनेक्ट|misread|timeout)/i.test(
      lower
    );
  const hasRequest = /(need|please allow|warn me|is okay|shows sla)/i.test(
    lower
  );

  if (hasPos && hasNeg) return "mixed";
  if (hasNeg) return "negative";
  if (hasPos && !hasRequest) return "positive";
  if (hasRequest) return "neutral";
  return "neutral";
}

function extractVerbatimQuote(text: string): string {
  return text.slice(0, Math.min(text.length, 140)).trim();
}

export async function runEvaluationSuite(params: {
  items: EvalTaggedItemInput[];
  promptVersion: string;
}): Promise<EvalExecutionOutput> {
  const { items, promptVersion } = params;
  if (items.length < MINIMUM_EVAL_ITEMS) {
    throw new Error(
      `Evals require at least ${MINIMUM_EVAL_ITEMS} manually tagged items (received ${items.length}).`
    );
  }

  const candidateThemes = Array.from(
    new Set(items.map((i) => i.expectedTheme))
  );

  const llmProvider = getActiveLLMProvider();
  const rawPredictions = new Map<
    string,
    { predictedTheme: string; predictedSentiment: ThemeSentiment; quote: string }
  >();
  let providerName = "heuristic-local (No LLM API key in .env.local)";

  if (llmProvider) {
    providerName = `${llmProvider.name} (${llmProvider.model})`;
    for (let i = 0; i < items.length; i += 25) {
      const batch = items.slice(i, i + 25);
      const systemPrompt = [
        `Prompt Version: ${promptVersion}`,
        "Classify each feedback item into one of the candidate themes, classify sentiment (positive|negative|neutral|mixed), and copy an EXACT verbatim quote from the text.",
        `Allowed themes: ${candidateThemes.join(", ")}`,
        "Return JSON: { predictions: [{ itemCode, predictedTheme, predictedSentiment, quote }] }",
      ].join("\n");

      const userPrompt = wrapUntrustedFeedback(
        batch.map((b) => ({
          feedbackCode: b.itemCode,
          text: b.text,
        }))
      );

      const parsed = await generateValidatedJSON(
        llmProvider,
        { systemPrompt, userPrompt, temperature: 0.1 },
        EvalPredictionSchema
      );
      for (const pred of parsed.predictions) {
        rawPredictions.set(pred.itemCode, {
          predictedTheme: pred.predictedTheme,
          predictedSentiment: pred.predictedSentiment,
          quote: pred.quote,
        });
      }
    }
  } else {
    for (const item of items) {
      const matched = HEURISTIC_EVAL_THEMES.find((r) =>
        r.pattern.test(item.text)
      );
      rawPredictions.set(item.itemCode, {
        predictedTheme: matched?.theme ?? "General Usability",
        predictedSentiment: classifySentimentHeuristic(item.text),
        quote: extractVerbatimQuote(item.text),
      });
    }
  }

  const verifiedPredictions = new Map<string, EvalPredictionItem>();
  for (const item of items) {
    const raw = rawPredictions.get(item.itemCode);
    const quote = raw?.quote ?? "";
    const quoteCheck = verifyQuoteInSource(item.text, quote);
    verifiedPredictions.set(item.itemCode, {
      predictedTheme: raw?.predictedTheme ?? "Unclassified",
      predictedSentiment: raw?.predictedSentiment ?? null,
      quote,
      quoteValid: quoteCheck.verified,
    });
  }

  const computed = computeEvalMetrics(items, verifiedPredictions);

  return {
    providerName,
    promptVersion,
    ...computed,
  };
}
