"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Plus,
  Sparkles,
  LogOut,
  FolderKanban,
  ArrowRight,
  AlertTriangle,
  Database,
  Trash2,
  Loader2,
  UploadCloud,
  TableProperties,
  Settings,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import { MINIMUM_FEEDBACK_THRESHOLD } from "@/lib/cleaning/feedback-cleaner";
import { SAMPLE_PROJECT_DEFAULTS } from "@/lib/sample-data/voc-sample";
import type { Project, UserSession } from "@/lib/types";

export function ProjectsDashboard({
  initialProjects,
  user,
}: {
  initialProjects: Project[];
  user: UserSession;
}) {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [creatingSample, setCreatingSample] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalFeedback = projects.reduce(
    (sum, p) => sum + (p.feedbackCount ?? 0),
    0
  );

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleCreateSampleProject() {
    setError(null);
    setCreatingSample(true);
    try {
      const createRes = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(SAMPLE_PROJECT_DEFAULTS),
      });
      const createData = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createData.error ?? "Failed to create sample project.");
      }

      const projectId = createData.project.id as string;
      const importRes = await fetch(`/api/projects/${projectId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "sample" }),
      });
      const importData = await importRes.json();
      if (!importRes.ok) {
        throw new Error(importData.error ?? "Failed to load sample dataset.");
      }

      router.push(`/projects/${projectId}/feedback`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to initialize sample project."
      );
    } finally {
      setCreatingSample(false);
    }
  }

  async function handleDeleteProject(projectId: string) {
    setDeletingId(projectId);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to delete project.");
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f8fc]">
      {/* Top Navbar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">VoC Copilot</h1>
              <p className="text-xs text-slate-500">
                Customer Evidence Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium sm:inline-flex ${
                user.mode === "supabase"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {user.mode === "supabase"
                ? "Supabase RLS"
                : "Local Sandbox Mode"}
            </span>
            <span className="hidden text-xs text-slate-600 md:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero / KPI summary */}
        <div className="relative mb-8 overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-lg sm:p-8">
          <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-indigo-200">
                Phase 1 • Login, Project Setup, CSV Import, Cleaning & Feedback Table
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Your Product Feedback Workspaces
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
                Create a product workspace, upload CSV/Excel or pasted feedback,
                automatically strip PII & duplicates, and inspect verified
                feedback items.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleCreateSampleProject}
                disabled={creatingSample}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
              >
                {creatingSample ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Launch Sample Project (Dummy Data)
              </button>

              <Link
                href="/projects/new"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-400"
              >
                <Plus className="h-4 w-4" />
                New Project
              </Link>
            </div>
          </div>

          <div className="relative z-10 mt-6 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-400">Active Projects</p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums">
                {projects.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Cleaned Feedback Items</p>
              <p className="mt-0.5 font-mono text-2xl font-bold tabular-nums">
                {totalFeedback}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-slate-400">Data Integrity Policy</p>
              <p className="mt-1 text-xs font-medium text-emerald-300">
                PII Masked • Duplicates Removed • Hindi/Hinglish Ready
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Empty State */}
        {projects.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <FolderKanban className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              No VoC projects yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              Start by defining your product and business goal, or launch our
              sample NovaPay UPI dataset (clearly labelled as dummy data) to
              explore the cleaning pipeline right away.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/projects/new"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Your First Project
              </Link>
              <button
                type="button"
                onClick={handleCreateSampleProject}
                disabled={creatingSample}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60"
              >
                {creatingSample ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Try Sample Dataset (Dummy Data)
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => {
              const count = project.feedbackCount ?? 0;
              const isLowCount = count > 0 && count < MINIMUM_FEEDBACK_THRESHOLD;
              return (
                <div
                  key={project.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                          {project.industry}
                        </span>
                        <h3 className="mt-0.5 text-lg font-bold text-slate-900">
                          {project.product}
                        </h3>
                        <p className="text-xs font-medium text-slate-500">
                          {project.company}
                        </p>
                      </div>
                      <OriginBadge origin="Entered by user" />
                    </div>

                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Goal:
                      </span>{" "}
                      {project.businessGoal}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                        {count} feedback items
                      </span>
                      {count === 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                          Needs import
                        </span>
                      )}
                      {isLowCount && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                          <AlertTriangle className="h-3 w-3" />
                          &lt; 30 items
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/projects/${project.id}/setup`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Setup
                      </Link>
                      <Link
                        href={`/projects/${project.id}/import`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        Import
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteProject(project.id)}
                        disabled={deletingId === project.id}
                        title="Delete project"
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        {deletingId === project.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <Link
                      href={
                        count > 0
                          ? `/projects/${project.id}/feedback`
                          : `/projects/${project.id}/import`
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {count > 0 ? (
                        <>
                          <TableProperties className="h-3.5 w-3.5" />
                          Open Table
                        </>
                      ) : (
                        <>
                          Upload CSV
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
