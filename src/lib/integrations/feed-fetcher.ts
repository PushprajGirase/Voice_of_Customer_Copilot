import Papa from "papaparse";
import type { ConnectorType, RawFeedbackRow } from "@/lib/types";

export function validateSafeFeedUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid feed URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Feed URL must use http:// or https://.");
  }
  return parsed;
}

export async function fetchRowsFromConnector(params: {
  connectorType: ConnectorType;
  feedUrl: string;
}): Promise<{ rows: RawFeedbackRow[]; rawContent: string }> {
  const url = validateSafeFeedUrl(params.feedUrl);
  const response = await fetch(url.toString(), {
    headers: { Accept: "text/csv, application/json, text/plain" },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Remote feed returned HTTP ${response.status} ${response.statusText}`
    );
  }

  const rawContent = (await response.text()).replace(/^\uFEFF/, "");
  if (!rawContent.trim()) {
    throw new Error("Remote feed returned empty content.");
  }

  if (params.connectorType === "csv_url") {
    const parsed = Papa.parse<RawFeedbackRow>(rawContent, {
      header: true,
      skipEmptyLines: true,
    });
    if (parsed.data.length === 0) {
      throw new Error("No rows parsed from remote CSV feed.");
    }
    return { rows: parsed.data, rawContent };
  }

  // json_feed or app_store_feed
  const json = JSON.parse(rawContent) as unknown;
  let items: unknown[] = [];
  if (Array.isArray(json)) {
    items = json;
  } else if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.items)) items = obj.items;
    else if (Array.isArray(obj.reviews)) items = obj.reviews;
    else if (Array.isArray(obj.data)) items = obj.data;
    else if (Array.isArray(obj.feedback)) items = obj.feedback;
  }

  if (items.length === 0) {
    throw new Error("No array of feedback items found in remote JSON feed.");
  }

  const rows: RawFeedbackRow[] = items.map((entry) =>
    entry && typeof entry === "object"
      ? (entry as RawFeedbackRow)
      : { feedback_text: String(entry) }
  );

  return { rows, rawContent };
}
