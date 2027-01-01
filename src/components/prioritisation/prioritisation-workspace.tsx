"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Papa from "papaparse";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
} from "recharts";
import {
  Sparkles,
  Save,
  Loader2,
  AlertTriangle,
  UploadCloud,
  Quote,
  X,
  GripVertical,
  ArrowLeftRight,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import { IceFramework, type IceInput } from "@/lib/frameworks/ice";
import { type MoscowBucket, type MoscowInput } from "@/lib/frameworks/moscow";
import {
  ValueVsEffortFramework,
  type ValueVsEffortInput,
} from "@/lib/frameworks/value-vs-effort";
import {
  KANO_CATEGORY_LABELS,
  type KanoCategoryCode,
  type KanoInput,
} from "@/lib/frameworks/kano";
import {
  buildFrameworkComparison,
  type OpportunityComparisonRow,
} from "@/lib/frameworks/comparison";
import type {
  FeedbackItem,
  FrameworkScoreRecord,
  KanoSurveyResponseRecord,
  Opportunity,
  Project,
} from "@/lib/types";

type TabKey = "ice" | "moscow" | "value_vs_effort" | "kano" | "comparison";

const MOSCOW_COLUMNS: Array<{
  key: MoscowBucket;
  label: string;
  desc: string;
  border: string;
  headerBg: string;
  badge: string;
}> = [
  {
    key: "must",
    label: "Must Have",
    desc: "Non-negotiable for launch",
    border: "border-rose-200",
    headerBg: "bg-rose-50",
    badge: "bg-rose-600 text-white",
  },
  {
    key: "should",
    label: "Should Have",
    desc: "Important but not vital",
    border: "border-indigo-200",
    headerBg: "bg-indigo-50",
    badge: "bg-indigo-600 text-white",
  },
  {
    key: "could",
    label: "Could Have",
    desc: "Desirable if capacity allows",
    border: "border-sky-200",
    headerBg: "bg-sky-50",
    badge: "bg-sky-600 text-white",
  },
  {
    key: "wont",
    label: "Won't Have",
    desc: "Out of scope for this cycle",
    border: "border-slate-200",
    headerBg: "bg-slate-100",
    badge: "bg-slate-700 text-white",
  },
];

export function PrioritisationWorkspace({
  project,
  initialOpportunities,
  initialScores,
  initialKanoResponses,
  feedbackItems,
}: {
  project: Project;
  initialOpportunities: Opportunity[];
  initialScores: FrameworkScoreRecord[];
  initialKanoResponses: KanoSurveyResponseRecord[];
  feedbackItems: FeedbackItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("ice");
  const [opportunities] = useState<Opportunity[]>(initialOpportunities);
  const [scores, setScores] = useState<FrameworkScoreRecord[]>(initialScores);
  const [kanoResponses, setKanoResponses] =
    useState<KanoSurveyResponseRecord[]>(initialKanoResponses);
  const [comparison, setComparison] = useState<OpportunityComparisonRow[]>(() =>
    buildFrameworkComparison(initialOpportunities, initialScores)
  );

  const [busy, setBusy] = useState(false);
  const [savingOppId, setSavingOppId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [onlyDisagreements, setOnlyDisagreements] = useState(false);
  const [dragOppId, setDragOppId] = useState<string | null>(null);

  const [evidenceModal, setEvidenceModal] = useState<{
    title: string;
    quotes: Opportunity["evidence"];
  } | null>(null);

  const activeOpps = useMemo(
    () => opportunities.filter((o) => o.status !== "rejected"),
    [opportunities]
  );

  const feedbackById = useMemo(
    () => new Map(feedbackItems.map((f) => [f.id, f])),
    [feedbackItems]
  );

  // Editable ICE drafts
  const [iceDrafts, setIceDrafts] = useState<Record<string, IceInput>>(() => {
    const map: Record<string, IceInput> = {};
    for (const s of initialScores.filter((x) => x.framework === "ice")) {
      map[s.opportunityId] = s.inputs as unknown as IceInput;
    }
    return map;
  });

  // Editable Value vs Effort drafts
  const [veDrafts, setVeDrafts] = useState<Record<string, ValueVsEffortInput>>(
    () => {
      const map: Record<string, ValueVsEffortInput> = {};
      for (const s of initialScores.filter(
        (x) => x.framework === "value_vs_effort"
      )) {
        map[s.opportunityId] = s.inputs as unknown as ValueVsEffortInput;
      }
      return map;
    }
  );

  function syncServerState(data: {
    scores: FrameworkScoreRecord[];
    kanoResponses: KanoSurveyResponseRecord[];
    comparison: OpportunityComparisonRow[];
  }) {
    setScores(data.scores);
    setKanoResponses(data.kanoResponses);
    setComparison(data.comparison);

    const nextIce: Record<string, IceInput> = {};
    for (const s of data.scores.filter((x) => x.framework === "ice")) {
      nextIce[s.opportunityId] = s.inputs as unknown as IceInput;
    }
    setIceDrafts(nextIce);

    const nextVe: Record<string, ValueVsEffortInput> = {};
    for (const s of data.scores.filter(
      (x) => x.framework === "value_vs_effort"
    )) {
      nextVe[s.opportunityId] = s.inputs as unknown as ValueVsEffortInput;
    }
    setVeDrafts(nextVe);
  }

  async function handleSuggest(
    framework: "ice" | "moscow" | "value_vs_effort" | "kano"
  ) {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/frameworks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "suggest", framework }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Suggestion failed.");
      syncServerState(data);
      setInfoMsg(`Populated ${framework.toUpperCase()} suggestions.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to suggest.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveScore(
    opportunityId: string,
    framework: "ice" | "moscow" | "value_vs_effort" | "kano",
    inputs: Record<string, unknown>
  ) {
    setError(null);
    setSavingOppId(opportunityId);
    try {
      const res = await fetch(`/api/projects/${project.id}/frameworks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          opportunityId,
          framework,
          inputs,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed.");
      syncServerState(data);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSavingOppId(null);
    }
  }

  async function handleLoadSampleKanoSurvey() {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/frameworks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "kano_sample" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load Kano sample.");
      syncServerState(data);
      setInfoMsg(
        "Loaded sample Kano functional/dysfunctional survey pairs and evaluated with the standard 5×5 table."
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kano sample failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleKanoCsvUpload(file: File) {
    setError(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = Papa.parse<Record<string, string>>(text, {
        header: true,
        skipEmptyLines: true,
      });
      const rows = parsed.data.map((r) => ({
        feature:
          r.feature ||
          r.Feature ||
          r.opportunity ||
          r.Opportunity ||
          r.title ||
          "",
        functional:
          r.functional || r.Functional || r.functional_answer || "",
        dysfunctional:
          r.dysfunctional || r.Dysfunctional || r.dysfunctional_answer || "",
        respondent: r.respondent || r.respondent_id || "",
      }));

      const res = await fetch(`/api/projects/${project.id}/frameworks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "kano_survey", rows }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kano CSV upload failed.");
      syncServerState(data);
      setInfoMsg("Kano survey CSV evaluated using standard 5×5 table.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "CSV upload failed.");
    } finally {
      setBusy(false);
    }
  }

  const getScore = (oppId: string, fw: FrameworkScoreRecord["framework"]) =>
    scores.find((s) => s.opportunityId === oppId && s.framework === fw);

  // Charts data
  const iceChartData = useMemo(() => {
    return activeOpps
      .map((opp) => {
        const sc = scores.find(
          (s) => s.opportunityId === opp.id && s.framework === "ice"
        );
        return {
          id: opp.id,
          name: opp.title.length > 24 ? `${opp.title.slice(0, 24)}…` : opp.title,
          fullTitle: opp.title,
          score: sc?.calculatedScore ?? 0,
          hasScore: sc?.calculatedScore !== null && sc?.calculatedScore !== undefined,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [activeOpps, scores]);

  const scatterData = useMemo(() => {
    return activeOpps
      .map((opp) => {
        const draft = veDrafts[opp.id];
        if (!draft || draft.value === null || draft.effort === null) return null;
        return {
          id: opp.id,
          title: opp.title,
          effort: draft.effort,
          value: draft.value,
          quadrant:
            ValueVsEffortFramework.calculate(draft).categoryLabel ?? "",
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [activeOpps, veDrafts]);

  const kanoChartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const opp of activeOpps) {
      const sc = scores.find(
        (s) => s.opportunityId === opp.id && s.framework === "kano"
      );
      const inp = sc?.inputs as Partial<KanoInput> | undefined;
      if (!inp?.category) continue;
      const label = KANO_CATEGORY_LABELS[inp.category];
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [activeOpps, scores]);

  const disagreementsCount = comparison.filter((c) => c.hasDisagreement).length;
  const displayedComparison = onlyDisagreements
    ? comparison.filter((c) => c.hasDisagreement)
    : comparison;

  if (activeOpps.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
        <ArrowLeftRight className="mx-auto mb-3 h-10 w-10 text-indigo-500" />
        <h3 className="text-lg font-bold text-slate-900">
          No opportunities available to prioritise
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
          Create or convert approved themes into Opportunities first before
          running ICE, MoSCoW, Value vs Effort, and Kano.
        </p>
        <div className="mt-6">
          <Link
            href={`/projects/${project.id}/opportunities`}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Go to Opportunities & RICE
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Framework Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ice" as const, label: "ICE (1–10)" },
            { id: "moscow" as const, label: "MoSCoW Board" },
            { id: "value_vs_effort" as const, label: "Value vs Effort (2×2)" },
            { id: "kano" as const, label: "Kano Model" },
            {
              id: "comparison" as const,
              label: `Comparison (${disagreementsCount} disagreements)`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Link
          href={`/projects/${project.id}/opportunities`}
          className="px-3 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
        >
          Edit RICE Scores →
        </Link>
      </div>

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

      {/* TAB 1: ICE */}
      {tab === "ice" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ICE Scoring (1 to 10)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Formula: <code>Impact × Confidence × Ease</code>. Every input
                  is editable (1–10) and tracks its origin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSuggest("ice")}
                disabled={busy}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Auto-Suggest ICE Inputs
              </button>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  ICE Priority Ranking (Click Bar for Evidence)
                </h3>
                <OriginBadge origin="From data" />
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={iceChartData}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={165}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip
                      formatter={(val, _n, p) => [
                        p.payload.hasScore ? `ICE: ${val}` : "Not enough data",
                        p.payload.fullTitle,
                      ]}
                    />
                    <Bar
                      dataKey="score"
                      radius={[0, 8, 8, 0]}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const opp = activeOpps.find((o) => o.id === entry?.id);
                        if (opp) {
                          setEvidenceModal({
                            title: opp.title,
                            quotes: opp.evidence,
                          });
                        }
                      }}
                    >
                      {iceChartData.map((entry) => (
                        <Cell
                          key={entry.id}
                          fill={entry.hasScore ? "#0ea5e9" : "#cbd5e1"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {activeOpps.map((opp) => {
              const draft = iceDrafts[opp.id] ?? {
                impact: null,
                impactOrigin: "Entered by user",
                confidence: null,
                confidenceOrigin: "Entered by user",
                ease: null,
                easeOrigin: "Entered by user",
              };
              const calc = IceFramework.calculate(draft);

              return (
                <div
                  key={opp.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      {opp.title}
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setEvidenceModal({
                          title: opp.title,
                          quotes: opp.evidence,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      <Quote className="h-3.5 w-3.5" />
                      {opp.mentionCount} citations
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    {(
                      [
                        {
                          key: "impact" as const,
                          originKey: "impactOrigin" as const,
                          label: "Impact (1–10)",
                        },
                        {
                          key: "confidence" as const,
                          originKey: "confidenceOrigin" as const,
                          label: "Confidence (1–10)",
                        },
                        {
                          key: "ease" as const,
                          originKey: "easeOrigin" as const,
                          label: "Ease (1–10)",
                        },
                      ] as const
                    ).map((field) => (
                      <div
                        key={field.key}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-slate-700">
                            {field.label}
                          </label>
                          <OriginBadge origin={draft[field.originKey]} />
                        </div>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          step={1}
                          value={draft[field.key] ?? ""}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? null
                                : Number(e.target.value);
                            setIceDrafts((prev) => ({
                              ...prev,
                              [opp.id]: {
                                ...draft,
                                [field.key]: val,
                                [field.originKey]: "Entered by user",
                              },
                            }));
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                        />
                      </div>
                    ))}

                    <div className="flex flex-col justify-between rounded-2xl border border-sky-200 bg-sky-50/40 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase text-slate-500">
                          ICE Score
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSaveScore(
                              opp.id,
                              "ice",
                              draft as unknown as Record<string, unknown>
                            )
                          }
                          disabled={savingOppId === opp.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-sky-700"
                        >
                          <Save className="h-3 w-3" />
                          Save
                        </button>
                      </div>
                      <p className="font-mono text-lg font-bold text-sky-900">
                        {calc.numericScore ?? "Not enough data"}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {calc.formulaBreakdown}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MoSCoW Drag-and-Drop Board */}
      {tab === "moscow" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                MoSCoW Drag-and-Drop Board
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                AI suggests a bucket with a reason; drag cards between columns
                (or use the dropdown) to record your final decision.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSuggest("moscow")}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              AI Suggest MoSCoW Buckets
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {MOSCOW_COLUMNS.map((col) => {
              const colOpps = activeOpps.filter((opp) => {
                const sc = getScore(opp.id, "moscow");
                const inp = (sc?.inputs ?? {}) as Partial<MoscowInput>;
                const active = inp.decidedBucket ?? inp.suggestedBucket ?? "could";
                return active === col.key;
              });

              return (
                <div
                  key={col.key}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async () => {
                    if (!dragOppId) return;
                    const sc = getScore(dragOppId, "moscow");
                    const prevInp = (sc?.inputs ?? {}) as Partial<MoscowInput>;
                    await handleSaveScore(dragOppId, "moscow", {
                      suggestedBucket: prevInp.suggestedBucket ?? null,
                      aiReason: prevInp.aiReason ?? null,
                      decidedBucket: col.key,
                      decisionOrigin: "Entered by user",
                    });
                    setDragOppId(null);
                  }}
                  className={`flex min-h-80 flex-col rounded-3xl border bg-white shadow-xs ${col.border}`}
                >
                  <div
                    className={`rounded-t-3xl border-b p-4 ${col.border} ${col.headerBg}`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-lg px-2 py-0.5 text-xs font-bold ${col.badge}`}
                      >
                        {col.label}
                      </span>
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {colOpps.length}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600">{col.desc}</p>
                  </div>

                  <div className="space-y-3 p-3.5">
                    {colOpps.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-[11px] text-slate-400">
                        Drop card here
                      </p>
                    ) : (
                      colOpps.map((opp) => {
                        const sc = getScore(opp.id, "moscow");
                        const inp = (sc?.inputs ?? {}) as Partial<MoscowInput>;
                        const isUserDecided = Boolean(inp.decidedBucket);

                        return (
                          <div
                            key={opp.id}
                            draggable
                            onDragStart={() => setDragOppId(opp.id)}
                            className="cursor-grab rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs transition hover:border-indigo-300 active:cursor-grabbing"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <GripVertical className="h-3.5 w-3.5 text-slate-400" />
                                <OriginBadge
                                  origin={
                                    isUserDecided
                                      ? "Entered by user"
                                      : "AI estimate"
                                  }
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setEvidenceModal({
                                    title: opp.title,
                                    quotes: opp.evidence,
                                  })
                                }
                                className="font-mono text-[10px] font-bold text-indigo-600 hover:underline"
                              >
                                {opp.mentionCount}m
                              </button>
                            </div>

                            <h4 className="mt-2 text-xs font-bold text-slate-900">
                              {opp.title}
                            </h4>
                            {inp.aiReason && (
                              <p className="mt-1 text-[11px] text-slate-600">
                                <strong>AI Reason:</strong> {inp.aiReason}
                              </p>
                            )}
                            {inp.suggestedBucket && (
                              <p className="mt-1 text-[10px] text-slate-500">
                                Suggested:{" "}
                                <span className="font-semibold uppercase">
                                  {inp.suggestedBucket}
                                </span>
                              </p>
                            )}

                            <div className="mt-2.5 border-t border-slate-100 pt-2">
                              <select
                                value={
                                  inp.decidedBucket ??
                                  inp.suggestedBucket ??
                                  "could"
                                }
                                onChange={(e) =>
                                  handleSaveScore(opp.id, "moscow", {
                                    suggestedBucket:
                                      inp.suggestedBucket ?? null,
                                    aiReason: inp.aiReason ?? null,
                                    decidedBucket: e.target.value,
                                    decisionOrigin: "Entered by user",
                                  })
                                }
                                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
                              >
                                <option value="must">Must Have</option>
                                <option value="should">Should Have</option>
                                <option value="could">Could Have</option>
                                <option value="wont">Won&apos;t Have</option>
                              </select>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Value vs Effort 2x2 Scatter */}
      {tab === "value_vs_effort" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Value vs Effort (2×2 Matrix)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Plots Value (1–10) against Effort (1–10). Top-left is{" "}
                  <strong>Quick Wins</strong>; top-right is{" "}
                  <strong>Major Projects</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSuggest("value_vs_effort")}
                disabled={busy}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Suggest Value & Sync Effort
              </button>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Value vs Effort Scatter (Click Dot for Evidence)
                </h3>
                <OriginBadge origin="From data" />
              </div>
              {scatterData.length === 0 ? (
                <div className="flex h-60 items-center justify-center text-xs text-slate-400">
                  Enter Value (1–10) and Effort (1–10) below to plot the 2×2
                  matrix.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart
                      margin={{ top: 12, right: 20, bottom: 12, left: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis
                        type="number"
                        dataKey="effort"
                        name="Effort"
                        domain={[0, 11]}
                        tick={{ fontSize: 11 }}
                        label={{
                          value: "Effort (1–10)",
                          position: "insideBottom",
                          offset: -4,
                          fontSize: 11,
                        }}
                      />
                      <YAxis
                        type="number"
                        dataKey="value"
                        name="Value"
                        domain={[0, 11]}
                        tick={{ fontSize: 11 }}
                        label={{
                          value: "Value (1–10)",
                          angle: -90,
                          position: "insideLeft",
                          fontSize: 11,
                        }}
                      />
                      <ZAxis range={[140, 140]} />
                      <ReferenceLine
                        x={5.5}
                        stroke="#64748b"
                        strokeDasharray="4 4"
                      />
                      <ReferenceLine
                        y={5.5}
                        stroke="#64748b"
                        strokeDasharray="4 4"
                      />
                      <Tooltip
                        formatter={(val, name) => [val, name]}
                        labelFormatter={(_l, payload) =>
                          payload?.[0]?.payload
                            ? `${payload[0].payload.title} (${payload[0].payload.quadrant})`
                            : ""
                        }
                      />
                      <Scatter
                        data={scatterData}
                        fill="#4f46e5"
                        className="cursor-pointer"
                        onClick={(point) => {
                          const opp = activeOpps.find(
                            (o) => o.id === point?.id
                          );
                          if (opp) {
                            setEvidenceModal({
                              title: opp.title,
                              quotes: opp.evidence,
                            });
                          }
                        }}
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {activeOpps.map((opp) => {
              const draft = veDrafts[opp.id] ?? {
                value: null,
                valueOrigin: "Entered by user",
                effort: null,
                effortOrigin: "Entered by user",
              };
              const calc = ValueVsEffortFramework.calculate(draft);

              return (
                <div
                  key={opp.id}
                  className="grid grid-cols-1 items-center gap-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-4"
                >
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {opp.title}
                    </h4>
                    <button
                      type="button"
                      onClick={() =>
                        setEvidenceModal({
                          title: opp.title,
                          quotes: opp.evidence,
                        })
                      }
                      className="mt-1 text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      View {opp.mentionCount} citations
                    </button>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Value (1–10)
                      </span>
                      <OriginBadge origin={draft.valueOrigin} />
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draft.value ?? ""}
                      onChange={(e) => {
                        const val =
                          e.target.value === "" ? null : Number(e.target.value);
                        setVeDrafts((prev) => ({
                          ...prev,
                          [opp.id]: {
                            ...draft,
                            value: val,
                            valueOrigin: "Entered by user",
                          },
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs"
                    />
                  </div>

                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Effort (1–10)
                      </span>
                      <OriginBadge origin={draft.effortOrigin} />
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={draft.effort ?? ""}
                      onChange={(e) => {
                        const val =
                          e.target.value === "" ? null : Number(e.target.value);
                        setVeDrafts((prev) => ({
                          ...prev,
                          [opp.id]: {
                            ...draft,
                            effort: val,
                            effortOrigin: "Entered by user",
                          },
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/40 p-3">
                    <div>
                      <p className="text-xs font-bold text-indigo-950">
                        {calc.categoryLabel}
                      </p>
                      <p className="font-mono text-[11px] text-slate-600">
                        Ratio: {calc.numericScore ?? "—"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveScore(
                          opp.id,
                          "value_vs_effort",
                          draft as unknown as Record<string, unknown>
                        )
                      }
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: Kano Survey & Provisional Reviews */}
      {tab === "kano" && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50/70 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Kano Evaluation Policy
                </h2>
                <p className="mt-0.5 text-xs text-slate-700">
                  Upload a Kano survey CSV with{" "}
                  <code>feature, functional, dysfunctional</code> pairs to use
                  the standard 5×5 evaluation table (<code>From data</code>).
                  Classifications based only on customer reviews are strictly
                  labelled <strong>Provisional</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSuggest("kano")}
                disabled={busy}
                className="rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Classify from Reviews (Provisional)
              </button>
              <button
                type="button"
                onClick={handleLoadSampleKanoSurvey}
                disabled={busy}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Load Sample Kano Survey (Dummy Data)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                <UploadCloud className="h-3.5 w-3.5" />
                Upload Survey CSV
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleKanoCsvUpload(file);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Kano Chart */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Kano Category Breakdown
                </h3>
                <OriginBadge origin="From data" />
              </div>
              {kanoChartData.length === 0 ? (
                <div className="flex h-52 items-center justify-center text-xs text-slate-400">
                  Upload a Kano survey or run review-based provisional
                  classification.
                </div>
              ) : (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={kanoChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Survey Stats & 5x5 Standard Reference */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">
                Survey Pairs Evaluated ({kanoResponses.length})
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Standard 5×5 Kano Matrix maps Functional × Dysfunctional answers
                into <strong>M</strong> (Must-Be), <strong>O</strong>{" "}
                (One-Dimensional), <strong>A</strong> (Attractive),{" "}
                <strong>I</strong> (Indifferent), <strong>R</strong> (Reverse),
                and <strong>Q</strong> (Questionable).
              </p>
              <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 text-[10px]">
                <table className="min-w-full text-center">
                  <thead className="bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="p-1.5 text-left">Func \ Dysfunc</th>
                      <th className="p-1.5">Like</th>
                      <th className="p-1.5">Expect</th>
                      <th className="p-1.5">Neutral</th>
                      <th className="p-1.5">Tolerate</th>
                      <th className="p-1.5">Dislike</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    <tr>
                      <td className="p-1.5 text-left font-sans font-semibold">Like</td>
                      <td>Q</td><td>A</td><td>A</td><td>A</td><td className="font-bold text-indigo-700">O</td>
                    </tr>
                    <tr>
                      <td className="p-1.5 text-left font-sans font-semibold">Expect</td>
                      <td>R</td><td>I</td><td>I</td><td>I</td><td className="font-bold text-rose-700">M</td>
                    </tr>
                    <tr>
                      <td className="p-1.5 text-left font-sans font-semibold">Neutral</td>
                      <td>R</td><td>I</td><td>I</td><td>I</td><td className="font-bold text-rose-700">M</td>
                    </tr>
                    <tr>
                      <td className="p-1.5 text-left font-sans font-semibold">Tolerate</td>
                      <td>R</td><td>I</td><td>I</td><td>I</td><td className="font-bold text-rose-700">M</td>
                    </tr>
                    <tr>
                      <td className="p-1.5 text-left font-sans font-semibold">Dislike</td>
                      <td>R</td><td>R</td><td>R</td><td>R</td><td>Q</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Per-Opportunity Kano Cards */}
          <div className="space-y-3">
            {activeOpps.map((opp) => {
              const sc = getScore(opp.id, "kano");
              const inp = (sc?.inputs ?? {}) as Partial<KanoInput>;
              const summary = inp.surveySummary;
              return (
                <div
                  key={opp.id}
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {opp.title}
                      </h4>
                      <OriginBadge
                        origin={inp.source === "survey" ? "From data" : "AI estimate"}
                      />
                      {sc?.isProvisional && (
                        <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                          PROVISIONAL (Reviews Only)
                        </span>
                      )}
                      {inp.source === "survey" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Survey Verified ({summary?.totalResponses ?? 0} pairs)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {sc?.rationale ?? "Not classified yet."}
                    </p>
                    {summary && (
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        M:{summary.counts.M} • O:{summary.counts.O} • A:
                        {summary.counts.A} • I:{summary.counts.I} • R:
                        {summary.counts.R} • Q:{summary.counts.Q}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={inp.category ?? ""}
                      onChange={(e) => {
                        const cat = e.target.value as KanoCategoryCode;
                        if (!cat) return;
                        handleSaveScore(opp.id, "kano", {
                          source: "reviews",
                          category: cat,
                          origin: "Entered by user",
                        });
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
                    >
                      <option value="">Set Provisional…</option>
                      {(["M", "O", "A", "I", "R", "Q"] as KanoCategoryCode[]).map(
                        (code) => (
                          <option key={code} value={code}>
                            {code} — {KANO_CATEGORY_LABELS[code]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: Framework Comparison & Disagreements */}
      {tab === "comparison" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Multi-Framework Comparison & Disagreements
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Highlights where RICE, ICE, MoSCoW, Value vs Effort, and Kano
                disagree on priority rank or tier.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={onlyDisagreements}
                onChange={(e) => setOnlyDisagreements(e.target.checked)}
              />
              Show Disagreements Only ({disagreementsCount})
            </label>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Opportunity</th>
                  <th className="px-4 py-3">RICE</th>
                  <th className="px-4 py-3">ICE</th>
                  <th className="px-4 py-3">MoSCoW</th>
                  <th className="px-4 py-3">Value vs Effort</th>
                  <th className="px-4 py-3">Kano</th>
                  <th className="px-4 py-3">Disagreement Analysis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedComparison.map((row) => (
                  <tr
                    key={row.opportunityId}
                    className={
                      row.hasDisagreement ? "bg-amber-50/40" : "bg-white"
                    }
                  >
                    <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">
                      {row.title}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono">
                      {row.riceScore !== null
                        ? `#${row.riceRank} (${row.riceScore})`
                        : "Not enough data"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono">
                      {row.iceScore !== null
                        ? `#${row.iceRank} (${row.iceScore})`
                        : "Not enough data"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.moscowBucket ?? "Not enough data"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.valueEffortQuadrant ?? "Not enough data"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span>{row.kanoCategory ?? "Not enough data"}</span>
                    </td>
                    <td className="px-4 py-3">
                      {row.hasDisagreement ? (
                        <div className="space-y-1">
                          {row.disagreementReasons.map((reason, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                            >
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {reason}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Aligned
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Evidence Modal */}
      {evidenceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Evidence: {evidenceModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setEvidenceModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {evidenceModal.quotes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No linked quotes for this item.
                </p>
              ) : (
                evidenceModal.quotes.map((q) => {
                  const full = feedbackById.get(q.feedbackId);
                  return (
                    <div
                      key={q.feedbackId}
                      className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs"
                    >
                      <span className="font-mono font-bold text-indigo-700">
                        {q.feedbackCode}
                      </span>
                      <p className="mt-1 text-slate-800">
                        {full?.cleanedText ?? q.quote}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
