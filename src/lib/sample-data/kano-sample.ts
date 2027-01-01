import type { KanoAnswer } from "@/lib/frameworks/kano";

export interface SampleKanoSurveyRow {
  feature: string;
  functional: KanoAnswer;
  dysfunctional: KanoAnswer;
  respondent: string;
}

/**
 * Sample Kano Survey dataset (DUMMY DATA) with functional/dysfunctional question pairs
 * matching NovaPay themes/opportunities so evaluators can verify the standard Kano table.
 */
export function buildSampleKanoSurveyRows(
  opportunityTitles: string[]
): SampleKanoSurveyRow[] {
  const f1 =
    opportunityTitles[0] ?? "Real-Time UPI Status Recovery & Auto-Refund Tracker";
  const f2 =
    opportunityTitles[1] ?? "Low-Network Fast Mode & Camera/Biometric Stability Fix";
  const f3 =
    opportunityTitles[2] ?? "Proactive 80% Budget Alerts & Custom Expense Tags";

  return [
    // Feature 1 -> Must-Be (expect + dislike)
    { feature: f1, functional: "expect", dysfunctional: "dislike", respondent: "R-01" },
    { feature: f1, functional: "expect", dysfunctional: "dislike", respondent: "R-02" },
    { feature: f1, functional: "neutral", dysfunctional: "dislike", respondent: "R-03" },
    { feature: f1, functional: "like", dysfunctional: "dislike", respondent: "R-04" },
    { feature: f1, functional: "expect", dysfunctional: "dislike", respondent: "R-05" },
    // Feature 2 -> One-Dimensional / Performance (like + dislike)
    { feature: f2, functional: "like", dysfunctional: "dislike", respondent: "R-01" },
    { feature: f2, functional: "like", dysfunctional: "dislike", respondent: "R-02" },
    { feature: f2, functional: "like", dysfunctional: "dislike", respondent: "R-03" },
    { feature: f2, functional: "expect", dysfunctional: "dislike", respondent: "R-04" },
    { feature: f2, functional: "like", dysfunctional: "tolerate", respondent: "R-05" },
    // Feature 3 -> Attractive / Delighter (like + neutral/tolerate)
    { feature: f3, functional: "like", dysfunctional: "neutral", respondent: "R-01" },
    { feature: f3, functional: "like", dysfunctional: "tolerate", respondent: "R-02" },
    { feature: f3, functional: "like", dysfunctional: "expect", respondent: "R-03" },
    { feature: f3, functional: "like", dysfunctional: "neutral", respondent: "R-04" },
    { feature: f3, functional: "neutral", dysfunctional: "neutral", respondent: "R-05" },
  ];
}
