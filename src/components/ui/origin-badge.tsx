import { Database, Sparkles, UserCheck } from "lucide-react";
import type { OriginLabel } from "@/lib/types";

export function OriginBadge({
  origin,
  className = "",
}: {
  origin: OriginLabel;
  className?: string;
}) {
  if (origin === "From data") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ${className}`}
      >
        <Database className="h-3 w-3" />
        From data
      </span>
    );
  }

  if (origin === "AI estimate") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ${className}`}
      >
        <Sparkles className="h-3 w-3" />
        AI estimate
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ${className}`}
    >
      <UserCheck className="h-3 w-3" />
      Entered by user
    </span>
  );
}
