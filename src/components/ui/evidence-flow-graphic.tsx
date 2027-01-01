import {
  FileSpreadsheet,
  ShieldCheck,
  Quote,
  BarChart3,
  ArrowRight,
} from "lucide-react";

export function EvidenceFlowGraphic() {
  const stages = [
    {
      step: "01",
      title: "Raw VoC",
      sub: "CSV, XLSX, Hindi/Hinglish",
      icon: FileSpreadsheet,
      color: "from-sky-500 to-indigo-600",
      bg: "bg-sky-500/10 border-sky-400/20 text-sky-300",
    },
    {
      step: "02",
      title: "PII & Dedupe",
      sub: "Masks phones & emails",
      icon: ShieldCheck,
      color: "from-emerald-400 to-teal-600",
      bg: "bg-emerald-500/10 border-emerald-400/20 text-emerald-300",
    },
    {
      step: "03",
      title: "Verified Quotes",
      sub: "Exact ID & text check",
      icon: Quote,
      color: "from-violet-400 to-purple-600",
      bg: "bg-violet-500/10 border-violet-400/20 text-violet-300",
    },
    {
      step: "04",
      title: "Defensible Roadmap",
      sub: "RICE, ICE, Kano & PDF",
      icon: BarChart3,
      color: "from-amber-400 to-orange-500",
      bg: "bg-amber-500/10 border-amber-400/20 text-amber-300",
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/70 p-5 backdrop-blur-md">
      {/* Subtle decorative SVG wave & grid */}
      <svg
        className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 opacity-20"
        viewBox="0 0 200 200"
        fill="none"
      >
        <circle
          cx="100"
          cy="100"
          r="80"
          stroke="url(#grad1)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />
        <circle
          cx="100"
          cy="100"
          r="52"
          stroke="url(#grad1)"
          strokeWidth="1.5"
        />
        <defs>
          <linearGradient id="grad1" x1="0" y1="0" x2="200" y2="200">
            <stop stopColor="#818CF8" />
            <stop offset="1" stopColor="#34D399" />
          </linearGradient>
        </defs>
      </svg>

      <div className="mb-4 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
          Evidence Chain Architecture
        </span>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          Zero Hallucination Policy
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className={`relative flex items-start gap-3 rounded-xl border p-3 ${stage.bg}`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${stage.color} text-white shadow-sm`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] opacity-75">
                    STEP {stage.step}
                  </span>
                  {idx < stages.length - 1 && (
                    <ArrowRight className="hidden h-3 w-3 opacity-50 sm:inline" />
                  )}
                </div>
                <p className="text-sm font-semibold text-white">{stage.title}</p>
                <p className="text-xs text-slate-300">{stage.sub}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PipelineStageGraphic({
  activeStep,
}: {
  activeStep: "ingest" | "clean" | "explore";
}) {
  const steps = [
    {
      id: "ingest",
      label: "1. Ingest & Map",
      desc: "CSV / XLSX / Paste",
    },
    {
      id: "clean",
      label: "2. Mask PII & Dedupe",
      desc: "Emails, Phones & Hash",
    },
    {
      id: "explore",
      label: "3. Evidence Table",
      desc: "Verified Feedback IDs",
    },
  ] as const;

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
      {steps.map((step, index) => {
        const isActive = step.id === activeStep;
        return (
          <div
            key={step.id}
            className={`relative flex items-center gap-3 rounded-xl border px-3.5 py-2.5 transition ${
              isActive
                ? "border-indigo-200 bg-indigo-50/70"
                : "border-slate-100 bg-slate-50/60"
            }`}
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-200 text-slate-600"
              }`}
            >
              {index + 1}
            </div>
            <div className="min-w-0">
              <p
                className={`text-xs font-semibold ${
                  isActive ? "text-indigo-950" : "text-slate-700"
                }`}
              >
                {step.label}
              </p>
              <p className="truncate text-[11px] text-slate-500">{step.desc}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
