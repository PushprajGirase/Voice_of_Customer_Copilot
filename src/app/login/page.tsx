import { redirect } from "next/navigation";
import { ShieldCheck, Sparkles, Languages, CheckCircle2 } from "lucide-react";
import { getSessionUser } from "@/lib/data/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { LoginForm } from "@/components/auth/login-form";
import { EvidenceFlowGraphic } from "@/components/ui/evidence-flow-graphic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect("/projects");
  }

  const params = await searchParams;
  const supabaseConfigured = isSupabaseConfigured();

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Hero Panel with Rich Visual Graphic */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-slate-950 px-8 py-10 text-white lg:col-span-7 lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(79,70,229,0.28),transparent_50%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.2),transparent_45%)]" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-indigo-200 backdrop-blur-xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            VoC Copilot • Phase 1 Foundation
          </div>

          <h1 className="mt-6 max-w-xl text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Turn messy customer feedback into{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
              evidence-backed
            </span>{" "}
            product decisions.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Built for product managers and founders. Every insight traces back
            to verified feedback IDs, redacts PII before any AI call, and
            separates real data from estimates.
          </p>
        </div>

        <div className="relative z-10 my-8">
          <EvidenceFlowGraphic />
        </div>

        <div className="relative z-10 grid grid-cols-1 gap-3 border-t border-white/10 pt-6 text-xs text-slate-300 sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Auto-masks emails & phones</span>
          </div>
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-sky-400" />
            <span>English, Hindi & Hinglish</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-400" />
            <span>Human-in-the-loop control</span>
          </div>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="bg-grid-pattern flex flex-col items-center justify-center px-5 py-10 lg:col-span-5 lg:px-10">
        <div className="mb-6 text-center lg:hidden">
          <p className="text-xl font-bold text-slate-900">VoC Copilot</p>
          <p className="text-xs text-slate-500">
            Evidence-Backed Product Intelligence
          </p>
        </div>

        <LoginForm
          supabaseConfigured={supabaseConfigured}
          nextPath={params.next}
        />
      </div>
    </div>
  );
}
