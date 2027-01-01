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
  Plus,
  Calculator,
  ArrowRight,
  Loader2,
  Quote,
  X,
  Trash2,
  Info,
  Save,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import {
  RiceFramework,
  VALID_RICE_IMPACTS,
  type RiceImpactValue,
} from "@/lib/frameworks/rice";
import type {
  FeedbackItem,
  FrameworkScoreRecord,
  Opportunity,
  Project,
  RiceInputsPayload,
} from "@/lib/types";

export function OpportunitiesRiceWorkspace({
  project,
  initialOpportunities,
  initialScores,
  approvedThemesCount,
  feedbackItems,
}: {
  project: Project;
  initialOpportunities: Opportunity[];
  initialScores: FrameworkScoreRecord[];
  approvedThemesCount: number;
  feedbackItems: FeedbackItem[];
}) {
  const router = useRouter();
  const [opportunities, setOpportunities] =
    useState<Opportunity[]>(initialOpportunities);
  const [scores, setScores] = useState<FrameworkScoreRecord[]>(initialScores);
  const [generating, setGenerating] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Local editable RICE draft per opportunity
  const [riceDrafts, setRiceDrafts] = useState<
    Record<string, RiceInputsPayload>
  >(() => {
    const map: Record<string, RiceInputsPayload> = {};
    for (const s of initialScores) {
      map[s.opportunityId] = s.inputs as RiceInputsPayload;
    }
    return map;
  });

  // Modals
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editProblem, setEditProblem] = useState("");
  const [editSolution, setEditSolution] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newProblem, setNewProblem] = useState("");
  const [newSolution, setNewSolution] = useState("");
  const [newSegment, setNewSegment] = useState("");

  const [inspectFeedback, setInspectFeedback] = useState<FeedbackItem | null>(
    null
  );

  const feedbackById = useMemo(
    () => new Map(feedbackItems.map((f) => [f.id, f])),
    [feedbackItems]
  );

  const scoreByOppId = useMemo(
    () => new Map(scores.map((s) => [s.opportunityId, s])),
    [scores]
  );

  // Sorted opportunities (scored high-to-low, then unscored)
  const sortedOpportunities = useMemo(() => {
    return [...opportunities].sort((a, b) => {
      const sa = scoreByOppId.get(a.id)?.calculatedScore ?? -1;
      const sb = scoreByOppId.get(b.id)?.calculatedScore ?? -1;
      return sb - sa;
    });
  }, [opportunities, scoreByOppId]);

  const chartData = useMemo(() => {
    return sortedOpportunities
      .filter((o) => o.status !== "rejected")
      .map((o) => {
        const sc = scoreByOppId.get(o.id);
        return {
          id: o.id,
          name: o.title.length > 26 ? `${o.title.slice(0, 26)}…` : o.title,
          fullTitle: o.title,
          score: sc?.calculatedScore ?? 0,
          hasScore: sc?.calculatedScore !== null && sc?.calculatedScore !== undefined,
          status: o.status,
        };
      });
  }, [sortedOpportunities, scoreByOppId]);

  const approvedOppsCount = opportunities.filter(
    (o) => o.status === "approved"
  ).length;
  const scoredCount = scores.filter((s) => s.calculatedScore !== null).length;

  async function handleGenerateFromThemes() {
    setError(null);
    setInfoMsg(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/opportunities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to generate.");
      setOpportunities(data.opportunities);
      setScores(data.scores);
      const nextDrafts: Record<string, RiceInputsPayload> = {};
      for (const s of data.scores as FrameworkScoreRecord[]) {
        nextDrafts[s.opportunityId] = s.inputs as RiceInputsPayload;
      }
      setRiceDrafts(nextDrafts);
      setInfoMsg(
        `Generated ${data.opportunities.length} opportunities from approved themes. Enter Effort (person-months) to compute RICE scores.`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  function updateDraftField<K extends keyof RiceInputsPayload>(
    oppId: string,
    field: K,
    value: RiceInputsPayload[K],
    originField?: keyof RiceInputsPayload
  ) {
    setRiceDrafts((prev) => {
      const current: RiceInputsPayload = prev[oppId] ?? {
        reach: null,
        reachOrigin: "Entered by user",
        impact: null,
        impactOrigin: "Entered by user",
        confidence: null,
        confidenceOrigin: "Entered by user",
        effort: null,
        effortOrigin: "Entered by user",
      };
      return {
        ...prev,
        [oppId]: {
          ...current,
          [field]: value,
          ...(originField ? { [originField]: "Entered by user" } : {}),
        },
      };
    });
  }

  async function handleSaveRice(oppId: string, customPayload?: RiceInputsPayload) {
    const payload = customPayload ?? riceDrafts[oppId];
    if (!payload) return;
    setError(null);
    setSavingId(oppId);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/opportunities/${oppId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rice: payload }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save RICE score.");
      if (data.score) {
        setScores((prev) => {
          const exists = prev.some((s) => s.opportunityId === oppId);
          return exists
            ? prev.map((s) => (s.opportunityId === oppId ? data.score : s))
            : [...prev, data.score];
        });
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleFillSampleEffort() {
    setError(null);
    setSavingId("bulk");
    try {
      const sampleEfforts = [1.5, 2, 1, 2.5, 1, 3, 0.5, 1.5];
      for (let i = 0; i < opportunities.length; i++) {
        const opp = opportunities[i];
        const draft = riceDrafts[opp.id] ?? {
          reach: 1000,
          reachOrigin: "AI estimate",
          impact: 1,
          impactOrigin: "AI estimate",
          confidence: 70,
          confidenceOrigin: "AI estimate",
          effort: null,
          effortOrigin: "Entered by user",
        };
        if (draft.effort === null || draft.effort <= 0) {
          const updatedDraft: RiceInputsPayload = {
            ...draft,
            effort: sampleEfforts[i % sampleEfforts.length],
            effortOrigin: "Entered by user",
          };
          setRiceDrafts((prev) => ({ ...prev, [opp.id]: updatedDraft }));
          await handleSaveRice(opp.id, updatedDraft);
        }
      }
      setInfoMsg(
        "Sample person-month effort values applied (marked Entered by user) and RICE scores calculated in code."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleStatusChange(
    oppId: string,
    status: Opportunity["status"]
  ) {
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/opportunities/${oppId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Status update failed.");
      setOpportunities((prev) =>
        prev.map((o) => (o.id === oppId ? data.opportunity : o))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOpp) return;
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/opportunities/${editingOpp.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle,
            problemStatement: editProblem,
            candidateSolution: editSolution,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Edit failed.");
      setOpportunities((prev) =>
        prev.map((o) => (o.id === editingOpp.id ? data.opportunity : o))
      );
      setEditingOpp(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Edit failed.");
    }
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/opportunities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_manual",
          title: newTitle,
          problemStatement: newProblem,
          candidateSolution: newSolution,
          targetSegment: newSegment || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Create failed.");
      setOpportunities((prev) => [data.opportunity, ...prev]);
      setScores((prev) => [...prev, data.score]);
      setRiceDrafts((prev) => ({
        ...prev,
        [data.opportunity.id]: data.score.inputs,
      }));
      setShowAddModal(false);
      setNewTitle("");
      setNewProblem("");
      setNewSolution("");
      setNewSegment("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  async function handleDelete(oppId: string) {
    try {
      const res = await fetch(
        `/api/projects/${project.id}/opportunities/${oppId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed.");
      setOpportunities((prev) => prev.filter((o) => o.id !== oppId));
      setScores((prev) => prev.filter((s) => s.opportunityId !== oppId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action + RICE Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">
                RICE Prioritisation Engine
              </h3>
            </div>
            <p className="mt-1.5 text-xs text-slate-600">
              Formula:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                (Reach × Impact × Confidence%) / Effort
              </code>
            </p>
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5 text-[11px] text-indigo-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
              <span>
                <strong>Mention count is NOT Reach.</strong> Effort
                (person-months) must be entered by you before a RICE score is
                calculated.
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <p className="text-[10px] text-slate-500">Approved Themes</p>
              <p className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {approvedThemesCount}
              </p>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5">
              <p className="text-[10px] text-indigo-700">RICE Scored</p>
              <p className="font-mono text-lg font-bold text-indigo-900 tabular-nums">
                {scoredCount}/{opportunities.length}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5">
              <p className="text-[10px] text-emerald-700">Approved</p>
              <p className="font-mono text-lg font-bold text-emerald-900 tabular-nums">
                {approvedOppsCount}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerateFromThemes}
              disabled={generating || approvedThemesCount === 0}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
            >
              {generating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {opportunities.length > 0
                ? "Regenerate from Themes"
                : "Convert Approved Themes"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Manual
            </button>
          </div>
        </div>

        {/* RICE Ranking Bar Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                RICE Priority Ranking
              </h3>
              <p className="text-[11px] text-slate-500">
                Scores update live as you enter Effort (person-months)
              </p>
            </div>
            <div className="flex items-center gap-2">
              {opportunities.length > 0 && (
                <button
                  type="button"
                  onClick={handleFillSampleEffort}
                  disabled={savingId === "bulk"}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                >
                  Prefill Sample Effort (Dummy Input)
                </button>
              )}
              <OriginBadge origin="From data" />
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-400">
              Convert approved themes to plot RICE rankings.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={170}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val, _n, props) => [
                      props.payload.hasScore
                        ? `RICE Score: ${val}`
                        : "Not enough data (enter Effort)",
                      props.payload.fullTitle,
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="score" radius={[0, 8, 8, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={
                          !entry.hasScore
                            ? "#cbd5e1"
                            : entry.status === "approved"
                              ? "#059669"
                              : "#4f46e5"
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

      {approvedThemesCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>
            No approved themes yet. Approve at least one theme in{" "}
            <strong>Themes & Pain Points</strong> to convert it into
            opportunities.
          </span>
          <Link
            href={`/projects/${project.id}/themes`}
            className="rounded-xl bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Go to Themes
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          {infoMsg}
        </div>
      )}

      {/* Opportunity Cards + Editable RICE Inputs */}
      {sortedOpportunities.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <Sparkles className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
          <h3 className="text-lg font-bold text-slate-900">
            No opportunities created yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
            Click <strong>Convert Approved Themes</strong> to generate problem
            statements, candidate solutions, and editable RICE inputs.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedOpportunities.map((opp, idx) => {
            const draft = riceDrafts[opp.id] ?? {
              reach: null,
              reachOrigin: "Entered by user",
              impact: null,
              impactOrigin: "Entered by user",
              confidence: null,
              confidenceOrigin: "Entered by user",
              effort: null,
              effortOrigin: "Entered by user",
            };
            const liveEval = RiceFramework.calculate(draft);
            const savedScore = scoreByOppId.get(opp.id);

            return (
              <div
                key={opp.id}
                className={`rounded-3xl border bg-white p-6 shadow-xs transition ${
                  opp.status === "approved"
                    ? "border-emerald-200"
                    : opp.status === "rejected"
                      ? "border-slate-200 opacity-55"
                      : "border-slate-200"
                }`}
              >
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                        #{idx + 1}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">
                        {opp.title}
                      </h3>
                      <OriginBadge origin={opp.originLabel} />
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {opp.mentionCount} mentions (From data)
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          opp.status === "approved"
                            ? "bg-emerald-600 text-white"
                            : opp.status === "rejected"
                              ? "bg-slate-400 text-white"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {opp.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-slate-700">
                      <strong>Problem:</strong> {opp.problemStatement}
                    </p>
                    <p className="mt-1 text-xs text-indigo-950">
                      <strong>Candidate Solution:</strong>{" "}
                      {opp.candidateSolution}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(opp.id, "approved")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                        opp.status === "approved"
                          ? "bg-emerald-600 text-white"
                          : "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(opp.id, "rejected")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                        opp.status === "rejected"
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
                        setEditingOpp(opp);
                        setEditTitle(opp.title);
                        setEditProblem(opp.problemStatement);
                        setEditSolution(opp.candidateSolution);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(opp.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* RICE Editable Inputs Row */}
                <div className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Reach (users/qtr)
                      </label>
                      <OriginBadge origin={draft.reachOrigin} />
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={draft.reach ?? ""}
                      onChange={(e) =>
                        updateDraftField(
                          opp.id,
                          "reach",
                          e.target.value === "" ? null : Number(e.target.value),
                          "reachOrigin"
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Impact (0.25–3)
                      </label>
                      <OriginBadge origin={draft.impactOrigin} />
                    </div>
                    <select
                      value={draft.impact ?? ""}
                      onChange={(e) =>
                        updateDraftField(
                          opp.id,
                          "impact",
                          e.target.value === ""
                            ? null
                            : (Number(e.target.value) as RiceImpactValue),
                          "impactOrigin"
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                    >
                      <option value="">Select…</option>
                      {VALID_RICE_IMPACTS.map((v) => (
                        <option key={v} value={v}>
                          {v}×
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Confidence (%)
                      </label>
                      <OriginBadge origin={draft.confidenceOrigin} />
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={draft.confidence ?? ""}
                      onChange={(e) =>
                        updateDraftField(
                          opp.id,
                          "confidence",
                          e.target.value === "" ? null : Number(e.target.value),
                          "confidenceOrigin"
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-slate-700">
                        Effort (person-mo)
                      </label>
                      <OriginBadge origin={draft.effortOrigin} />
                    </div>
                    <input
                      type="number"
                      min={0.1}
                      step={0.5}
                      placeholder="Enter person-mo"
                      value={draft.effort ?? ""}
                      onChange={(e) =>
                        updateDraftField(
                          opp.id,
                          "effort",
                          e.target.value === "" ? null : Number(e.target.value),
                          "effortOrigin"
                        )
                      }
                      className={`w-full rounded-xl border bg-white px-3 py-1.5 font-mono text-xs ${
                        draft.effort === null
                          ? "border-amber-400 ring-2 ring-amber-400/20"
                          : "border-slate-200"
                      }`}
                    />
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-indigo-200 bg-white p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        RICE Score
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSaveRice(opp.id)}
                        disabled={savingId === opp.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {savingId === opp.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        Save
                      </button>
                    </div>
                    <p
                      className={`mt-1 font-mono text-base font-bold tabular-nums ${
                        liveEval.numericScore !== null
                          ? "text-indigo-700"
                          : "text-amber-700 text-xs"
                      }`}
                    >
                      {liveEval.numericScore !== null
                        ? liveEval.numericScore
                        : "Not enough data"}
                    </p>
                    <p className="truncate text-[10px] text-slate-500">
                      {savedScore?.rationale ?? liveEval.formulaBreakdown}
                    </p>
                  </div>
                </div>

                {/* Linked Verified Quotes */}
                {opp.evidence.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Evidence:
                    </span>
                    {opp.evidence.slice(0, 5).map((ev) => {
                      const fullItem = feedbackById.get(ev.feedbackId);
                      return (
                        <button
                          key={ev.feedbackId}
                          type="button"
                          onClick={() =>
                            fullItem && setInspectFeedback(fullItem)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                        >
                          <Quote className="h-3 w-3 text-indigo-500" />
                          <span className="font-mono font-bold text-indigo-700">
                            {ev.feedbackCode}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Next Step CTA */}
      {approvedOppsCount > 0 && (
        <div className="flex justify-end">
          <Link
            href={`/projects/${project.id}/roadmap`}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            Build Now / Next / Later Roadmap ({approvedOppsCount} approved)
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}

      {/* Edit Modal */}
      {editingOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Edit Opportunity
              </h3>
              <button
                type="button"
                onClick={() => setEditingOpp(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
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
                  Problem Statement
                </label>
                <textarea
                  required
                  rows={3}
                  value={editProblem}
                  onChange={(e) => setEditProblem(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Candidate Solution
                </label>
                <textarea
                  required
                  rows={3}
                  value={editSolution}
                  onChange={(e) => setEditSolution(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingOpp(null)}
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

      {/* Manual Opportunity Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateManual}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Add Manual Opportunity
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
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Problem Statement
                </label>
                <textarea
                  required
                  rows={2}
                  value={newProblem}
                  onChange={(e) => setNewProblem(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Candidate Solution
                </label>
                <textarea
                  required
                  rows={2}
                  value={newSolution}
                  onChange={(e) => setNewSolution(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Target Segment (Optional)
                </label>
                <input
                  value={newSegment}
                  onChange={(e) => setNewSegment(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                Create Opportunity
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
