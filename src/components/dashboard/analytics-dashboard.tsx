"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
} from "recharts";
import {
  X,
  Quote,
  ShieldCheck,
  Clock,
  Sparkles,
  FileDown,
  Database,
  ArrowRight,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import type { ProductMetricsSummary } from "@/lib/data/phase3-repository";
import type {
  FeedbackItem,
  FrameworkScoreRecord,
  Opportunity,
  Project,
  SwotPoint,
  SwotQuadrant,
  Theme,
  VerifiedQuoteEvidence,
} from "@/lib/types";

interface EvidenceDrawerState {
  title: string;
  subtitle: string;
  origin: "From data" | "AI estimate" | "Entered by user";
  quotes: Array<{
    feedbackCode: string;
    text: string;
    source?: string | null;
    rating?: number | null;
    userSegment?: string | null;
  }>;
}

const SOURCE_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6"];

export function AnalyticsDashboard({
  project,
  feedbackItems,
  swotPoints,
  themes,
  opportunities,
  frameworkScores,
  metrics,
}: {
  project: Project;
  feedbackItems: FeedbackItem[];
  swotPoints: SwotPoint[];
  themes: Theme[];
  opportunities: Opportunity[];
  frameworkScores: FrameworkScoreRecord[];
  metrics: ProductMetricsSummary;
}) {
  const [drawer, setDrawer] = useState<EvidenceDrawerState | null>(null);

  const feedbackById = useMemo(
    () => new Map(feedbackItems.map((f) => [f.id, f])),
    [feedbackItems]
  );

  const scoreByOppId = useMemo(
    () =>
      new Map(
        frameworkScores
          .filter((s) => s.framework === "rice")
          .map((s) => [s.opportunityId, s])
      ),
    [frameworkScores]
  );

  const iceData = useMemo(() => {
    const iceMap = new Map(
      frameworkScores
        .filter((s) => s.framework === "ice")
        .map((s) => [s.opportunityId, s])
    );
    return opportunities
      .filter((o) => o.status !== "rejected")
      .map((o) => {
        const sc = iceMap.get(o.id);
        return {
          id: o.id,
          name: o.title.length > 24 ? `${o.title.slice(0, 24)}…` : o.title,
          fullTitle: o.title,
          score: sc?.calculatedScore ?? 0,
          hasScore: sc?.calculatedScore !== null && sc?.calculatedScore !== undefined,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [opportunities, frameworkScores]);

  const veScatterData = useMemo(() => {
    const veMap = new Map(
      frameworkScores
        .filter((s) => s.framework === "value_vs_effort")
        .map((s) => [s.opportunityId, s])
    );
    return opportunities
      .filter((o) => o.status !== "rejected")
      .map((o) => {
        const sc = veMap.get(o.id);
        const inp = (sc?.inputs ?? {}) as { value?: number | null; effort?: number | null };
        if (inp.value === null || inp.value === undefined || inp.effort === null || inp.effort === undefined) {
          return null;
        }
        return {
          id: o.id,
          title: o.title,
          value: inp.value,
          effort: inp.effort,
          quadrant: sc?.categoryLabel ?? "",
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [opportunities, frameworkScores]);

  const moscowGroups = useMemo(() => {
    const mMap = new Map(
      frameworkScores
        .filter((s) => s.framework === "moscow")
        .map((s) => [s.opportunityId, s])
    );
    const groups: Record<"must" | "should" | "could" | "wont", Opportunity[]> = {
      must: [],
      should: [],
      could: [],
      wont: [],
    };
    for (const o of opportunities.filter((x) => x.status !== "rejected")) {
      const sc = mMap.get(o.id);
      const inp = (sc?.inputs ?? {}) as {
        decidedBucket?: "must" | "should" | "could" | "wont" | null;
        suggestedBucket?: "must" | "should" | "could" | "wont" | null;
      };
      const bucket = inp.decidedBucket ?? inp.suggestedBucket;
      if (bucket && groups[bucket]) groups[bucket].push(o);
    }
    return groups;
  }, [opportunities, frameworkScores]);

  const kanoChartData = useMemo(() => {
    const kMap = new Map(
      frameworkScores
        .filter((s) => s.framework === "kano")
        .map((s) => [s.opportunityId, s])
    );
    const counts = new Map<string, { count: number; oppIds: string[] }>();
    for (const o of opportunities.filter((x) => x.status !== "rejected")) {
      const sc = kMap.get(o.id);
      if (!sc?.categoryLabel || sc.categoryLabel === "Not enough data") continue;
      const entry = counts.get(sc.categoryLabel) ?? { count: 0, oppIds: [] };
      entry.count += 1;
      entry.oppIds.push(o.id);
      counts.set(sc.categoryLabel, entry);
    }
    return Array.from(counts.entries()).map(([name, info]) => ({
      name,
      count: info.count,
      oppIds: info.oppIds,
    }));
  }, [opportunities, frameworkScores]);

  // Top Themes data
  const topThemesData = useMemo(
    () =>
      themes
        .filter((t) => t.status !== "rejected")
        .slice(0, 8)
        .map((t) => ({
          id: t.id,
          name: t.name.length > 24 ? `${t.name.slice(0, 24)}…` : t.name,
          fullName: t.name,
          mentions: t.mentionCount,
          sentiment: t.sentiment,
        })),
    [themes]
  );

  // Sentiment over time (average rating 1-5 by feedbackDate)
  const sentimentOverTimeData = useMemo(() => {
    const byDate = new Map<
      string,
      { totalRating: number; count: number; items: FeedbackItem[] }
    >();
    for (const item of feedbackItems) {
      if (!item.feedbackDate || item.rating === null) continue;
      const entry = byDate.get(item.feedbackDate) ?? {
        totalRating: 0,
        count: 0,
        items: [],
      };
      entry.totalRating += item.rating;
      entry.count += 1;
      entry.items.push(item);
      byDate.set(item.feedbackDate, entry);
    }

    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, info]) => ({
        rawDate: date,
        date: date.slice(5),
        avgRating: Math.round((info.totalRating / info.count) * 100) / 100,
        count: info.count,
      }));
  }, [feedbackItems]);

  // Source breakdown
  const sourceData = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of feedbackItems) {
      const src = item.source || "Unspecified";
      map.set(src, (map.get(src) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [feedbackItems]);

  // RICE Ranking
  const riceData = useMemo(() => {
    return opportunities
      .filter((o) => o.status !== "rejected")
      .map((o) => {
        const sc = scoreByOppId.get(o.id);
        return {
          id: o.id,
          name: o.title.length > 24 ? `${o.title.slice(0, 24)}…` : o.title,
          fullTitle: o.title,
          score: sc?.calculatedScore ?? 0,
          hasScore: sc?.calculatedScore !== null && sc?.calculatedScore !== undefined,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [opportunities, scoreByOppId]);

  function openQuotesDrawer(
    title: string,
    subtitle: string,
    origin: EvidenceDrawerState["origin"],
    evidence: VerifiedQuoteEvidence[]
  ) {
    setDrawer({
      title,
      subtitle,
      origin,
      quotes: evidence.map((ev) => {
        const full = feedbackById.get(ev.feedbackId);
        return {
          feedbackCode: ev.feedbackCode,
          text: full?.cleanedText ?? ev.quote,
          source: full?.source ?? ev.source,
          rating: full?.rating ?? ev.rating,
          userSegment: full?.userSegment ?? ev.userSegment,
        };
      }),
    });
  }

  function openFeedbackListDrawer(
    title: string,
    subtitle: string,
    items: FeedbackItem[]
  ) {
    setDrawer({
      title,
      subtitle,
      origin: "From data",
      quotes: items.map((f) => ({
        feedbackCode: f.feedbackCode,
        text: f.cleanedText,
        source: f.source,
        rating: f.rating,
        userSegment: f.userSegment,
      })),
    });
  }

  const quadrants: Array<{
    key: SwotQuadrant;
    label: string;
    bg: string;
    border: string;
  }> = [
    {
      key: "strength",
      label: "Strengths",
      bg: "bg-emerald-50/70",
      border: "border-emerald-200",
    },
    {
      key: "weakness",
      label: "Weaknesses",
      bg: "bg-rose-50/70",
      border: "border-rose-200",
    },
    {
      key: "opportunity",
      label: "Opportunities",
      bg: "bg-sky-50/70",
      border: "border-sky-200",
    },
    {
      key: "threat",
      label: "Threats",
      bg: "bg-amber-50/70",
      border: "border-amber-200",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Product Metrics KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Database className="h-3.5 w-3.5 text-emerald-600" />
              Verified Feedback
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {feedbackItems.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {themes.length} themes • {opportunities.length} opportunities
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Clock className="h-3.5 w-3.5 text-indigo-600" />
              Upload → Approved Roadmap
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.minutesFromUploadToApprovedRoadmap !== null
              ? `${metrics.minutesFromUploadToApprovedRoadmap} min`
              : "Pending"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Time to first approved roadmap item
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-violet-600" />
              AI Accepted Unedited
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.aiAcceptanceRatePct !== null
              ? `${metrics.aiAcceptanceRatePct}%`
              : "Not enough data"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Reviewed AI suggestions accepted as-is
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <FileDown className="h-3.5 w-3.5 text-sky-600" />
              Report Downloads
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {metrics.reportDownloadsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            PDF exports logged for {project.product}
          </p>
        </div>
      </div>

      {/* SWOT 2x2 Interactive Summary Grid */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              SWOT 2×2 Evidence Grid
            </h3>
            <p className="text-xs text-slate-500">
              Click any SWOT point to inspect its linked feedback quotes
            </p>
          </div>
          <Link
            href={`/projects/${project.id}/swot`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Manage SWOT
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {swotPoints.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            Not enough data — generate SWOT in Step 4 to populate this grid.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {quadrants.map((q) => {
              const items = swotPoints.filter(
                (p) => p.quadrant === q.key && p.status !== "rejected"
              );
              return (
                <div
                  key={q.key}
                  className={`rounded-2xl border p-4 ${q.border} ${q.bg}`}
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      {q.label}
                    </h4>
                    <span className="font-mono text-xs font-bold text-slate-600">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-500">Not enough data</p>
                    ) : (
                      items.map((pt) => (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() =>
                            openQuotesDrawer(
                              pt.title,
                              `${q.label} • ${pt.mentionCount} mentions`,
                              pt.originLabel,
                              pt.evidence
                            )
                          }
                          className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/70 bg-white/90 px-3 py-2 text-left text-xs shadow-2xs transition hover:border-indigo-300"
                        >
                          <span className="truncate font-semibold text-slate-800">
                            {pt.title}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] font-bold text-indigo-700">
                            {pt.mentionCount}m
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Charts Grid: Top Themes + RICE Ranking + Sentiment Over Time + Source Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Top Themes Bar Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Top Themes (Click Bar for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                Mention count calculated in code
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {topThemesData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              Not enough data
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topThemesData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={155}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val, _n, p) => [`${val} mentions`, p.payload.fullName]}
                  />
                  <Bar
                    dataKey="mentions"
                    radius={[0, 8, 8, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const theme = themes.find((t) => t.id === entry?.id);
                      if (theme) {
                        openQuotesDrawer(
                          theme.name,
                          `${theme.mentionCount} mentions (${theme.percentage}%)`,
                          theme.originLabel,
                          theme.verifiedQuotes
                        );
                      }
                    }}
                  >
                    {topThemesData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={
                          entry.sentiment === "positive"
                            ? "#10b981"
                            : entry.sentiment === "negative"
                              ? "#e11d48"
                              : "#f59e0b"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* RICE Ranking Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                RICE Ranking (Click Bar for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                (Reach × Impact × Confidence%) / Effort
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {riceData.length === 0 ? (
            <div className="flex h-60 items-center justify-center text-xs text-slate-400">
              No opportunities scored yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={riceData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={155}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val, _n, p) => [
                      p.payload.hasScore ? `RICE: ${val}` : "Not enough data",
                      p.payload.fullTitle,
                    ]}
                  />
                  <Bar
                    dataKey="score"
                    radius={[0, 8, 8, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const opp = opportunities.find((o) => o.id === entry?.id);
                      if (opp) {
                        openQuotesDrawer(
                          opp.title,
                          opp.candidateSolution,
                          opp.originLabel,
                          opp.evidence
                        );
                      }
                    }}
                  >
                    {riceData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={entry.hasScore ? "#4f46e5" : "#cbd5e1"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Sentiment Over Time */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Sentiment Over Time (Avg Rating)
              </h3>
              <p className="text-[11px] text-slate-500">
                Click a point to inspect reviews from that date
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {sentimentOverTimeData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Not enough data (requires dated & rated feedback)
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={sentimentOverTimeData}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  onClick={(state) => {
                    const rawDate = state?.activePayload?.[0]?.payload?.rawDate;
                    if (rawDate) {
                      const matches = feedbackItems.filter(
                        (f) => f.feedbackDate === rawDate
                      );
                      openFeedbackListDrawer(
                        `Feedback on ${rawDate}`,
                        `${matches.length} feedback item(s)`,
                        matches
                      );
                    }
                  }}
                >
                  <defs>
                    <linearGradient id="sentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[1, 5]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(val) => [`${val} / 5`, "Avg Rating"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="avgRating"
                    stroke="#059669"
                    strokeWidth={2}
                    fill="url(#sentGrad)"
                    className="cursor-pointer"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Source Breakdown */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Source Breakdown (Click Bar for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                Distribution across feedback channels
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {sourceData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              Not enough data
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sourceData}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    radius={[8, 8, 0, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.name) {
                        const matches = feedbackItems.filter(
                          (f) => (f.source || "Unspecified") === entry.name
                        );
                        openFeedbackListDrawer(
                          `Source: ${entry.name}`,
                          `${matches.length} feedback item(s)`,
                          matches
                        );
                      }
                    }}
                  >
                    {sourceData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={SOURCE_COLORS[idx % SOURCE_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Phase 4 Charts: ICE Ranking, Value vs Effort Scatter, MoSCoW Board, Kano Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ICE Ranking */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ICE Ranking (Click Bar for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                Impact × Confidence × Ease (1–10)
              </p>
            </div>
            <Link
              href={`/projects/${project.id}/prioritisation`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Edit ICE →
            </Link>
          </div>
          {iceData.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-400">
              Not enough data — score ICE in Step 10.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={iceData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={155} tick={{ fontSize: 11 }} />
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
                      const opp = opportunities.find((o) => o.id === entry?.id);
                      if (opp) {
                        openQuotesDrawer(
                          opp.title,
                          opp.candidateSolution,
                          opp.originLabel,
                          opp.evidence
                        );
                      }
                    }}
                  >
                    {iceData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={entry.hasScore ? "#0ea5e9" : "#cbd5e1"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Value vs Effort Scatter */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Value vs Effort Scatter (Click Dot for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                2×2 Quick Wins vs Major Projects
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {veScatterData.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-400">
              Not enough data — enter Value & Effort in Step 10.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 16, bottom: 10, left: -12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" dataKey="effort" domain={[0, 11]} name="Effort" tick={{ fontSize: 11 }} />
                  <YAxis type="number" dataKey="value" domain={[0, 11]} name="Value" tick={{ fontSize: 11 }} />
                  <ZAxis range={[120, 120]} />
                  <ReferenceLine x={5.5} stroke="#64748b" strokeDasharray="4 4" />
                  <ReferenceLine y={5.5} stroke="#64748b" strokeDasharray="4 4" />
                  <Tooltip
                    labelFormatter={(_l, p) =>
                      p?.[0]?.payload
                        ? `${p[0].payload.title} (${p[0].payload.quadrant})`
                        : ""
                    }
                  />
                  <Scatter
                    data={veScatterData}
                    fill="#4f46e5"
                    className="cursor-pointer"
                    onClick={(point) => {
                      const opp = opportunities.find((o) => o.id === point?.id);
                      if (opp) {
                        openQuotesDrawer(
                          opp.title,
                          opp.candidateSolution,
                          opp.originLabel,
                          opp.evidence
                        );
                      }
                    }}
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* MoSCoW Board Summary */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                MoSCoW Board (Click Item for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                Must / Should / Could / Won&apos;t decisions
              </p>
            </div>
            <Link
              href={`/projects/${project.id}/prioritisation`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Drag & Drop Board →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            {(
              [
                { k: "must" as const, label: "Must", cls: "bg-rose-50 border-rose-200" },
                { k: "should" as const, label: "Should", cls: "bg-indigo-50 border-indigo-200" },
                { k: "could" as const, label: "Could", cls: "bg-sky-50 border-sky-200" },
                { k: "wont" as const, label: "Won't", cls: "bg-slate-50 border-slate-200" },
              ] as const
            ).map((col) => (
              <div key={col.k} className={`rounded-2xl border p-3 ${col.cls}`}>
                <p className="mb-2 font-bold text-slate-800">
                  {col.label} ({moscowGroups[col.k].length})
                </p>
                <div className="space-y-1.5">
                  {moscowGroups[col.k].length === 0 ? (
                    <p className="text-[11px] text-slate-400">None</p>
                  ) : (
                    moscowGroups[col.k].map((opp) => (
                      <button
                        key={opp.id}
                        type="button"
                        onClick={() =>
                          openQuotesDrawer(
                            opp.title,
                            opp.candidateSolution,
                            opp.originLabel,
                            opp.evidence
                          )
                        }
                        className="block w-full truncate rounded-lg bg-white px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-800 shadow-2xs hover:text-indigo-700"
                      >
                        {opp.title}
                      </button>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kano Chart */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Kano Classification Chart (Click Bar for Evidence)
              </h3>
              <p className="text-[11px] text-slate-500">
                Survey-verified vs Provisional review classifications
              </p>
            </div>
            <Link
              href={`/projects/${project.id}/prioritisation`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Upload Survey →
            </Link>
          </div>
          {kanoChartData.length === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-400">
              Not enough data — evaluate Kano in Step 10.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={kanoChartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="#8b5cf6"
                    radius={[8, 8, 0, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const ids = (entry?.oppIds ?? []) as string[];
                      const matchedOpps = opportunities.filter((o) =>
                        ids.includes(o.id)
                      );
                      const combinedEvidence = matchedOpps.flatMap(
                        (o) => o.evidence
                      );
                      openQuotesDrawer(
                        `Kano: ${entry?.name}`,
                        `${matchedOpps.length} opportunity(ies)`,
                        "From data",
                        combinedEvidence
                      );
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Comparison View CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-4 text-xs text-indigo-950">
        <span>
          <strong>Multi-Framework Comparison:</strong> Inspect where RICE, ICE,
          MoSCoW, Value vs Effort, and Kano agree or disagree.
        </span>
        <div className="flex items-center gap-3">
          <Link
            href={`/projects/${project.id}/prioritisation`}
            className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
          >
            Open Comparison View
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href={`/projects/${project.id}/report`}
            className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
          >
            Preview PDF Report
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Interactive Chart Evidence Slide-Over Drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setDrawer(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <OriginBadge origin={drawer.origin} />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {drawer.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {drawer.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {drawer.quotes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Not enough data — no source quotes linked.
                </p>
              ) : (
                drawer.quotes.map((q) => (
                  <div
                    key={q.feedbackCode}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-indigo-700">
                        {q.feedbackCode}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                      {q.source && (
                        <span className="text-slate-500">• {q.source}</span>
                      )}
                      {q.userSegment && (
                        <span className="text-slate-500">• {q.userSegment}</span>
                      )}
                      {q.rating !== null && q.rating !== undefined && (
                        <span className="font-mono text-amber-700">
                          • {q.rating}★
                        </span>
                      )}
                    </div>
                    <p className="flex items-start gap-1.5 leading-relaxed text-slate-800">
                      <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-400" />
                      <span>{q.text}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
