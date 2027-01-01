"use client";

import { useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  FileDown,
  Printer,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Quote,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import { MINIMUM_FEEDBACK_THRESHOLD } from "@/lib/cleaning/feedback-cleaner";
import type { ProductMetricsSummary } from "@/lib/data/phase3-repository";
import type {
  EvalRunRecord,
  FeedbackItem,
  FrameworkScoreRecord,
  ImportRecord,
  Opportunity,
  Project,
  ReportRecord,
  RoadmapItem,
  SwotPoint,
  Theme,
} from "@/lib/types";

function toPdfSafeText(text: string): string {
  // jsPDF's built-in Helvetica handles Latin-1; preserve readable fallback if Devanagari is present
  if (/[\u0900-\u097F]/.test(text)) {
    return `${text.replace(/[^\x20-\x7E]/g, "").trim() || "[Hindi/Devanagari verbatim]"} (see HTML/Print view for Devanagari script)`;
  }
  return text.replace(/[^\x20-\x7E]/g, " ");
}

export function ReportWorkspace({
  project,
  imports,
  feedbackItems,
  approvedSwot,
  approvedThemes,
  approvedOpportunities,
  riceScores,
  approvedRoadmap,
  initialReports,
  metrics,
  latestEvalRun,
}: {
  project: Project;
  imports: ImportRecord[];
  feedbackItems: FeedbackItem[];
  approvedSwot: SwotPoint[];
  approvedThemes: Theme[];
  approvedOpportunities: Opportunity[];
  riceScores: FrameworkScoreRecord[];
  approvedRoadmap: RoadmapItem[];
  initialReports: ReportRecord[];
  metrics: ProductMetricsSummary;
  latestEvalRun?: EvalRunRecord | null;
}) {
  const [reports, setReports] = useState<ReportRecord[]>(initialReports);
  const [downloading, setDownloading] = useState(false);

  const scoreByOppId = useMemo(
    () =>
      new Map(
        riceScores
          .filter((s) => s.framework === "rice")
          .map((s) => [s.opportunityId, s])
      ),
    [riceScores]
  );

  const getFrameworkScore = (
    oppId: string,
    fw: FrameworkScoreRecord["framework"]
  ) => riceScores.find((s) => s.opportunityId === oppId && s.framework === fw);

  // Collect all cited Feedback IDs across approved SWOT, Themes, Opportunities, and Roadmap
  const citedFeedbackItems = useMemo(() => {
    const citedCodes = new Set<string>();
    const citedIds = new Set<string>();
    for (const s of approvedSwot) {
      for (const e of s.evidence) {
        citedIds.add(e.feedbackId);
        citedCodes.add(e.feedbackCode);
      }
    }
    for (const t of approvedThemes) {
      for (const q of t.verifiedQuotes) {
        citedIds.add(q.feedbackId);
        citedCodes.add(q.feedbackCode);
      }
    }
    for (const o of approvedOpportunities) {
      for (const e of o.evidence) {
        citedIds.add(e.feedbackId);
        citedCodes.add(e.feedbackCode);
      }
    }
    for (const r of approvedRoadmap) {
      for (const c of r.evidenceCodes) citedCodes.add(c);
    }

    return feedbackItems.filter(
      (f) => citedIds.has(f.id) || citedCodes.has(f.feedbackCode)
    );
  }, [
    feedbackItems,
    approvedSwot,
    approvedThemes,
    approvedOpportunities,
    approvedRoadmap,
  ]);

  const totalDuplicatesRemoved = imports.reduce(
    (acc, i) => acc + i.duplicatesRemoved,
    0
  );
  const totalPiiMasked = imports.reduce((acc, i) => acc + i.piiMaskedCount, 0);

  async function handleDownloadPdf() {
    setDownloading(true);
    try {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      let y = 56;

      // 1. Cover Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 120, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.text(toPdfSafeText(`${project.product} — VoC Executive Report`), 40, 52);
      doc.setFontSize(11);
      doc.setTextColor(199, 210, 254);
      doc.text(
        toPdfSafeText(
          `${project.company} | ${project.industry} | Generated ${new Date().toLocaleDateString()}`
        ),
        40,
        76
      );
      doc.setFontSize(9);
      doc.text(
        "Evidence-Backed Product Decisions (Only Approved Items Included)",
        40,
        96
      );

      y = 148;
      doc.setTextColor(15, 23, 42);

      // 2. Executive Summary
      doc.setFontSize(13);
      doc.text("1. Executive Summary", 40, y);
      y += 16;
      doc.setFontSize(10);
      const execLines = doc.splitTextToSize(
        toPdfSafeText(
          `Goal: ${project.businessGoal}. Analyzed ${feedbackItems.length} cleaned feedback items across ${imports.length} import batch(es). Approved ${approvedSwot.length} SWOT points, ${approvedThemes.length} themes, ${approvedOpportunities.length} opportunities, and ${approvedRoadmap.length} roadmap initiatives.`
        ),
        pageWidth - 80
      );
      doc.text(execLines, 40, y);
      y += execLines.length * 14 + 12;

      // 3. Data Sources & Limitations
      doc.setFontSize(13);
      doc.text("2. Data Sources & Limitations", 40, y);
      y += 16;
      doc.setFontSize(10);
      const limitations: string[] = [
        `Feedback count: ${feedbackItems.length} clean items (${totalDuplicatesRemoved} duplicates removed, ${totalPiiMasked} PII redactions applied).`,
      ];
      if (feedbackItems.length < MINIMUM_FEEDBACK_THRESHOLD) {
        limitations.push(
          `WARNING: Fewer than ${MINIMUM_FEEDBACK_THRESHOLD} feedback items available.`
        );
      }
      if (!project.competitors && !project.marketNotes) {
        limitations.push(
          "No competitor or market notes supplied; SWOT Opportunities & Threats are marked as AI hypotheses to validate."
        );
      }
      const limLines = doc.splitTextToSize(
        toPdfSafeText(limitations.join(" ")),
        pageWidth - 80
      );
      doc.text(limLines, 40, y);
      y += limLines.length * 14 + 12;

      // 4. Approved SWOT Table
      doc.setFontSize(13);
      doc.text("3. Approved SWOT Analysis", 40, y);
      y += 8;
      autoTable(doc, {
        startY: y,
        head: [["Quadrant", "Title", "Mentions", "Confidence", "Origin"]],
        body:
          approvedSwot.length > 0
            ? approvedSwot.map((s) => [
                s.quadrant.toUpperCase(),
                toPdfSafeText(
                  s.isHypothesis ? `${s.title} [AI hypothesis]` : s.title
                ),
                String(s.mentionCount),
                s.confidence,
                s.originLabel,
              ])
            : [["—", "No approved SWOT points", "0", "—", "—"]],
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [79, 70, 229] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

      // 5. Approved Themes & Pain Points
      if (y > 680) {
        doc.addPage();
        y = 50;
      }
      doc.setFontSize(13);
      doc.text("4. Approved Themes & Verified Quotes", 40, y);
      y += 8;
      autoTable(doc, {
        startY: y,
        head: [["Theme", "Mentions", "Severity", "Sentiment", "Sample Cited Quote"]],
        body:
          approvedThemes.length > 0
            ? approvedThemes.map((t) => [
                toPdfSafeText(t.name),
                `${t.mentionCount} (${t.percentage}%)`,
                t.severity,
                t.sentiment,
                toPdfSafeText(
                  t.verifiedQuotes[0]
                    ? `${t.verifiedQuotes[0].feedbackCode}: "${t.verifiedQuotes[0].quote}"`
                    : "Not enough data"
                ),
              ])
            : [["—", "0", "—", "—", "No approved themes"]],
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [16, 185, 129] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

      // 6. RICE Prioritisation Table
      if (y > 680) {
        doc.addPage();
        y = 50;
      }
      doc.setFontSize(13);
      doc.text("5. Prioritisation Frameworks (Approved Opportunities)", 40, y);
      y += 8;
      autoTable(doc, {
        startY: y,
        head: [["Opportunity", "RICE", "ICE", "MoSCoW", "Value/Effort", "Kano"]],
        body:
          approvedOpportunities.length > 0
            ? approvedOpportunities.map((o) => {
                const rice = scoreByOppId.get(o.id);
                const ice = getFrameworkScore(o.id, "ice");
                const moscow = getFrameworkScore(o.id, "moscow");
                const ve = getFrameworkScore(o.id, "value_vs_effort");
                const kano = getFrameworkScore(o.id, "kano");
                return [
                  toPdfSafeText(o.title),
                  rice?.calculatedScore !== null && rice?.calculatedScore !== undefined
                    ? String(rice.calculatedScore)
                    : "Not enough data",
                  ice?.calculatedScore !== null && ice?.calculatedScore !== undefined
                    ? String(ice.calculatedScore)
                    : "—",
                  toPdfSafeText(moscow?.categoryLabel ?? "—"),
                  toPdfSafeText(ve?.categoryLabel ?? "—"),
                  toPdfSafeText(kano?.categoryLabel ?? "—"),
                ];
              })
            : [["No approved opportunities", "—", "—", "—", "—", "—"]],
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [79, 70, 229] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

      // 7. Roadmap & Success Metrics
      if (y > 680) {
        doc.addPage();
        y = 50;
      }
      doc.setFontSize(13);
      doc.text("6. Approved Roadmap (Now / Next / Later) & Success Metrics", 40, y);
      y += 8;
      autoTable(doc, {
        startY: y,
        head: [["Horizon", "Initiative", "Reason", "Success Metric"]],
        body:
          approvedRoadmap.length > 0
            ? approvedRoadmap.map((r) => [
                r.bucket.toUpperCase(),
                toPdfSafeText(r.title),
                toPdfSafeText(r.reason),
                toPdfSafeText(r.successMetric),
              ])
            : [["—", "No approved roadmap items", "—", "—"]],
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [5, 150, 105] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

      // 8. Appendix of Cited Feedback IDs
      if (y > 680) {
        doc.addPage();
        y = 50;
      }
      doc.setFontSize(13);
      doc.text("7. Evaluation Results & Cited Feedback Appendix", 40, y);
      y += 14;
      doc.setFontSize(9.5);
      doc.text(
        latestEvalRun
          ? `Eval (${latestEvalRun.promptVersion}, ${latestEvalRun.totalItems} items): Theme Precision ${latestEvalRun.themePrecision}%, Recall ${latestEvalRun.themeRecall}%, Sentiment Acc ${latestEvalRun.sentimentAccuracy}%, Quote Validity ${latestEvalRun.quoteValidityRate}%.`
          : "Evaluation Results: No eval runs recorded yet.",
        40,
        y
      );
      y += 12;
      autoTable(doc, {
        startY: y,
        head: [["Feedback ID", "Source", "Rating", "Language", "Cleaned Verbatim"]],
        body:
          citedFeedbackItems.length > 0
            ? citedFeedbackItems.map((f) => [
                f.feedbackCode,
                toPdfSafeText(f.source ?? "—"),
                f.rating !== null ? String(f.rating) : "—",
                f.languageHint,
                toPdfSafeText(f.cleanedText),
              ])
            : [["—", "—", "—", "—", "No cited feedback items"]],
        styles: { fontSize: 8 },
        headStyles: { fillColor: [51, 65, 85] },
      });

      const safeFilename = `${project.product.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-voc-report.pdf`;
      doc.save(safeFilename);

      const res = await fetch(`/api/projects/${project.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${project.product} Executive PDF Report`,
          summaryStats: {
            approvedSwot: approvedSwot.length,
            approvedThemes: approvedThemes.length,
            approvedOpportunities: approvedOpportunities.length,
            approvedRoadmap: approvedRoadmap.length,
            citedFeedbackCount: citedFeedbackItems.length,
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setReports((prev) => [data.report, ...prev]);
      }
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Export Toolbar */}
      <div className="no-print flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Executive PDF Report Preview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Strict approval filter active: only{" "}
            <strong>approved</strong> SWOT points, themes, opportunities, and
            roadmap items appear below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Vector PDF (Hindi Unicode)
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            Download PDF Report
          </button>
        </div>
      </div>

      {/* Printable Report Document */}
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        {/* 1. Cover */}
        <header className="bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-8 text-white sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-200">
            <span className="font-mono uppercase tracking-wider">
              VoC Copilot • Executive Decision Report
            </span>
            <span>{new Date().toLocaleDateString()}</span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">
            {project.product}
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {project.company} • {project.industry}
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 text-xs sm:grid-cols-2">
            <div>
              <p className="text-slate-400">Business Goal</p>
              <p className="mt-1 text-slate-100">{project.businessGoal}</p>
            </div>
            <div>
              <p className="text-slate-400">Target Users</p>
              <p className="mt-1 text-slate-100">{project.targetUsers}</p>
            </div>
          </div>
        </header>

        <div className="space-y-8 p-8 sm:p-10">
          {/* 2. Executive Summary */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              1. Executive Summary
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-[11px] text-slate-500">Feedback Analyzed</p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {feedbackItems.length}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="text-[11px] text-emerald-700">Approved Themes</p>
                <p className="mt-1 font-mono text-xl font-bold text-emerald-900">
                  {approvedThemes.length}
                </p>
              </div>
              <div className="rounded-2xl bg-indigo-50 p-4">
                <p className="text-[11px] text-indigo-700">
                  Approved Opportunities
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-indigo-900">
                  {approvedOpportunities.length}
                </p>
              </div>
              <div className="rounded-2xl bg-sky-50 p-4">
                <p className="text-[11px] text-sky-700">
                  Approved Roadmap Items
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-sky-900">
                  {approvedRoadmap.length}
                </p>
              </div>
            </div>
          </section>

          {/* 3. Data Sources & Limitations */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              2. Data Sources & Limitations
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-slate-700">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>
                  Ingested <strong>{imports.length}</strong> batch(es):{" "}
                  {imports.map((i) => i.filename).join(", ") || "None"}.{" "}
                  {totalDuplicatesRemoved} duplicate rows removed;{" "}
                  {totalPiiMasked} PII occurrences redacted before analysis.
                </span>
              </li>
              {feedbackItems.length < MINIMUM_FEEDBACK_THRESHOLD && (
                <li className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Limitation: Fewer than {MINIMUM_FEEDBACK_THRESHOLD} feedback
                    items ({feedbackItems.length} total).
                  </span>
                </li>
              )}
              {!project.competitors && !project.marketNotes && (
                <li className="flex items-center gap-2 text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Limitation: No competitor or market notes supplied;
                    Opportunities & Threats are marked as AI hypotheses to
                    validate.
                  </span>
                </li>
              )}
            </ul>
          </section>

          {/* 4. Approved SWOT */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              3. Approved SWOT Analysis
            </h2>
            {approvedSwot.length === 0 ? (
              <p className="mt-3 text-xs italic text-slate-500">
                No approved SWOT points yet.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {approvedSwot.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-slate-200 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {s.quadrant}
                      </span>
                      <OriginBadge origin={s.originLabel} />
                      <span className="font-mono text-[11px] font-semibold text-slate-600">
                        {s.mentionCount} mentions
                      </span>
                    </div>
                    <p className="mt-2 font-bold text-slate-900">{s.title}</p>
                    <p className="mt-1 text-slate-600">{s.description}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Approved Top Pain Points & Themes with Quotes */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              4. Approved Themes & Pain Points with Verified Quotes
            </h2>
            {approvedThemes.length === 0 ? (
              <p className="mt-3 text-xs italic text-slate-500">
                No approved themes yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {approvedThemes.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-slate-200 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {t.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-indigo-700">
                          {t.mentionCount} mentions ({t.percentage}%)
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">
                          {t.severity}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">
                          {t.sentiment}
                        </span>
                      </div>
                    </div>
                    {t.verifiedQuotes[0] && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-slate-50 p-2.5 text-slate-700">
                        <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        <span>
                          <strong className="font-mono text-indigo-700">
                            {t.verifiedQuotes[0].feedbackCode}
                          </strong>
                          : &ldquo;{t.verifiedQuotes[0].quote}&rdquo;
                        </span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6. Framework Table (RICE + Phase 4 Frameworks) */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              5. Prioritisation Framework Table (Approved Opportunities)
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Opportunity</th>
                    <th className="px-4 py-2.5">RICE</th>
                    <th className="px-4 py-2.5">ICE</th>
                    <th className="px-4 py-2.5">MoSCoW</th>
                    <th className="px-4 py-2.5">Value vs Effort</th>
                    <th className="px-4 py-2.5">Kano</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {approvedOpportunities.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-slate-400"
                      >
                        No approved opportunities yet.
                      </td>
                    </tr>
                  ) : (
                    approvedOpportunities.map((opp) => {
                      const sc = scoreByOppId.get(opp.id);
                      const ice = getFrameworkScore(opp.id, "ice");
                      const moscow = getFrameworkScore(opp.id, "moscow");
                      const ve = getFrameworkScore(opp.id, "value_vs_effort");
                      const kano = getFrameworkScore(opp.id, "kano");
                      return (
                        <tr key={opp.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {opp.title}
                          </td>
                          <td className="px-4 py-2.5 font-mono font-bold text-indigo-700">
                            {sc?.calculatedScore ?? "Not enough data"}
                          </td>
                          <td className="px-4 py-2.5 font-mono">
                            {ice?.calculatedScore ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            {moscow?.categoryLabel ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            {ve?.categoryLabel ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            {kano?.categoryLabel ?? "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7 & 8. Final Decisions, Roadmap & Success Metrics */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              6. Final Decisions, Roadmap & Success Metrics (Approved Only)
            </h2>
            {approvedRoadmap.length === 0 ? (
              <p className="mt-3 text-xs italic text-slate-500">
                No approved roadmap items yet. Approve items on the Roadmap
                board to include them here.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {approvedRoadmap.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-slate-200 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {r.bucket}
                      </span>
                      <span className="font-bold text-slate-900">
                        {r.title}
                      </span>
                      <OriginBadge origin={r.originLabel} />
                    </div>
                    <p className="mt-1.5 text-slate-600">
                      <strong>Decision Rationale:</strong> {r.reason}
                    </p>
                    <p className="mt-1 text-emerald-900">
                      <strong>Success Metric:</strong> {r.successMetric}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 9. Product & Evaluation Results */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              7. Product Metrics & Evaluation Results
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <p className="text-slate-500">Upload → Approved Roadmap</p>
                <p className="mt-1 font-mono font-bold text-slate-900">
                  {metrics.minutesFromUploadToApprovedRoadmap !== null
                    ? `${metrics.minutesFromUploadToApprovedRoadmap} min`
                    : "Not enough data"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <p className="text-slate-500">AI Accepted Without Edits</p>
                <p className="mt-1 font-mono font-bold text-slate-900">
                  {metrics.aiAcceptanceRatePct !== null
                    ? `${metrics.aiAcceptanceRatePct}%`
                    : "Not enough data"}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3.5">
                <p className="text-slate-500">
                  Evals ({latestEvalRun ? latestEvalRun.promptVersion : "Not run"})
                </p>
                <p className="mt-1 font-mono font-bold text-slate-900">
                  {latestEvalRun
                    ? `P ${latestEvalRun.themePrecision}% • R ${latestEvalRun.themeRecall}% • Q ${latestEvalRun.quoteValidityRate}%`
                    : "Not enough data"}
                </p>
              </div>
            </div>
          </section>

          {/* 10. Appendix of Cited Feedback IDs */}
          <section>
            <h2 className="border-b border-slate-200 pb-2 text-lg font-bold text-slate-900">
              8. Appendix: Cited Feedback IDs ({citedFeedbackItems.length})
            </h2>
            {citedFeedbackItems.length === 0 ? (
              <p className="mt-3 text-xs italic text-slate-500">
                No feedback IDs cited in approved items yet.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">ID</th>
                      <th className="px-3.5 py-2.5">Source</th>
                      <th className="px-3.5 py-2.5">Rating</th>
                      <th className="px-3.5 py-2.5">Language</th>
                      <th className="px-3.5 py-2.5">Cleaned Feedback Text</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {citedFeedbackItems.map((f) => (
                      <tr key={f.id}>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono font-bold text-indigo-700">
                          {f.feedbackCode}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-600">
                          {f.source ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-mono">
                          {f.rating ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 capitalize text-slate-600">
                          {f.languageHint}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-800">
                          {f.cleanedText}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </article>

      {/* Download History */}
      {reports.length > 0 && (
        <div className="no-print rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Export History ({reports.length})
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-600">
            {reports.map((rep) => (
              <li
                key={rep.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {rep.title}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {new Date(rep.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
