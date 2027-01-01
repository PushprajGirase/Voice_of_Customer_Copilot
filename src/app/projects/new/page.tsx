import Link from "next/link";
import { ChevronLeft, Sparkles } from "lucide-react";
import { requireSessionUser } from "@/lib/data/auth";
import { ProjectSetupForm } from "@/components/projects/project-setup-form";

export default async function NewProjectPage() {
  await requireSessionUser();

  return (
    <div className="min-h-screen bg-[#f6f8fc]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Projects
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            VoC Copilot
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Step 1 of Workflow
          </span>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            New Product Feedback Project
          </h1>
        </div>
        <ProjectSetupForm />
      </main>
    </div>
  );
}
