"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import { SAMPLE_PROJECT_DEFAULTS } from "@/lib/sample-data/voc-sample";
import type { Project } from "@/lib/types";

export function ProjectSetupForm({
  existingProject,
}: {
  existingProject?: Project;
}) {
  const router = useRouter();
  const isEditing = Boolean(existingProject);

  const [company, setCompany] = useState(existingProject?.company ?? "");
  const [product, setProduct] = useState(existingProject?.product ?? "");
  const [industry, setIndustry] = useState(existingProject?.industry ?? "");
  const [businessGoal, setBusinessGoal] = useState(
    existingProject?.businessGoal ?? ""
  );
  const [targetUsers, setTargetUsers] = useState(
    existingProject?.targetUsers ?? ""
  );
  const [competitors, setCompetitors] = useState(
    existingProject?.competitors ?? ""
  );
  const [marketNotes, setMarketNotes] = useState(
    existingProject?.marketNotes ?? ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  function fillSampleDefaults() {
    setCompany(SAMPLE_PROJECT_DEFAULTS.company);
    setProduct(SAMPLE_PROJECT_DEFAULTS.product);
    setIndustry(SAMPLE_PROJECT_DEFAULTS.industry);
    setBusinessGoal(SAMPLE_PROJECT_DEFAULTS.businessGoal);
    setTargetUsers(SAMPLE_PROJECT_DEFAULTS.targetUsers);
    setCompetitors(SAMPLE_PROJECT_DEFAULTS.competitors ?? "");
    setMarketNotes(SAMPLE_PROJECT_DEFAULTS.marketNotes ?? "");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedSuccess(false);
    setSaving(true);

    try {
      const endpoint = isEditing
        ? `/api/projects/${existingProject!.id}`
        : "/api/projects";
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company,
          product,
          industry,
          businessGoal,
          targetUsers,
          competitors: competitors || null,
          marketNotes: marketNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to save project.");
      }

      if (isEditing) {
        setSavedSuccess(true);
        router.refresh();
      } else {
        router.push(`/projects/${data.project.id}/import`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save project.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                {isEditing ? "Project Context & Setup" : "Create VoC Project"}
              </h2>
              <OriginBadge origin="Entered by user" />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Define product context so future SWOT, theme clustering, and RICE
              scores stay grounded in your business goals.
            </p>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={fillSampleDefaults}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Prefill Sample (Dummy Data)
          </button>
        )}
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedSuccess && (
        <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Project setup updated successfully.
          </span>
          <button
            type="button"
            onClick={() =>
              router.push(`/projects/${existingProject!.id}/import`)
            }
            className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
          >
            Go to Import
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Company Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="e.g., NovaPay Fintech"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Product Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            placeholder="e.g., NovaPay UPI & Expense App"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Industry / Domain <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder="e.g., Consumer Fintech / B2B SaaS / EdTech / E-commerce"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Primary Business Goal <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            rows={2}
            value={businessGoal}
            onChange={(e) => setBusinessGoal(e.target.value)}
            placeholder="e.g., Increase Day-30 retention by 18% and reduce onboarding drop-offs."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Target Users & Segments <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            rows={2}
            value={targetUsers}
            onChange={(e) => setTargetUsers(e.target.value)}
            placeholder="e.g., College students, salaried professionals, and SMB merchants in Tier-1/2 cities."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Competitors <span className="text-slate-400">(Optional)</span>
          </label>
          <input
            type="text"
            value={competitors}
            onChange={(e) => setCompetitors(e.target.value)}
            placeholder="e.g., PhonePe, Google Pay, Paytm"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Market & Competitor Notes{" "}
            <span className="text-slate-400">(Optional)</span>
          </label>
          <input
            type="text"
            value={marketNotes}
            onChange={(e) => setMarketNotes(e.target.value)}
            placeholder="e.g., Competitor X launched UPI Lite voice alerts"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-500/15"
          />
        </div>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
        <span>
          <strong>SWOT Guardrail:</strong> In Phase 2, Opportunities & Threats
          require competitor or market notes here; if left blank, they will be
          explicitly marked as <em>AI hypotheses to validate</em>.
        </span>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              {isEditing ? "Save Setup Changes" : "Save & Continue to Import"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
