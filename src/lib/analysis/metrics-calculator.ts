import type {
  FeedbackItem,
  SwotConfidence,
  ThemeSentiment,
  ThemeTrend,
} from "@/lib/types";

export function calculateSwotConfidence(
  uniqueVerifiedMentionCount: number,
  isHypothesis: boolean
): SwotConfidence {
  if (isHypothesis) {
    return uniqueVerifiedMentionCount >= 3 ? "medium" : "low";
  }
  if (uniqueVerifiedMentionCount >= 5) return "high";
  if (uniqueVerifiedMentionCount >= 2) return "medium";
  if (uniqueVerifiedMentionCount === 1) return "low";
  return "not_enough_data";
}

export interface CalculatedThemeMetrics {
  mentionCount: number;
  percentage: number;
  affectedSegments: string[];
  trend: ThemeTrend;
  sentiment: ThemeSentiment;
}

export function calculateThemeMetrics(
  linkedItems: FeedbackItem[],
  totalProjectFeedbackCount: number,
  fallbackSentiment: ThemeSentiment = "mixed"
): CalculatedThemeMetrics {
  const uniqueMap = new Map<string, FeedbackItem>();
  for (const item of linkedItems) {
    uniqueMap.set(item.id, item);
  }
  const uniqueItems = Array.from(uniqueMap.values());
  const mentionCount = uniqueItems.length;

  const percentage =
    totalProjectFeedbackCount > 0
      ? Math.round((mentionCount / totalProjectFeedbackCount) * 1000) / 10
      : 0;

  // Affected segments ranked by frequency
  const segmentCounts = new Map<string, number>();
  for (const item of uniqueItems) {
    if (item.userSegment) {
      segmentCounts.set(
        item.userSegment,
        (segmentCounts.get(item.userSegment) ?? 0) + 1
      );
    }
  }
  const affectedSegments = Array.from(segmentCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([segment]) => segment);

  const trend = calculateTrendFromDates(uniqueItems);
  const sentiment = calculateSentimentFromRatings(uniqueItems, fallbackSentiment);

  return {
    mentionCount,
    percentage,
    affectedSegments,
    trend,
    sentiment,
  };
}

function calculateTrendFromDates(items: FeedbackItem[]): ThemeTrend {
  const dated = items
    .filter((i): i is FeedbackItem & { feedbackDate: string } =>
      Boolean(i.feedbackDate)
    )
    .sort((a, b) => a.feedbackDate.localeCompare(b.feedbackDate));

  if (dated.length < 4) {
    return "not_enough_data";
  }

  const firstDate = dated[0].feedbackDate;
  const lastDate = dated[dated.length - 1].feedbackDate;
  if (firstDate === lastDate) {
    return "not_enough_data";
  }

  // Compare volume in first half of time window vs second half
  const startMs = new Date(firstDate).getTime();
  const endMs = new Date(lastDate).getTime();
  const midpointMs = startMs + (endMs - startMs) / 2;

  let earlierCount = 0;
  let recentCount = 0;
  for (const item of dated) {
    const t = new Date(item.feedbackDate).getTime();
    if (t <= midpointMs) {
      earlierCount += 1;
    } else {
      recentCount += 1;
    }
  }

  if (recentCount >= earlierCount * 1.3 && recentCount - earlierCount >= 1) {
    return "rising";
  }
  if (earlierCount >= recentCount * 1.3 && earlierCount - recentCount >= 1) {
    return "falling";
  }
  return "stable";
}

function calculateSentimentFromRatings(
  items: FeedbackItem[],
  fallbackSentiment: ThemeSentiment
): ThemeSentiment {
  const rated = items.filter((i) => i.rating !== null);
  if (rated.length === 0) {
    return fallbackSentiment;
  }

  let positive = 0;
  let negative = 0;
  let neutral = 0;

  for (const item of rated) {
    const r = item.rating ?? 3;
    if (r >= 4) positive += 1;
    else if (r <= 2) negative += 1;
    else neutral += 1;
  }

  const total = rated.length;
  if (negative / total >= 0.65) return "negative";
  if (positive / total >= 0.65) return "positive";
  if (neutral / total >= 0.6) return "neutral";
  return "mixed";
}
