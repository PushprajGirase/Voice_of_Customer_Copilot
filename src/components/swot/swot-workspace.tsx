"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Pencil,
  Plus,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Loader2,
  RotateCcw,
  Trash2,
  Quote,
  X,
  LockOpen,
  HelpCircle,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import type {
  AnalysisRun,
  FeedbackItem,
  Project,
  SwotConfidence,
  SwotPoint,
  SwotQuadrant,
} from "@/lib/types";

const QUADRANT_META: Array<{
  id: SwotQuadrant;
  title: string;
  subtitle: string;
  border: string;
  headerBg: string;
  accent: string;
  barColor: string;
}> = [
  {
    id: "strength",
    title: "Strengths",
    subtitle: "Internal wins backed by customer praise",
    border: "border-emerald-200",
    headerBg: "bg-emerald-50/90",
    accent: "text-emerald-800",
    barColor: "#10b981",
  },
  {
    id: "weakness",
    title: "Weaknesses",
    subtitle: "Internal friction & failure points from feedback",
    border: "border-rose-200",
    headerBg: "bg-rose-50/90",
    accent: "text-rose-800",
    barColor: "#e11d48",
  },
  {
    id: "opportunity",
    title: "Opportunities",
    subtitle: "Expansion bets & unmet segment requests",
    border: "border-sky-200",
    headerBg: "bg-sky-50/90",
    accent: "text-sky-800",
    barColor: "#0ea5e9",
  },
  {
    id: "threat",
    title: "Threats",
    subtitle: "Competitive switching & trust risks",
    border: "border-amber-200",
    headerBg: "bg-amber-50/90",
    accent: "text-amber-800",
    barColor: "#f59e0b",
  },
];

const CONFIDENCE_STYLES: Record<SwotConfidence, string> = {
  high: "bg-emerald-100 text-emerald-800 border-emerald-200",
  medium: "bg-sky-100 text-sky-800 border-sky-200",
  low: "bg-amber-100 text-amber-800 border-amber-200",
  not_enough_data: "bg-slate-100 text-slate-600 border-slate-200",
};

const CONFIDENCE_LABELS: Record<SwotConfidence, string> = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
  not_enough_data: "Not enough data",
};

export function SwotWorkspace({
  project: initialProject,
  initialPoints,
  initialRuns,
  feedbackItems,
}: {
  project: Project;
  initialPoints: SwotPoint[];
  initialRuns: AnalysisRun[];
  feedbackItems: FeedbackItem[];
}) {
  const router = useRouter();
  const [project, setProject] = useState<Project>(initialProject);
  const [points, setPoints] = useState<SwotPoint[]>(initialPoints);
  const [runs, setRuns] = useState<AnalysisRun[]>(initialRuns);
  const [generating, setGenerating] = useState(false);
  const [approvingGate, setApprovingGate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Modals
  const [editingPoint, setEditingPoint] = useState<SwotPoint | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editQuadrant, setEditQuadrant] = useState<SwotQuadrant>("strength");
  const [editConfidence, setEditConfidence] =
    useState<SwotConfidence>("medium");

  const [showAddModal, setShowAddModal] = useState(false);
  const [newQuadrant, setNewQuadrant] = useState<SwotQuadrant>("strength");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCodes, setNewCodes] = useState("");

  const [inspectFeedback, setInspectFeedback] = useState<FeedbackItem | null>(
    null
  );

  const hasMarketContext = Boolean(
    project.competitors?.trim() || project.marketNotes?.trim()
  );
  const latestRun = runs[0] ?? null;
  const approvedCount = points.filter((p) => p.status === "approved").length;
  const pendingCount = points.filter((p) => p.status === "pending").length;

  const feedbackById = useMemo(
    () => new Map(feedbackItems.map((f) => [f.id, f])),
    [feedbackItems]
  );

  const chartData = useMemo(
    () =>
      QUADRANT_META.map((q) => ({
        name: q.title,
        count: points.filter(
          (p) => p.quadrant === q.id && p.status !== "rejected"
        ).length,
        color: q.barColor,
      })),
    [points]
  );

  async function handleGenerate(resumeRunId?: string) {
    setError(null);
    setInfoMsg(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/swot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", resumeRunId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to generate SWOT.");
      }
      setPoints(data.points);
      setRuns((prev) => [data.run, ...prev.filter((r) => r.id !== data.run.id)]);
      setInfoMsg(
        `SWOT generated (${data.points.length} points, ${data.rejectedQuotesCount} unverified quotes rejected by code verification).`
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "SWOT generation failed."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleStatusChange(
    pointId: string,
    status: SwotPoint["status"]
  ) {
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/swot/${pointId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      setPoints((prev) =>
        prev.map((p) => (p.id === pointId ? data.point : p))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status.");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPoint) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/swot/${editingPoint.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle,
            description: editDesc,
            quadrant: editQuadrant,
            confidence: editConfidence,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save edit.");
      setPoints((prev) =>
        prev.map((p) => (p.id === editingPoint.id ? data.point : p))
      );
      setEditingPoint(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to edit point.");
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const codes = newCodes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const res = await fetch(`/api/projects/${project.id}/swot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_manual",
          quadrant: newQuadrant,
          title: newTitle,
          description: newDesc,
          feedbackCodes: codes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create SWOT point.");
      setPoints((prev) => [data.point, ...prev]);
      setShowAddModal(false);
      setNewTitle("");
      setNewDesc("");
      setNewCodes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  async function handleDelete(pointId: string) {
    try {
      const res = await fetch(
        `/api/projects/${project.id}/swot/${pointId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed.");
      setPoints((prev) => prev.filter((p) => p.id !== pointId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  async function handleApproveGate(approved: boolean) {
    setError(null);
    setApprovingGate(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/swot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_gate", approved }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Approval update failed.");
      setProject((p) => ({ ...p, swotApprovedAt: data.swotApprovedAt }));
      if (approved) {
        router.push(`/projects/${project.id}/themes`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed.");
    } finally {
      setApprovingGate(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* SWOT Approval Gate Banner */}
      <div
        className={`flex flex-col justify-between gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center ${
          project.swotApprovedAt
            ? "border-emerald-200 bg-emerald-50/80"
            : "border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-sky-50"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              project.swotApprovedAt
                ? "bg-emerald-600 text-white"
                : "bg-indigo-600 text-white"
            }`}
          >
            {project.swotApprovedAt ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <LockOpen className="h-5 w-5" />
            )}
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {project.swotApprovedAt
                ? "SWOT Approved — Themes Step Unlocked"
                : "SWOT Review Gate (Required Before Themes)"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {project.swotApprovedAt
                ? `Approved on ${new Date(project.swotApprovedAt).toLocaleString()}. You can continue reviewing or proceed to Themes & Pain Points.`
                : "Review, edit, approve, or reject SWOT points below. Approve at least one point and confirm the SWOT to unlock Themes."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {project.swotApprovedAt ? (
            <>
              <button
                type="button"
                onClick={() => handleApproveGate(false)}
                disabled={approvingGate}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reopen Review
              </button>
              <Link
                href={`/projects/${project.id}/themes`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
              >
                Proceed to Themes
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleApproveGate(true)}
              disabled={approvingGate || approvedCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {approvingGate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Approve SWOT & Unlock Themes ({approvedCount} approved)
            </button>
          )}
        </div>
      </div>

      {/* Competitor / Market Notes Guardrail */}
      {!hasMarketContext && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                No competitor or market notes supplied
              </p>
              <p className="text-amber-800">
                Opportunities and Threats will be marked as{" "}
                <strong>AI hypotheses to validate</strong> until you add
                competitor or market context in Project Setup.
              </p>
            </div>
          </div>
          <Link
            href={`/projects/${project.id}/setup`}
            className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Add Market Notes
          </Link>
        </div>
      )}

      {/* Action Controls + Chart Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Evidence-Backed SWOT Generator
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Processes {feedbackItems.length} cleaned feedback items in
                batches of 20. Every quote is code-verified against exact source
                text.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Manual Point
              </button>
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={generating || feedbackItems.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {points.length > 0 ? "Re-run SWOT Analysis" : "Generate SWOT"}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Total Points</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {points.length}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-[11px] text-emerald-700">Approved</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-900 tabular-nums">
                {approvedCount}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3">
              <p className="text-[11px] text-amber-700">Pending Review</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-900 tabular-nums">
                {pendingCount}
              </p>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-3">
              <p className="text-[11px] text-indigo-700">Batch Progress</p>
              <p className="mt-1 font-mono text-sm font-bold text-indigo-900 tabular-nums">
                {latestRun
                  ? `${latestRun.completedBatches}/${latestRun.totalBatches} (${latestRun.status})`
                  : "Not run"}
              </p>
            </div>
          </div>

          {latestRun && (
            <p className="mt-3 text-[11px] text-slate-500">
              Engine: <span className="font-mono">{latestRun.providerName}</span>{" "}
              • Prompt:{" "}
              <span className="font-mono">{latestRun.promptVersion}</span>
            </p>
          )}
        </div>

        {/* Mini Quadrant Distribution Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              SWOT Distribution
            </h3>
            <OriginBadge origin="From data" />
          </div>
          <div className="h-36">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
              >
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e2e8f0",
                    fontSize: "11px",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span>{error}</span>
          {latestRun?.status === "failed" && (
            <button
              type="button"
              onClick={() => handleGenerate(latestRun.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Failed Batch (Resume)
            </button>
          )}
        </div>
      )}

      {infoMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Empty State */}
      {points.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <Sparkles className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h3 className="text-lg font-bold text-slate-900">
            Ready to generate your SWOT 2×2 matrix
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
            Click <strong>Generate SWOT</strong> to analyze your{" "}
            {feedbackItems.length} cleaned feedback items and link every point
            to code-verified customer quotes.
          </p>
        </div>
      ) : (
        /* 2x2 SWOT Matrix Grid */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {QUADRANT_META.map((quad) => {
            const quadPoints = points.filter((p) => p.quadrant === quad.id);
            return (
              <section
                key={quad.id}
                className={`flex flex-col rounded-3xl border bg-white shadow-xs ${quad.border}`}
              >
                <div
                  className={`flex items-center justify-between rounded-t-3xl border-b px-5 py-4 ${quad.border} ${quad.headerBg}`}
                >
                  <div>
                    <h3 className={`text-base font-bold ${quad.accent}`}>
                      {quad.title}
                    </h3>
                    <p className="text-xs text-slate-600">{quad.subtitle}</p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-800 shadow-2xs tabular-nums">
                    {quadPoints.length}
                  </span>
                </div>

                <div className="space-y-4 p-5">
                  {quadPoints.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                      Not enough data for this quadrant yet.
                    </p>
                  ) : (
                    quadPoints.map((point) => (
                      <div
                        key={point.id}
                        className={`rounded-2xl border p-4 transition ${
                          point.status === "approved"
                            ? "border-emerald-200 bg-emerald-50/30"
                            : point.status === "rejected"
                              ? "border-slate-200 bg-slate-50 opacity-55"
                              : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <OriginBadge origin={point.originLabel} />
                            {point.isHypothesis && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                <HelpCircle className="h-3 w-3" />
                                AI hypothesis to validate
                              </span>
                            )}
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${CONFIDENCE_STYLES[point.confidence]}`}
                            >
                              {CONFIDENCE_LABELS[point.confidence]}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 tabular-nums">
                              {point.mentionCount} mentions (From data)
                            </span>
                          </div>

                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              point.status === "approved"
                                ? "bg-emerald-600 text-white"
                                : point.status === "rejected"
                                  ? "bg-slate-400 text-white"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {point.status}
                          </span>
                        </div>

                        <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                          {point.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {point.description}
                        </p>

                        {/* Verified Quotes */}
                        <div className="mt-3 space-y-1.5">
                          {point.evidence.length === 0 ? (
                            <p className="text-[11px] italic text-slate-400">
                              Not enough data — no direct feedback quotes linked.
                            </p>
                          ) : (
                            point.evidence.slice(0, 3).map((ev) => {
                              const fullItem = feedbackById.get(ev.feedbackId);
                              return (
                                <button
                                  key={ev.feedbackId}
                                  type="button"
                                  onClick={() =>
                                    fullItem && setInspectFeedback(fullItem)
                                  }
                                  className="flex w-full items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-left text-[11px] transition hover:border-indigo-200 hover:bg-indigo-50/40"
                                >
                                  <Quote className="mt-0.5 h-3 w-3 shrink-0 text-indigo-500" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-indigo-700">
                                        {ev.feedbackCode}
                                      </span>
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                                        <ShieldCheck className="h-3 w-3" />
                                        Verified quote
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-slate-700">
                                      &ldquo;{ev.quote}&rdquo;
                                    </p>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>

                        {/* Human Review Actions */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(point.id, "approved")
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                point.status === "approved"
                                  ? "bg-emerald-600 text-white"
                                  : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(point.id, "rejected")
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                point.status === "rejected"
                                  ? "bg-slate-600 text-white"
                                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPoint(point);
                                setEditTitle(point.title);
                                setEditDesc(point.description);
                                setEditQuadrant(point.quadrant);
                                setEditConfidence(point.confidence);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(point.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete SWOT point"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Edit SWOT Modal */}
      {editingPoint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Edit SWOT Point
              </h3>
              <button
                type="button"
                onClick={() => setEditingPoint(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Quadrant
                  </label>
                  <select
                    value={editQuadrant}
                    onChange={(e) =>
                      setEditQuadrant(e.target.value as SwotQuadrant)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="strength">Strength</option>
                    <option value="weakness">Weakness</option>
                    <option value="opportunity">Opportunity</option>
                    <option value="threat">Threat</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Confidence
                  </label>
                  <select
                    value={editConfidence}
                    onChange={(e) =>
                      setEditConfidence(e.target.value as SwotConfidence)
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                    <option value="not_enough_data">Not enough data</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingPoint(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Manual SWOT Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateManual}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Add Manual SWOT Point
                </h3>
                <OriginBadge origin="Entered by user" />
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quadrant
                </label>
                <select
                  value={newQuadrant}
                  onChange={(e) =>
                    setNewQuadrant(e.target.value as SwotQuadrant)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="strength">Strength</option>
                  <option value="weakness">Weakness</option>
                  <option value="opportunity">Opportunity</option>
                  <option value="threat">Threat</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., High UPI Lite repeat usage among commuters"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link Feedback IDs (Optional, comma-separated e.g. FB-001, FB-014)
                </label>
                <input
                  value={newCodes}
                  onChange={(e) => setNewCodes(e.target.value)}
                  placeholder="FB-001, FB-014"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Add SWOT Point
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback Evidence Modal */}
      {inspectFeedback && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                  {inspectFeedback.feedbackCode}
                </span>
                <OriginBadge origin="From data" />
              </div>
              <button
                type="button"
                onClick={() => setInspectFeedback(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900">
              {inspectFeedback.cleanedText}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
              <span>Source: {inspectFeedback.source ?? "—"}</span>
              <span>Segment: {inspectFeedback.userSegment ?? "—"}</span>
              <span>Rating: {inspectFeedback.rating ?? "—"}</span>
              <span>Date: {inspectFeedback.feedbackDate ?? "—"}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
