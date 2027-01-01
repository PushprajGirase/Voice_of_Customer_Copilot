"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2,
  UploadCloud,
  TableProperties,
  Grid2x2,
  Tags,
  Lightbulb,
  LayoutDashboard,
  SlidersHorizontal,
  Map,
  FileText,
  FlaskConical,
  Webhook,
  ChevronLeft,
  LogOut,
  Menu,
  X,
  Database,
  Sparkles,
} from "lucide-react";
import type { Project, UserSession } from "@/lib/types";

interface WorkflowSidebarProps {
  project: Project;
  user: UserSession;
}

export function WorkflowSidebar({ project, user }: WorkflowSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    {
      step: 1,
      label: "Project Setup",
      href: `/projects/${project.id}/setup`,
      icon: Building2,
      phase: "Phase 1",
      active: true,
    },
    {
      step: 2,
      label: "Import & Clean",
      href: `/projects/${project.id}/import`,
      icon: UploadCloud,
      phase: "Phase 1",
      active: true,
    },
    {
      step: 3,
      label: "Feedback Table",
      href: `/projects/${project.id}/feedback`,
      icon: TableProperties,
      phase: "Phase 1",
      active: true,
      badge: project.feedbackCount ?? 0,
    },
    {
      step: 4,
      label: "SWOT Analysis",
      href: `/projects/${project.id}/swot`,
      icon: Grid2x2,
      phase: "Phase 2",
      active: true,
    },
    {
      step: 5,
      label: "Themes & Pain Points",
      href: `/projects/${project.id}/themes`,
      icon: Tags,
      phase: "Phase 2",
      active: true,
    },
    {
      step: 6,
      label: "Opportunities & RICE",
      href: `/projects/${project.id}/opportunities`,
      icon: Lightbulb,
      phase: "Phase 3",
      active: true,
    },
    {
      step: 7,
      label: "Dashboard",
      href: `/projects/${project.id}/dashboard`,
      icon: LayoutDashboard,
      phase: "Phase 3",
      active: true,
    },
    {
      step: 8,
      label: "Roadmap",
      href: `/projects/${project.id}/roadmap`,
      icon: Map,
      phase: "Phase 3",
      active: true,
    },
    {
      step: 9,
      label: "PDF Report",
      href: `/projects/${project.id}/report`,
      icon: FileText,
      phase: "Phase 3",
      active: true,
    },
    {
      step: 10,
      label: "ICE / MoSCoW / Kano",
      href: `/projects/${project.id}/prioritisation`,
      icon: SlidersHorizontal,
      phase: "Phase 4",
      active: true,
    },
    {
      step: 11,
      label: "Evals",
      href: `/projects/${project.id}/evals`,
      icon: FlaskConical,
      phase: "Phase 5",
      active: true,
    },
    {
      step: 12,
      label: "Schedules & Webhooks",
      href: `/projects/${project.id}/integrations`,
      icon: Webhook,
      phase: "Phase 5",
      active: true,
    },
  ];

  async function handleSignOut() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-950 text-slate-200">
      <div>
        {/* Brand header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-4">
          <Link href="/projects" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                VoC Copilot
              </p>
              <p className="text-[10px] font-medium text-slate-400">
                Evidence-Backed PM
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Active project pill */}
        <div className="border-b border-slate-800/80 px-4 py-3">
          <Link
            href="/projects"
            className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            All Projects
          </Link>
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
            <p className="truncate text-xs font-semibold text-white">
              {project.product}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {project.company} • {project.industry}
            </p>
          </div>
        </div>

        {/* Workflow steps */}
        <div className="px-3 py-4">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workflow Pipeline
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isCurrent = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium transition ${
                    isCurrent
                      ? "bg-indigo-600 text-white shadow-sm"
                      : item.active
                        ? "text-slate-300 hover:bg-slate-900 hover:text-white"
                        : "text-slate-500 hover:bg-slate-900/60 hover:text-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${
                        isCurrent
                          ? "bg-white/20 text-white"
                          : item.active
                            ? "bg-slate-800 text-slate-300"
                            : "bg-slate-900 text-slate-600"
                      }`}
                    >
                      {item.step}
                    </span>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>

                  {typeof item.badge === "number" ? (
                    <span
                      className={`ml-2 rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isCurrent
                          ? "bg-white/20 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : !item.active ? (
                    <span className="ml-2 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                      {item.phase}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer: Mode & User */}
      <div className="border-t border-slate-800/80 p-3 space-y-2.5">
        <div
          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] ${
            user.mode === "supabase"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}
        >
          <Database className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate font-medium">
            {user.mode === "supabase"
              ? "Supabase RLS Connected"
              : "Local Sandbox Mode"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/90 px-2.5 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              {user.email}
            </p>
            <p className="text-[10px] text-slate-400">Phase 1 Active</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={loggingOut}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <p className="text-sm font-bold text-slate-900">{project.product}</p>
            <p className="text-[11px] text-slate-500">{project.company}</p>
          </div>
        </div>
        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
          {project.feedbackCount ?? 0} items
        </span>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-68 lg:flex-col">
        {sidebarContent}
      </aside>
    </>
  );
}
