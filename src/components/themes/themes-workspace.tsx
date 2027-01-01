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
  CartesianGrid,
  Cell,
} from "recharts";
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Pencil,
  GitMerge,
  Split,
  Plus,
  ShieldCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  Lock,
  Loader2,
  RotateCcw,
  Trash2,
  Quote,
  X,
  ArrowLeft,
  Users,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import type {
  AnalysisRun,
  FeedbackItem,
  Project,
  Theme,
  ThemeSentiment,
  ThemeSeverity,
  ThemeTrend,
} from "@/lib/types";

const SENTIMENT_STYLES: Record<ThemeSentiment, string> = {
  positive: "bg-emerald-50 text-emerald-800 border-emerald-200",
  negative: "bg-rose-50 text-rose-800 border-rose-200",
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  mixed: "bg-amber-50 text-amber-800 border-amber-200",
};

const SENTIMENT_BAR_COLORS: Record<ThemeSentiment, string> = {
  positive: "#10b981",
  negative: "#e11d48",
  neutral: "#64748b",
  mixed: "#f59e0b",
};

const SEVERITY_STYLES: Record<ThemeSeverity, string> = {
  critical: "bg-rose-600 text-white",
  high: "bg-orange-500 text-white",
  medium: "bg-amber-100 text-amber-900",
  low: "bg-slate-100 text-slate-700",
};

function TrendBadge({ trend }: { trend: ThemeTrend }) {
  if (trend === "rising") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
        <TrendingUp className="h-3 w-3" />
        Rising
      </span>
    );
  }
  if (trend === "falling") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
        <TrendingDown className="h-3 w-3" />
        Falling
      </span>
    );
  }
  if (trend === "stable") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
        <Minus className="h-3 w-3" />
        Stable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
      Not enough data
    </span>
  );
}

export function ThemesWorkspace({
  project,
  initialThemes,
  initialRuns,
  feedbackItems,
}: {
  project: Project;
  initialThemes: Theme[];
  initialRuns: AnalysisRun[];
  feedbackItems: FeedbackItem[];
}) {
  const router = useRouter();
  const [themes, setThemes] = useState<Theme[]>(initialThemes);
  const [runs, setRuns] = useState<AnalysisRun[]>(initialRuns);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [selectedIdsForMerge, setSelectedIdsForMerge] = useState<string[]>([]);
  const [focusedThemeId, setFocusedThemeId] = useState<string | null>(null);

  // Edit / Rename modal
  const [editingTheme, setEditingTheme] = useState<Theme | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSeverity, setEditSeverity] = useState<ThemeSeverity>("medium");

  // Merge modal
  const [showMergeModal, setShowMergeModal] = useState(false);
  const [mergeName, setMergeName] = useState("");
  const [mergeDesc, setMergeDesc] = useState("");

  // Split modal
  const [splittingTheme, setSplittingTheme] = useState<Theme | null>(null);
  const [splitAName, setSplitAName] = useState("");
  const [splitADesc, setSplitADesc] = useState("");
  const [splitBName, setSplitBName] = useState("");
  const [splitBDesc, setSplitBDesc] = useState("");
  const [splitAFeedbackIds, setSplitAFeedbackIds] = useState<string[]>([]);

  // Manual theme modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newSeverity, setNewSeverity] = useState<ThemeSeverity>("medium");
  const [newFeedbackIds, setNewFeedbackIds] = useState<string[]>([]);

  // Inspect feedback quote modal
  const [inspectFeedback, setInspectFeedback] = useState<FeedbackItem | null>(
    null
  );

  const feedbackById = useMemo(
    () => new Map(feedbackItems.map((f) => [f.id, f])),
    [feedbackItems]
  );

  const latestRun = runs[0] ?? null;
  const approvedThemesCount = themes.filter(
    (t) => t.status === "approved"
  ).length;
  const totalVerifiedQuotes = themes.reduce(
    (sum, t) => sum + t.verifiedQuotes.length,
    0
  );

  const chartData = useMemo(
    () =>
      themes
        .filter((t) => t.status !== "rejected")
        .slice(0, 10)
        .map((t) => ({
          id: t.id,
          name: t.name.length > 28 ? `${t.name.slice(0, 28)}…` : t.name,
          fullName: t.name,
          mentions: t.mentionCount,
          percentage: t.percentage,
          sentiment: t.sentiment,
        })),
    [themes]
  );

  // Enforce SWOT approval gate before Themes
  if (!project.swotApprovedAt) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <div className="rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Approve SWOT First to Unlock Themes
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Per VoC Copilot&apos;s workflow policy, review and approve your
            SWOT matrix before clustering themes and pain points.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href={`/projects/${project.id}/swot`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Review & Approve SWOT
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleGenerate(resumeRunId?: string) {
    setError(null);
    setInfoMsg(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/themes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate", resumeRunId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Theme generation failed.");
      setThemes(data.themes);
      setRuns((prev) => [data.run, ...prev.filter((r) => r.id !== data.run.id)]);
      setInfoMsg(
        `Clustered ${data.themes.length} themes (${data.rejectedQuotesCount} unverified quotes rejected in code).`
      );
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to cluster themes."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleStatusChange(
    themeId: string,
    status: Theme["status"]
  ) {
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/themes/${themeId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      setThemes((prev) =>
        prev.map((t) => (t.id === themeId ? data.theme : t))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update theme.");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTheme) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/themes/${editingTheme.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: editName,
            description: editDesc,
            severity: editSeverity,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update theme.");
      setThemes((prev) =>
        prev.map((t) => (t.id === editingTheme.id ? data.theme : t))
      );
      setEditingTheme(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Edit failed.");
    }
  }

  async function handleMergeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/themes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "merge",
          themeIds: selectedIdsForMerge,
          mergedName: mergeName,
          mergedDescription: mergeDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Merge failed.");
      setThemes((prev) => [
        data.theme,
        ...prev.filter((t) => !selectedIdsForMerge.includes(t.id)),
      ]);
      setSelectedIdsForMerge([]);
      setShowMergeModal(false);
      setInfoMsg("Themes merged and all metrics recalculated from linked data.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed.");
    }
  }

  async function handleSplitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!splittingTheme) return;
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/themes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "split",
          themeId: splittingTheme.id,
          groupAName: splitAName,
          groupADescription: splitADesc,
          groupAFeedbackIds: splitAFeedbackIds,
          groupBName: splitBName,
          groupBDescription: splitBDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Split failed.");
      setThemes((prev) => [
        data.themeA,
        data.themeB,
        ...prev.filter((t) => t.id !== splittingTheme.id),
      ]);
      setSplittingTheme(null);
      setInfoMsg("Theme split into two clusters with recalculated metrics.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Split failed.");
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/themes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_manual",
          name: newName,
          description: newDesc,
          severity: newSeverity,
          feedbackIds: newFeedbackIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Create failed.");
      setThemes((prev) => [data.theme, ...prev]);
      setShowAddModal(false);
      setNewName("");
      setNewDesc("");
      setNewFeedbackIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  async function handleDelete(themeId: string) {
    try {
      const res = await fetch(
        `/api/projects/${project.id}/themes/${themeId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed.");
      setThemes((prev) => prev.filter((t) => t.id !== themeId));
      setSelectedIdsForMerge((prev) => prev.filter((id) => id !== themeId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function openMergeDialog() {
    const selected = themes.filter((t) => selectedIdsForMerge.includes(t.id));
    setMergeName(selected.map((t) => t.name).join(" + ").slice(0, 120));
    setMergeDesc(selected.map((t) => t.description).join(" ").slice(0, 450));
    setShowMergeModal(true);
  }

  function openSplitDialog(theme: Theme) {
    setSplittingTheme(theme);
    const half = Math.max(1, Math.floor(theme.verifiedQuotes.length / 2));
    setSplitAName(`${theme.name} — Part A`);
    setSplitADesc(theme.description);
    setSplitBName(`${theme.name} — Part B`);
    setSplitBDesc(theme.description);
    setSplitAFeedbackIds(
      theme.verifiedQuotes.slice(0, half).map((q) => q.feedbackId)
    );
  }

  const displayedThemes = focusedThemeId
    ? themes.filter((t) => t.id === focusedThemeId)
    : themes;

  return (
    <div className="space-y-6">
      {/* Top Action Strip + Bar Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Theme Clustering Controls
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Groups feedback in batches of 20. Counts, percentages, affected
              segments, and trends are calculated strictly in code.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Total Themes</p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                {themes.length}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-3">
              <p className="text-[11px] text-emerald-700">Approved</p>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-900 tabular-nums">
                {approvedThemesCount}
              </p>
            </div>
            <div className="rounded-2xl bg-indigo-50 p-3">
              <p className="text-[11px] text-indigo-700">Verified Quotes</p>
              <p className="mt-1 font-mono text-xl font-bold text-indigo-900 tabular-nums">
                {totalVerifiedQuotes}
              </p>
            </div>
            <div className="rounded-2xl bg-sky-50 p-3">
              <p className="text-[11px] text-sky-700">Quote Validity</p>
              <p className="mt-1 font-mono text-xl font-bold text-sky-900 tabular-nums">
                100%
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={generating || feedbackItems.length === 0}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {themes.length > 0 ? "Re-cluster Themes" : "Cluster Themes"}
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Theme
            </button>
          </div>

          {latestRun && (
            <p className="mt-3 text-[11px] text-slate-500">
              Engine: <span className="font-mono">{latestRun.providerName}</span>{" "}
              • {latestRun.completedBatches}/{latestRun.totalBatches} batches
            </p>
          )}
        </div>

        {/* Top Themes Recharts Bar Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Top Themes by Mention Count
              </h3>
              <p className="text-[11px] text-slate-500">
                Colored by sentiment • Click a bar to inspect that theme
              </p>
            </div>
            <div className="flex items-center gap-2">
              {focusedThemeId && (
                <button
                  type="button"
                  onClick={() => setFocusedThemeId(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Show All Themes
                </button>
              )}
              <OriginBadge origin="From data" />
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Cluster themes to render frequency & sentiment chart.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={175}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val, _name, props) => [
                      `${val} mentions (${props.payload.percentage}%)`,
                      props.payload.fullName,
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="mentions"
                    radius={[0, 8, 8, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.id) {
                        setFocusedThemeId((prev) =>
                          prev === entry.id ? null : String(entry.id)
                        );
                      }
                    }}
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={SENTIMENT_BAR_COLORS[entry.sentiment]}
                        opacity={
                          !focusedThemeId || focusedThemeId === entry.id
                            ? 1
                            : 0.35
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Merge Toolbar */}
      {selectedIdsForMerge.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs">
          <span className="font-semibold text-indigo-950">
            {selectedIdsForMerge.length} theme
            {selectedIdsForMerge.length === 1 ? "" : "s"} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIdsForMerge([])}
              className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-medium text-indigo-800"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={selectedIdsForMerge.length < 2}
              onClick={openMergeDialog}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <GitMerge className="h-3.5 w-3.5" />
              Merge Selected ({selectedIdsForMerge.length})
            </button>
          </div>
        </div>
      )}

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

      {/* Themes List */}
      {displayedThemes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <Sparkles className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h3 className="text-lg font-bold text-slate-900">
            No themes clustered yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
            Click <strong>Cluster Themes</strong> above to group your feedback
            with verified quotes in original English, Hindi, and Hinglish.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedThemes.map((theme) => {
            const isSelected = selectedIdsForMerge.includes(theme.id);
            return (
              <div
                key={theme.id}
                className={`rounded-3xl border bg-white p-6 shadow-xs transition ${
                  theme.status === "approved"
                    ? "border-emerald-200"
                    : theme.status === "rejected"
                      ? "border-slate-200 opacity-55"
                      : isSelected
                        ? "border-indigo-400 ring-2 ring-indigo-500/20"
                        : "border-slate-200"
                }`}
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-start">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        setSelectedIdsForMerge((prev) =>
                          e.target.checked
                            ? [...prev, theme.id]
                            : prev.filter((id) => id !== theme.id)
                        );
                      }}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                      title="Select to merge"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {theme.name}
                        </h3>
                        <OriginBadge origin={theme.originLabel} />
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            theme.status === "approved"
                              ? "bg-emerald-600 text-white"
                              : theme.status === "rejected"
                                ? "bg-slate-400 text-white"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {theme.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {theme.description}
                      </p>
                    </div>
                  </div>

                  {/* Human Review & Merge/Split/Rename Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(theme.id, "approved")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        theme.status === "approved"
                          ? "bg-emerald-600 text-white"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(theme.id, "rejected")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        theme.status === "rejected"
                          ? "bg-slate-600 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTheme(theme);
                        setEditName(theme.name);
                        setEditDesc(theme.description);
                        setEditSeverity(theme.severity);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Rename / Edit
                    </button>
                    {theme.verifiedQuotes.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => openSplitDialog(theme)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Split className="h-3.5 w-3.5" />
                        Split
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(theme.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete theme"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Code-Calculated Metrics Grid */}
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Frequency (From data)
                    </p>
                    <p className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {theme.mentionCount} ({theme.percentage}%)
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Sentiment
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${SENTIMENT_STYLES[theme.sentiment]}`}
                    >
                      {theme.sentiment}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Severity ({theme.severityOrigin})
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${SEVERITY_STYLES[theme.severity]}`}
                    >
                      {theme.severity}
                    </span>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">
                      Trend (From data)
                    </p>
                    <div className="mt-1">
                      <TrendBadge trend={theme.trend} />
                    </div>
                  </div>

                  <div className="col-span-2 rounded-2xl bg-slate-50 p-3 sm:col-span-1">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500">
                      <Users className="h-3 w-3" /> Segments (From data)
                    </p>
                    <p className="mt-1 truncate text-xs font-medium text-slate-800">
                      {theme.affectedSegments.length > 0
                        ? theme.affectedSegments.join(", ")
                        : "Not enough data"}
                    </p>
                  </div>
                </div>

                {/* Verified Representative Quotes */}
                <div className="mt-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Representative Verified Quotes ({theme.verifiedQuotes.length}
                    )
                  </p>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    {theme.verifiedQuotes.map((ev) => {
                      const fullItem = feedbackById.get(ev.feedbackId);
                      return (
                        <button
                          key={ev.feedbackId}
                          type="button"
                          onClick={() =>
                            fullItem && setInspectFeedback(fullItem)
                          }
                          className="flex items-start gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 text-left text-xs transition hover:border-indigo-200 hover:bg-indigo-50/30"
                        >
                          <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-indigo-700">
                                {ev.feedbackCode}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                                <ShieldCheck className="h-3 w-3" />
                                Verified
                              </span>
                              {ev.languageHint && (
                                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] capitalize text-slate-500">
                                  {ev.languageHint}
                                </span>
                              )}
                              {ev.userSegment && (
                                <span className="text-[10px] text-slate-500">
                                  • {ev.userSegment}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 leading-relaxed text-slate-800">
                              &ldquo;{ev.quote}&rdquo;
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rename / Edit Modal */}
      {editingTheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Rename / Edit Theme
              </h3>
              <button
                type="button"
                onClick={() => setEditingTheme(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Theme Name
                </label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Severity
                </label>
                <select
                  value={editSeverity}
                  onChange={(e) =>
                    setEditSeverity(e.target.value as ThemeSeverity)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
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
                onClick={() => setEditingTheme(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Theme
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Merge Modal */}
      {showMergeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleMergeSubmit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Merge {selectedIdsForMerge.length} Themes
              </h3>
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Merged Theme Name
                </label>
                <input
                  required
                  value={mergeName}
                  onChange={(e) => setMergeName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Merged Description
                </label>
                <textarea
                  required
                  rows={3}
                  value={mergeDesc}
                  onChange={(e) => setMergeDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMergeModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Merge & Recalculate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Split Modal */}
      {splittingTheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSplitSubmit}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Split Theme: {splittingTheme.name}
              </h3>
              <button
                type="button"
                onClick={() => setSplittingTheme(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5">
                <p className="text-xs font-bold text-indigo-900">
                  Theme A ({splitAFeedbackIds.length} checked items)
                </p>
                <input
                  required
                  value={splitAName}
                  onChange={(e) => setSplitAName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <textarea
                  required
                  rows={2}
                  value={splitADesc}
                  onChange={(e) => setSplitADesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <p className="text-xs font-bold text-emerald-900">
                  Theme B (
                  {splittingTheme.verifiedQuotes.length -
                    splitAFeedbackIds.length}{" "}
                  remaining items)
                </p>
                <input
                  required
                  value={splitBName}
                  onChange={(e) => setSplitBName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
                <textarea
                  required
                  rows={2}
                  value={splitBDesc}
                  onChange={(e) => setSplitBDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Check items to move into Theme A (unchecked items stay in Theme
                B):
              </p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 p-3">
                {splittingTheme.verifiedQuotes.map((q) => {
                  const inA = splitAFeedbackIds.includes(q.feedbackId);
                  return (
                    <label
                      key={q.feedbackId}
                      className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={inA}
                        onChange={(e) => {
                          setSplitAFeedbackIds((prev) =>
                            e.target.checked
                              ? [...prev, q.feedbackId]
                              : prev.filter((id) => id !== q.feedbackId)
                          );
                        }}
                        className="mt-0.5"
                      />
                      <span>
                        <strong className="font-mono text-indigo-700">
                          {q.feedbackCode}
                        </strong>
                        : {q.quote}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSplittingTheme(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  splitAFeedbackIds.length === 0 ||
                  splitAFeedbackIds.length ===
                    splittingTheme.verifiedQuotes.length
                }
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Split & Recalculate
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Theme Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateManual}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Add Manual Theme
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
                  Theme Name
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Severity
                </label>
                <select
                  value={newSeverity}
                  onChange={(e) =>
                    setNewSeverity(e.target.value as ThemeSeverity)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  required
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Link Evidence Feedback Items
                </label>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5">
                  {feedbackItems.slice(0, 30).map((f) => (
                    <label
                      key={f.id}
                      className="flex cursor-pointer items-start gap-2 rounded p-1 text-[11px] hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={newFeedbackIds.includes(f.id)}
                        onChange={(e) => {
                          setNewFeedbackIds((prev) =>
                            e.target.checked
                              ? [...prev, f.id]
                              : prev.filter((id) => id !== f.id)
                          );
                        }}
                      />
                      <span className="line-clamp-1">
                        <strong className="font-mono text-indigo-700">
                          {f.feedbackCode}
                        </strong>{" "}
                        {f.cleanedText}
                      </span>
                    </label>
                  ))}
                </div>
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
                Create Theme
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback Detail Modal */}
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
