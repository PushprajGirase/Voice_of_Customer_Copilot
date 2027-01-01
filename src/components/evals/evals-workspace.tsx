"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  FlaskConical,
  UploadCloud,
  Sparkles,
  Download,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Tag,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import { MINIMUM_EVAL_ITEMS } from "@/lib/evals/eval-runner";
import type { EvalRunRecord, Project, ThemeSentiment } from "@/lib/types";

interface ParsedEvalItem {
  itemCode: string;
  text: string;
  expectedTheme: string;
  expectedSentiment: ThemeSentiment;
}

const VALID_SENTIMENTS = new Set(["positive", "negative", "neutral", "mixed"]);

export function EvalsWorkspace({
  project,
  initialRuns,
}: {
  project: Project;
  initialRuns: EvalRunRecord[];
}) {
  const router = useRouter();
  const [runs, setRuns] = useState<EvalRunRecord[]>(initialRuns);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(
    initialRuns[0]?.id ?? null
  );
  const [promptVersion, setPromptVersion] = useState("v2.1-themes-verified");
  const [uploadedDatasetName, setUploadedDatasetName] = useState("");
  const [uploadedItems, setUploadedItems] = useState<ParsedEvalItem[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const activeRun = useMemo(
    () => runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null,
    [runs, selectedRunId]
  );

  const chartData = useMemo(
    () =>
      [...runs]
        .reverse()
        .map((r, idx) => ({
          label: `${r.promptVersion} (#${idx + 1})`,
          precision: r.themePrecision,
          recall: r.themeRecall,
          sentiment: r.sentimentAccuracy,
          quoteValidity: r.quoteValidityRate,
        })),
    [runs]
  );

  async function handleCsvFile(file: File) {
    setError(null);
    setInfoMsg(null);
    const text = await file.text();
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
    });

    const items: ParsedEvalItem[] = [];
    for (let i = 0; i < parsed.data.length; i++) {
      const r = parsed.data[i];
      const itemCode =
        r.item_code || r.itemCode || r.id || r.code || `EV-${i + 1}`;
      const body =
        r.text || r.feedback_text || r.feedback || r.comment || "";
      const theme =
        r.expected_theme || r.expectedTheme || r.theme || r.category || "";
      const rawSent = (
        r.expected_sentiment ||
        r.expectedSentiment ||
        r.sentiment ||
        "neutral"
      )
        .trim()
        .toLowerCase();
      const sentiment = (
        VALID_SENTIMENTS.has(rawSent) ? rawSent : "neutral"
      ) as ThemeSentiment;

      if (body.trim() && theme.trim()) {
        items.push({
          itemCode: itemCode.trim(),
          text: body.trim(),
          expectedTheme: theme.trim(),
          expectedSentiment: sentiment,
        });
      }
    }

    setUploadedDatasetName(file.name);
    setUploadedItems(items);
    if (items.length < MINIMUM_EVAL_ITEMS) {
      setError(
        `Uploaded ${items.length} tagged items, but at least ${MINIMUM_EVAL_ITEMS} manually tagged items are required.`
      );
    } else {
      setInfoMsg(
        `Parsed ${items.length} tagged items from ${file.name}. Ready to run evaluation.`
      );
    }
  }

  async function handleRunUploaded() {
    if (uploadedItems.length < MINIMUM_EVAL_ITEMS) {
      setError(
        `Upload at least ${MINIMUM_EVAL_ITEMS} manually tagged items before running.`
      );
      return;
    }
    setError(null);
    setInfoMsg(null);
    setRunning(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/evals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "uploaded",
          datasetName: uploadedDatasetName || "Uploaded Eval CSV",
          promptVersion,
          items: uploadedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Eval failed.");
      setRuns((prev) => [data.run, ...prev]);
      setSelectedRunId(data.run.id);
      setInfoMsg(
        `Eval completed (${data.run.totalItems} items, prompt ${data.run.promptVersion}).`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Eval failed.");
    } finally {
      setRunning(false);
    }
  }

  async function handleRunSample() {
    setError(null);
    setInfoMsg(null);
    setRunning(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/evals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "sample",
          promptVersion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sample eval failed.");
      setRuns((prev) => [data.run, ...prev]);
      setSelectedRunId(data.run.id);
      setInfoMsg(
        `54-item Sample Eval completed for prompt version ${data.run.promptVersion}.`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sample eval failed.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls & Upload */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <FlaskConical className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Run Evaluation Benchmark (50+ Tagged Items)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Upload a manually tagged CSV (<code>item_code, text, expected_theme, expected_sentiment</code>)
                  or run our 54-item English/Hindi/Hinglish golden set (dummy data).
                </p>
              </div>
            </div>

            <a
              href="/api/sample-eval-csv"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Sample Eval CSV
            </a>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Prompt Version Tag <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={promptVersion}
                  onChange={(e) => setPromptVersion(e.target.value)}
                  placeholder="e.g. v2.1-hinglish-tuned"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Upload Tagged Eval CSV (&ge; 50 items)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40">
                <UploadCloud className="h-4 w-4 text-indigo-600" />
                <span>
                  {uploadedDatasetName
                    ? `${uploadedDatasetName} (${uploadedItems.length} rows)`
                    : "Choose tagged CSV file…"}
                </span>
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleCsvFile(file);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunSample}
              disabled={running || !promptVersion.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Run 54-Item Sample Eval (Dummy Data)
            </button>

            <button
              type="button"
              onClick={handleRunUploaded}
              disabled={
                running ||
                uploadedItems.length < MINIMUM_EVAL_ITEMS ||
                !promptVersion.trim()
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              Run Eval on Uploaded CSV ({uploadedItems.length})
            </button>
          </div>
        </div>

        {/* Eval Run Selector */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Stored Eval Runs ({runs.length})
          </h3>
          {runs.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              No eval runs yet. Run the 54-item sample benchmark to establish your
              baseline.
            </p>
          ) : (
            <div className="mt-3 max-h-44 space-y-2 overflow-y-auto">
              {runs.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRunId(r.id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    activeRun?.id === r.id
                      ? "border-indigo-300 bg-indigo-50/70"
                      : "border-slate-200 bg-slate-50/60 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate font-mono font-bold text-indigo-800">
                      {r.promptVersion}
                    </p>
                    <p className="truncate text-[10px] text-slate-500">
                      {r.totalItems} items • {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className="ml-2 font-mono text-[11px] font-bold text-slate-700">
                    {r.quoteValidityRate}% Q
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {infoMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Selected Eval Metrics & Trend Chart */}
      {activeRun && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Theme Precision
                </span>
                <OriginBadge origin="From data" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
                {activeRun.themePrecision}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Macro precision across themes
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Theme Recall
                </span>
                <OriginBadge origin="From data" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-sky-700 tabular-nums">
                {activeRun.themeRecall}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Macro recall across expected themes
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Sentiment Accuracy
                </span>
                <OriginBadge origin="From data" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {activeRun.sentimentAccuracy}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Exact match on {activeRun.totalItems} items
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Quote Validity Rate
                </span>
                <OriginBadge origin="From data" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-violet-700 tabular-nums">
                {activeRun.quoteValidityRate}%
              </p>
              <p className="mt-1 truncate text-[11px] text-slate-500">
                Prompt: {activeRun.promptVersion}
              </p>
            </div>
          </div>

          {chartData.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Evaluation Metrics by Prompt Version
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Engine: {activeRun.providerName}
                  </p>
                </div>
                <OriginBadge origin="From data" />
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 8, right: 20, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Line
                      type="monotone"
                      dataKey="precision"
                      name="Theme Precision %"
                      stroke="#4f46e5"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="recall"
                      name="Theme Recall %"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="sentiment"
                      name="Sentiment Acc %"
                      stroke="#10b981"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="quoteValidity"
                      name="Quote Validity %"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Failures Table */}
          <div className="rounded-3xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Evaluation Failures ({activeRun.failures.length} /{" "}
                  {activeRun.totalItems})
                </h3>
                <p className="text-xs text-slate-500">
                  Items where theme, sentiment, or verbatim quote check did not
                  match ground truth.
                </p>
              </div>
            </div>

            {activeRun.failures.length === 0 ? (
              <div className="p-8 text-center text-xs text-emerald-700">
                Zero failures recorded for prompt version{" "}
                <strong className="font-mono">{activeRun.promptVersion}</strong>!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3">Feedback Snippet</th>
                      <th className="px-4 py-3">Expected → Predicted Theme</th>
                      <th className="px-4 py-3">Expected → Predicted Sentiment</th>
                      <th className="px-4 py-3">Quote Valid</th>
                      <th className="px-4 py-3">Failure Reason(s)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeRun.failures.map((f) => (
                      <tr key={f.itemCode}>
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-indigo-700">
                          {f.itemCode}
                        </td>
                        <td className="max-w-xs px-4 py-3 text-slate-700">
                          {f.textSnippet}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">
                            {f.expectedTheme}
                          </span>{" "}
                          →{" "}
                          <span className="text-rose-700">
                            {f.predictedTheme}
                          </span>
                        </td>
                        <td className="px-4 py-3 capitalize">
                          <span>{f.expectedSentiment}</span> →{" "}
                          <span className="font-semibold text-rose-700">
                            {f.predictedSentiment ?? "none"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {f.quoteValid ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-rose-600" />
                          )}
                        </td>
                        <td className="px-4 py-3 text-rose-800">
                          {f.failureReasons.join("; ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
