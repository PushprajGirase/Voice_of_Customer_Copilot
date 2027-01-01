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
  PieChart,
  Pie,
  AreaChart,
  Area,
} from "recharts";
import {
  Search,
  AlertTriangle,
  ShieldCheck,
  Languages,
  Star,
  UploadCloud,
  X,
  FilterX,
  ChevronLeft,
  ChevronRight,
  Database,
  Calendar,
  Tag,
  User,
} from "lucide-react";
import { MINIMUM_FEEDBACK_THRESHOLD } from "@/lib/cleaning/feedback-cleaner";
import { OriginBadge } from "@/components/ui/origin-badge";
import { PipelineStageGraphic } from "@/components/ui/evidence-flow-graphic";
import type { FeedbackItem, ImportRecord, Project } from "@/lib/types";

const SOURCE_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#8b5cf6"];
const RATING_COLORS: Record<number, string> = {
  1: "#e11d48",
  2: "#f97316",
  3: "#eab308",
  4: "#22c55e",
  5: "#059669",
};
const LANG_COLORS: Record<string, string> = {
  english: "#4f46e5",
  hinglish: "#0ea5e9",
  hindi: "#10b981",
  mixed: "#8b5cf6",
};

const PAGE_SIZE = 15;

export function FeedbackExplorer({
  project,
  items,
  imports,
}: {
  project: Project;
  items: FeedbackItem[];
  imports: ImportRecord[];
}) {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState<string>("ALL");
  const [ratingFilter, setRatingFilter] = useState<string>("ALL");
  const [languageFilter, setLanguageFilter] = useState<string>("ALL");
  const [segmentFilter, setSegmentFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<FeedbackItem | null>(null);

  const uniqueSources = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.source).filter(Boolean) as string[])
      ).sort(),
    [items]
  );
  const uniqueSegments = useMemo(
    () =>
      Array.from(
        new Set(items.map((i) => i.userSegment).filter(Boolean) as string[])
      ).sort(),
    [items]
  );

  // Calculated metrics strictly in code (never invented)
  const analytics = useMemo(() => {
    const ratedItems = items.filter((i) => i.rating !== null);
    const avgRating =
      ratedItems.length > 0
        ? (
            ratedItems.reduce((acc, i) => acc + (i.rating ?? 0), 0) /
            ratedItems.length
          ).toFixed(2)
        : null;

    const totalPiiMasked = items.reduce((acc, i) => acc + i.piiMaskedCount, 0);
    const totalDuplicatesRemoved = imports.reduce(
      (acc, imp) => acc + imp.duplicatesRemoved,
      0
    );

    const sourceMap = new Map<string, number>();
    const ratingMap = new Map<number, number>([
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
      [5, 0],
    ]);
    const langMap = new Map<string, number>();
    const dateMap = new Map<string, number>();

    for (const item of items) {
      const src = item.source || "Unspecified";
      sourceMap.set(src, (sourceMap.get(src) ?? 0) + 1);

      if (item.rating !== null) {
        const rounded = Math.min(5, Math.max(1, Math.round(item.rating)));
        ratingMap.set(rounded, (ratingMap.get(rounded) ?? 0) + 1);
      }

      langMap.set(item.languageHint, (langMap.get(item.languageHint) ?? 0) + 1);

      if (item.feedbackDate) {
        dateMap.set(
          item.feedbackDate,
          (dateMap.get(item.feedbackDate) ?? 0) + 1
        );
      }
    }

    const bySource = Array.from(sourceMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const byRating = Array.from(ratingMap.entries()).map(([rating, count]) => ({
      rating: `${rating}★`,
      rawRating: rating,
      count,
    }));

    const byLanguage = Array.from(langMap.entries()).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      rawName: name,
      value,
      color: LANG_COLORS[name] ?? "#64748b",
    }));

    const byDate = Array.from(dateMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({
        date: date.slice(5),
        count,
      }));

    return {
      avgRating,
      ratedCount: ratedItems.length,
      totalPiiMasked,
      totalDuplicatesRemoved,
      bySource,
      byRating,
      byLanguage,
      byDate,
    };
  }, [items, imports]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (
        sourceFilter !== "ALL" &&
        (item.source || "Unspecified") !== sourceFilter
      ) {
        return false;
      }
      if (ratingFilter !== "ALL") {
        if (item.rating === null) return false;
        if (String(Math.round(item.rating)) !== ratingFilter) return false;
      }
      if (languageFilter !== "ALL" && item.languageHint !== languageFilter) {
        return false;
      }
      if (
        segmentFilter !== "ALL" &&
        (item.userSegment || "Unspecified") !== segmentFilter
      ) {
        return false;
      }
      if (q) {
        const haystack =
          `${item.feedbackCode} ${item.cleanedText} ${item.source ?? ""} ${item.userSegment ?? ""}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, sourceFilter, ratingFilter, languageFilter, segmentFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const hasActiveFilters =
    search !== "" ||
    sourceFilter !== "ALL" ||
    ratingFilter !== "ALL" ||
    languageFilter !== "ALL" ||
    segmentFilter !== "ALL";

  function resetFilters() {
    setSearch("");
    setSourceFilter("ALL");
    setRatingFilter("ALL");
    setLanguageFilter("ALL");
    setSegmentFilter("ALL");
    setPage(1);
  }

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <PipelineStageGraphic activeStep="explore" />
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Database className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            No feedback imported yet
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Upload a CSV/Excel file, paste customer reviews, or load our
            44-row sample dataset (dummy data) to populate your evidence table.
          </p>
          <div className="mt-6">
            <Link
              href={`/projects/${project.id}/import`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <UploadCloud className="h-4 w-4" />
              Go to Import & Clean
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PipelineStageGraphic activeStep="explore" />

      {/* Guardrail warning when < 30 items */}
      {items.length < MINIMUM_FEEDBACK_THRESHOLD && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">
                Low Sample Warning: {items.length} /{" "}
                {MINIMUM_FEEDBACK_THRESHOLD} recommended items
              </p>
              <p className="text-amber-800">
                Fewer than {MINIMUM_FEEDBACK_THRESHOLD} feedback items may
                produce brittle SWOT and theme insights in Phase 2.
              </p>
            </div>
          </div>
          <Link
            href={`/projects/${project.id}/import`}
            className="rounded-xl bg-amber-600 px-3.5 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Import More Data
          </Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Clean Feedback Items
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {items.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {analytics.totalDuplicatesRemoved} duplicates stripped
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Average Rating
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.avgRating ? `${analytics.avgRating} / 5` : "Not enough data"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Calculated from {analytics.ratedCount} rated items
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              PII Redacted
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-indigo-700 tabular-nums">
            {analytics.totalPiiMasked}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Emails & phone numbers masked
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Language Coverage
            </span>
            <OriginBadge origin="From data" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {analytics.byLanguage.length}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {analytics.byLanguage.map((l) => `${l.name} (${l.value})`).join(" • ")}
          </p>
        </div>
      </div>

      {/* Interactive Recharts Visual Analytics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Source Breakdown */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Feedback by Source
              </h3>
              <p className="text-[11px] text-slate-500">
                Click a bar to filter table
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.bySource}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[8, 8, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    if (entry?.name) {
                      setSourceFilter((prev) =>
                        prev === entry.name ? "ALL" : String(entry.name)
                      );
                      setPage(1);
                    }
                  }}
                >
                  {analytics.bySource.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={SOURCE_COLORS[idx % SOURCE_COLORS.length]}
                      opacity={
                        sourceFilter === "ALL" || sourceFilter === entry.name
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Rating Distribution */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Rating Distribution
              </h3>
              <p className="text-[11px] text-slate-500">
                Click a star bar to inspect reviews
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>
          {analytics.ratedCount === 0 ? (
            <div className="flex h-52 items-center justify-center text-xs text-slate-500">
              Not enough data (no ratings mapped)
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.byRating}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="rating"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "#f8fafc" }}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    radius={[8, 8, 0, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      if (entry?.rawRating) {
                        const val = String(entry.rawRating);
                        setRatingFilter((prev) => (prev === val ? "ALL" : val));
                        setPage(1);
                      }
                    }}
                  >
                    {analytics.byRating.map((entry) => (
                      <Cell
                        key={entry.rating}
                        fill={RATING_COLORS[entry.rawRating] ?? "#64748b"}
                        opacity={
                          ratingFilter === "ALL" ||
                          ratingFilter === String(entry.rawRating)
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

        {/* Volume Over Time + Language Split */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Volume & Language Mix
              </h3>
              <p className="text-[11px] text-slate-500">
                Daily trend & detected script
              </p>
            </div>
            <OriginBadge origin="From data" />
          </div>

          <div className="grid grid-cols-5 items-center gap-2">
            <div className="col-span-3 h-44">
              {analytics.byDate.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">
                  No dates mapped
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.byDate}
                    margin={{ top: 6, right: 6, left: -26, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "#94a3b8" }}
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
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      fill="url(#volGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="col-span-2 h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.byLanguage}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={28}
                    outerRadius={50}
                    paddingAngle={3}
                  >
                    {analytics.byLanguage.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "11px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap gap-2">
            {analytics.byLanguage.map((lang) => (
              <button
                key={lang.rawName}
                type="button"
                onClick={() => {
                  setLanguageFilter((prev) =>
                    prev === lang.rawName ? "ALL" : lang.rawName
                  );
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                  languageFilter === lang.rawName
                    ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: lang.color }}
                />
                {lang.name}: {lang.value}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search & Filters + Feedback Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by feedback ID (e.g. FB-004), keyword, Hindi/Hinglish text..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Sources</option>
              {uniqueSources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Ratings</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={String(r)}>
                  {r} ★
                </option>
              ))}
            </select>

            <select
              value={languageFilter}
              onChange={(e) => {
                setLanguageFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Languages</option>
              <option value="english">English</option>
              <option value="hinglish">Hinglish</option>
              <option value="hindi">Hindi</option>
              <option value="mixed">Mixed</option>
            </select>

            {uniqueSegments.length > 0 && (
              <select
                value={segmentFilter}
                onChange={(e) => {
                  setSegmentFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <option value="ALL">All Segments</option>
                {uniqueSegments.map((seg) => (
                  <option key={seg} value={seg}>
                    {seg}
                  </option>
                ))}
              </select>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <FilterX className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Cleaned Feedback</th>
                <th className="px-4 py-3">Language</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Origin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {pagedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    No feedback items match your current filters.
                  </td>
                </tr>
              ) : (
                pagedItems.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedItem(item)}
                    className="cursor-pointer transition hover:bg-indigo-50/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-bold text-indigo-700">
                      {item.feedbackCode}
                    </td>
                    <td className="max-w-md px-4 py-3 text-slate-800">
                      <p className="line-clamp-2 leading-relaxed">
                        {item.cleanedText}
                      </p>
                      {item.piiMaskedCount > 0 && (
                        <span className="mt-1 inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          <ShieldCheck className="h-3 w-3" />
                          {item.piiMaskedCount} PII masked
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                        <Languages className="h-3 w-3" />
                        {item.languageHint}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums">
                      {item.rating !== null ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {item.rating}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {item.source ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {item.userSegment ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-500">
                      {item.feedbackDate ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <OriginBadge origin={item.originLabel} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-600">
          <span>
            Showing{" "}
            <strong className="font-mono tabular-nums">
              {filteredItems.length === 0
                ? 0
                : (safePage - 1) * PAGE_SIZE + 1}
              –{Math.min(safePage * PAGE_SIZE, filteredItems.length)}
            </strong>{" "}
            of{" "}
            <strong className="font-mono tabular-nums">
              {filteredItems.length}
            </strong>{" "}
            items
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="px-2 font-mono text-[11px] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Evidence Detail Slide-Over Drawer */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setSelectedItem(null)}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-indigo-700">
                    {selectedItem.feedbackCode}
                  </span>
                  <OriginBadge origin={selectedItem.originLabel} />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cleaned & Masked Verbatim
                </p>
                <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900">
                  {selectedItem.cleanedText}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Tag className="h-3 w-3" /> Source
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedItem.source ?? "Not provided"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <User className="h-3 w-3" /> User Segment
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {selectedItem.userSegment ?? "Not provided"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Star className="h-3 w-3" /> Rating
                  </p>
                  <p className="mt-1 font-mono font-semibold text-slate-900">
                    {selectedItem.rating !== null
                      ? `${selectedItem.rating} / 5`
                      : "Not provided"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Calendar className="h-3 w-3" /> Feedback Date
                  </p>
                  <p className="mt-1 font-mono font-semibold text-slate-900">
                    {selectedItem.feedbackDate ?? "Not provided"}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-indigo-950">
                  <ShieldCheck className="h-4 w-4 text-indigo-600" />
                  Cleaning & Privacy Audit
                </p>
                <ul className="mt-2 space-y-1 text-indigo-900/80">
                  <li>
                    Language detected:{" "}
                    <strong className="capitalize">
                      {selectedItem.languageHint}
                    </strong>
                  </li>
                  <li>
                    PII occurrences masked:{" "}
                    <strong>{selectedItem.piiMaskedCount}</strong>{" "}
                    {selectedItem.piiTypes.length > 0
                      ? `(${selectedItem.piiTypes.join(", ")})`
                      : ""}
                  </li>
                  <li>
                    Canonical hash:{" "}
                    <span className="font-mono text-[11px]">
                      {selectedItem.textHash}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
              In Phase 2, this verified feedback ID ({selectedItem.feedbackCode})
              can be cited directly by SWOT points and Themes.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
