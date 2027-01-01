"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  UploadCloud,
  FileSpreadsheet,
  ClipboardPaste,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Download,
  Loader2,
  AlertCircle,
  CopyCheck,
  Languages,
} from "lucide-react";
import {
  cleanFeedbackRows,
  guessColumnMapping,
  MINIMUM_FEEDBACK_THRESHOLD,
} from "@/lib/cleaning/feedback-cleaner";
import { PipelineStageGraphic } from "@/components/ui/evidence-flow-graphic";
import { OriginBadge } from "@/components/ui/origin-badge";
import type {
  ColumnMapping,
  ImportRecord,
  ImportSourceType,
  Project,
  RawFeedbackRow,
} from "@/lib/types";

interface ImportSummaryBanner {
  filename: string;
  totalRows: number;
  keptRows: number;
  duplicatesRemoved: number;
  piiMaskedTotal: number;
  totalProjectFeedbackCount: number;
  storagePath: string | null;
}

export function ImportWorkspace({
  project,
  initialImports,
  existingFeedbackCount,
}: {
  project: Project;
  initialImports: ImportRecord[];
  existingFeedbackCount: number;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"file" | "paste">("file");
  const [imports, setImports] = useState<ImportRecord[]>(initialImports);
  const [projectFeedbackCount, setProjectFeedbackCount] = useState(
    existingFeedbackCount
  );

  // Parsed staging state
  const [filename, setFilename] = useState<string>("");
  const [sourceType, setSourceType] = useState<ImportSourceType>("csv");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<RawFeedbackRow[]>([]);
  const [rawFileContent, setRawFileContent] = useState<string>("");
  const [mapping, setMapping] = useState<ColumnMapping>({ text: "" });
  const [pasteInput, setPasteInput] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummaryBanner | null>(null);

  const previewResult = useMemo(() => {
    if (rows.length === 0 || !mapping.text) return null;
    return cleanFeedbackRows(rows.slice(0, 15), mapping);
  }, [rows, mapping]);

  function applyParsedDataset(
    parsedHeaders: string[],
    parsedRows: RawFeedbackRow[],
    fileLabel: string,
    type: ImportSourceType,
    rawContent: string
  ) {
    if (parsedHeaders.length === 0 || parsedRows.length === 0) {
      setError("No readable rows found. Check that your file has a header row and at least one feedback entry.");
      return;
    }
    setError(null);
    setSummary(null);
    setHeaders(parsedHeaders);
    setRows(parsedRows);
    setFilename(fileLabel);
    setSourceType(type);
    setRawFileContent(rawContent);
    setMapping(guessColumnMapping(parsedHeaders));
  }

  async function handleFileSelect(file: File) {
    setError(null);
    setParsing(true);
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
        const text = await file.text();
        const result = Papa.parse<RawFeedbackRow>(text, {
          header: true,
          skipEmptyLines: true,
        });
        if (result.errors.length > 0 && result.data.length === 0) {
          throw new Error(result.errors[0].message);
        }
        const fields = result.meta.fields ?? Object.keys(result.data[0] ?? {});
        applyParsedDataset(fields, result.data, file.name, "csv", text);
      } else if (lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: "array" });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) throw new Error("Workbook contains no sheets.");
        const sheet = workbook.Sheets[firstSheet];
        const jsonRows = XLSX.utils.sheet_to_json<RawFeedbackRow>(sheet, {
          defval: "",
        });
        const fields = Object.keys(jsonRows[0] ?? {});
        const csvSnapshot = XLSX.utils.sheet_to_csv(sheet);
        applyParsedDataset(fields, jsonRows, file.name, "xlsx", csvSnapshot);
      } else {
        throw new Error(
          "Unsupported file format. Please upload a .csv, .xlsx, or .xls file."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to parse uploaded file."
      );
    } finally {
      setParsing(false);
    }
  }

  function handleParsePastedText() {
    setError(null);
    const trimmed = pasteInput.trim();
    if (!trimmed) {
      setError("Paste customer feedback lines or CSV text first.");
      return;
    }

    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    // Heuristic: if first line has commas and multiple lines, try CSV parse first
    if (lines.length > 1 && lines[0].includes(",")) {
      const csvParsed = Papa.parse<RawFeedbackRow>(trimmed, {
        header: true,
        skipEmptyLines: true,
      });
      const fields = csvParsed.meta.fields ?? [];
      if (fields.length >= 2 && csvParsed.data.length > 0) {
        applyParsedDataset(
          fields,
          csvParsed.data,
          "pasted-feedback.csv",
          "paste",
          trimmed
        );
        return;
      }
    }

    // Otherwise treat each line as one feedback item
    const lineRows: RawFeedbackRow[] = lines.map((line) => ({
      feedback_text: line.trim(),
      source: "Pasted Text",
    }));
    applyParsedDataset(
      ["feedback_text", "source"],
      lineRows,
      "pasted-lines.txt",
      "paste",
      trimmed
    );
  }

  async function handleCommitImport() {
    if (!mapping.text || rows.length === 0) {
      setError("Please select which column contains the customer feedback text.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "mapped",
          filename,
          sourceType,
          mapping,
          rows,
          rawFileContent: rawFileContent.slice(0, 500_000),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Import failed.");
      }

      setImports((prev) => [data.importRecord, ...prev]);
      setProjectFeedbackCount(data.totalProjectFeedbackCount);
      setSummary({
        filename,
        totalRows: data.cleaningSummary.totalRows,
        keptRows: data.cleaningSummary.keptRows,
        duplicatesRemoved: data.cleaningSummary.duplicatesRemoved,
        piiMaskedTotal: data.cleaningSummary.piiMaskedTotal,
        totalProjectFeedbackCount: data.totalProjectFeedbackCount,
        storagePath: data.importRecord.storagePath,
      });
      setRows([]);
      setHeaders([]);
      setPasteInput("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoadSampleDataset() {
    setError(null);
    setLoadingSample(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "sample" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to load sample dataset.");
      }

      setImports((prev) => [data.importRecord, ...prev]);
      setProjectFeedbackCount(data.totalProjectFeedbackCount);
      setSummary({
        filename: data.importRecord.filename,
        totalRows: data.cleaningSummary.totalRows,
        keptRows: data.cleaningSummary.keptRows,
        duplicatesRemoved: data.cleaningSummary.duplicatesRemoved,
        piiMaskedTotal: data.cleaningSummary.piiMaskedTotal,
        totalProjectFeedbackCount: data.totalProjectFeedbackCount,
        storagePath: data.importRecord.storagePath,
      });
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load sample dataset."
      );
    } finally {
      setLoadingSample(false);
    }
  }

  return (
    <div className="space-y-6">
      <PipelineStageGraphic activeStep={rows.length > 0 ? "clean" : "ingest"} />

      {/* Low volume warning */}
      {projectFeedbackCount > 0 &&
        projectFeedbackCount < MINIMUM_FEEDBACK_THRESHOLD && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Warning: Fewer than {MINIMUM_FEEDBACK_THRESHOLD} feedback items
                ({projectFeedbackCount} stored)
              </p>
              <p className="mt-0.5 text-amber-800">
                Upload additional feedback rows so theme clustering and SWOT
                evidence have enough statistical coverage.
              </p>
            </div>
          </div>
        )}

      {/* Sample Dataset Banner (Clearly labelled Dummy Data) */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Sample Dataset (DUMMY DATA)
              </h3>
              <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                Dummy Data • 44 Rows
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Includes realistic English, Hinglish, and Hindi feedback plus
              intentional duplicates and sample emails/phones to verify cleaning
              end-to-end.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/sample-csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </a>
          <button
            type="button"
            onClick={handleLoadSampleDataset}
            disabled={loadingSample}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loadingSample ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Import Sample Dataset
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Post-import Cleaning Summary Report */}
      {summary && (
        <div className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Import & Cleaning Complete — {summary.filename}
                </h3>
                <p className="text-xs text-slate-500">
                  {summary.storagePath
                    ? `Raw snapshot stored at: ${summary.storagePath}`
                    : "Cleaned and stored in project feedback database."}
                </p>
              </div>
            </div>
            <Link
              href={`/projects/${project.id}/feedback`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              Inspect Feedback Table
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-3.5">
              <p className="text-[11px] font-medium text-slate-500">
                Raw Rows Read
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {summary.totalRows}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3.5">
              <p className="text-[11px] font-medium text-emerald-700">
                Clean Items Stored
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-900 tabular-nums">
                {summary.keptRows}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3.5">
              <p className="text-[11px] font-medium text-amber-700">
                Duplicates Removed
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-900 tabular-nums">
                {summary.duplicatesRemoved}
              </p>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-3.5">
              <p className="text-[11px] font-medium text-indigo-700">
                Emails & Phones Masked
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-indigo-900 tabular-nums">
                {summary.piiMaskedTotal}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Paste Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab("file")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === "file"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Upload CSV / Excel
            </button>
            <button
              type="button"
              onClick={() => setTab("paste")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === "paste"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Paste Raw Text
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Emails & phone numbers masked before storage</span>
          </div>
        </div>

        {tab === "file" ? (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleFileSelect(file);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragOver
                ? "border-indigo-500 bg-indigo-50/70"
                : "border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50"
            }`}
          >
            <input
              type="file"
              accept=".csv,.xlsx,.xls,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelect(file);
              }}
            />
            {parsing ? (
              <Loader2 className="mb-3 h-9 w-9 animate-spin text-indigo-600" />
            ) : (
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                <UploadCloud className="h-6 w-6" />
              </div>
            )}
            <p className="text-sm font-semibold text-slate-900">
              Drop your CSV or Excel file here, or click to browse
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports UTF-8 Hindi (देवनागरी), Hinglish, and English • .csv,
              .xlsx, .xls
            </p>
          </label>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder={`Paste one feedback item per line, or paste CSV rows with headers...\nExample:\nPayment stuck at checkout, contact me at user@example.com\nApp bahut slow hai weak network pe`}
              className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleParsePastedText}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Parse & Map Columns
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Column Mapping & Live PII-Masked Preview */}
      {rows.length > 0 && (
        <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Column Mapping & Cleaning Preview
                </h3>
                <OriginBadge origin="From data" />
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Loaded <strong>{rows.length}</strong> rows from{" "}
                <span className="font-mono">{filename}</span>. Verify mappings
                before running deduplication and PII redaction.
              </p>
            </div>

            <button
              type="button"
              onClick={handleCommitImport}
              disabled={submitting || !mapping.text}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CopyCheck className="h-4 w-4" />
              )}
              Clean & Import {rows.length} Rows
            </button>
          </div>

          {/* 5 Mapping Dropdowns */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Feedback Text <span className="text-rose-500">*</span>
              </label>
              <select
                value={mapping.text}
                onChange={(e) =>
                  setMapping((m) => ({ ...m, text: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
              >
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            {[
              { key: "date" as const, label: "Date (Optional)" },
              { key: "rating" as const, label: "Rating (Optional)" },
              { key: "source" as const, label: "Source (Optional)" },
              {
                key: "userSegment" as const,
                label: "User Segment (Optional)",
              },
            ].map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {field.label}
                </label>
                <select
                  value={mapping[field.key] ?? ""}
                  onChange={(e) =>
                    setMapping((m) => ({
                      ...m,
                      [field.key]: e.target.value || undefined,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900"
                >
                  <option value="">— Skip —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Preview of first cleaned rows */}
          {previewResult && (
            <div className="mt-6">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Live Cleaning Preview (first {Math.min(15, rows.length)} rows)
                </p>
                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                  <span>
                    Duplicates in preview:{" "}
                    <strong className="text-amber-700">
                      {previewResult.duplicatesRemoved}
                    </strong>
                  </span>
                  <span>
                    PII masked in preview:{" "}
                    <strong className="text-indigo-700">
                      {previewResult.piiMaskedTotal}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Cleaned Text (PII Masked)</th>
                      <th className="px-3.5 py-2.5">Language</th>
                      <th className="px-3.5 py-2.5">Rating</th>
                      <th className="px-3.5 py-2.5">Source</th>
                      <th className="px-3.5 py-2.5">Segment</th>
                      <th className="px-3.5 py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {previewResult.items.slice(0, 6).map((item, idx) => (
                      <tr key={idx}>
                        <td className="max-w-md px-3.5 py-2.5 text-slate-800">
                          <p className="line-clamp-2">{item.cleanedText}</p>
                          {item.piiMaskedCount > 0 && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                              <ShieldCheck className="h-3 w-3" />
                              {item.piiMaskedCount} PII masked (
                              {item.piiTypes.join(", ")})
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                            <Languages className="h-3 w-3" />
                            {item.languageHint}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono tabular-nums text-slate-700">
                          {item.rating ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600">
                          {item.source ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600">
                          {item.userSegment ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-slate-500">
                          {item.feedbackDate ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Import History */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Import History</h3>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {imports.length} batch{imports.length === 1 ? "" : "es"}
          </span>
        </div>

        {imports.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No feedback batches imported yet. Upload a CSV/Excel file, paste
            feedback, or click <strong>Import Sample Dataset</strong> above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">File / Source</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Raw Rows</th>
                  <th className="px-3 py-2.5">Kept</th>
                  <th className="px-3 py-2.5">Duplicates Removed</th>
                  <th className="px-3 py-2.5">PII Masked</th>
                  <th className="py-2.5 pl-3">Imported At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {imports.map((imp) => (
                  <tr key={imp.id} className="text-slate-700">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {imp.filename}
                    </td>
                    <td className="px-3 py-2.5 uppercase font-mono text-[10px]">
                      {imp.sourceType}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      {imp.totalRows}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-emerald-700 tabular-nums">
                      {imp.keptRows}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-amber-700 tabular-nums">
                      {imp.duplicatesRemoved}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-indigo-700 tabular-nums">
                      {imp.piiMaskedCount}
                    </td>
                    <td className="py-2.5 pl-3 font-mono text-[11px] text-slate-500">
                      {new Date(imp.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
