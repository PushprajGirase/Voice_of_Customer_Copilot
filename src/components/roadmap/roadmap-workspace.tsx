"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Plus,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  Target,
  X,
  FileText,
} from "lucide-react";
import { OriginBadge } from "@/components/ui/origin-badge";
import type { Project, RoadmapBucket, RoadmapItem } from "@/lib/types";

const BUCKETS: Array<{
  key: RoadmapBucket;
  title: string;
  subtitle: string;
  border: string;
  headerBg: string;
  badgeColor: string;
}> = [
  {
    key: "now",
    title: "Now",
    subtitle: "Immediate focus — highest RICE & critical friction",
    border: "border-emerald-200",
    headerBg: "bg-emerald-50/90",
    badgeColor: "bg-emerald-600 text-white",
  },
  {
    key: "next",
    title: "Next",
    subtitle: "Upcoming quarter — high-value growth & polish",
    border: "border-indigo-200",
    headerBg: "bg-indigo-50/90",
    badgeColor: "bg-indigo-600 text-white",
  },
  {
    key: "later",
    title: "Later",
    subtitle: "Future horizon — validate & revisit",
    border: "border-slate-200",
    headerBg: "bg-slate-100/90",
    badgeColor: "bg-slate-700 text-white",
  },
];

export function RoadmapWorkspace({
  project,
  initialItems,
  approvedOppsCount,
}: {
  project: Project;
  initialItems: RoadmapItem[];
  approvedOppsCount: number;
}) {
  const router = useRouter();
  const [items, setItems] = useState<RoadmapItem[]>(initialItems);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Edit modal
  const [editingItem, setEditingItem] = useState<RoadmapItem | null>(null);
  const [editBucket, setEditBucket] = useState<RoadmapBucket>("now");
  const [editTitle, setEditTitle] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editMetric, setEditMetric] = useState("");

  // Add manual modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newBucket, setNewBucket] = useState<RoadmapBucket>("now");
  const [newTitle, setNewTitle] = useState("");
  const [newReason, setNewReason] = useState("");
  const [newMetric, setNewMetric] = useState("");

  const approvedCount = items.filter((i) => i.status === "approved").length;

  async function handleGenerateFromRice() {
    setError(null);
    setInfoMsg(null);
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/roadmap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Roadmap generation failed.");
      setItems(data.items);
      setInfoMsg(
        "Roadmap populated from approved Opportunities ordered by RICE score. Review and approve items to include them in the PDF report."
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleUpdate(
    itemId: string,
    patch: Partial<{
      bucket: RoadmapBucket;
      title: string;
      reason: string;
      successMetric: string;
      status: RoadmapItem["status"];
    }>
  ) {
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/roadmap/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      setItems((prev) => prev.map((i) => (i.id === itemId ? data.item : i)));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem) return;
    await handleUpdate(editingItem.id, {
      bucket: editBucket,
      title: editTitle,
      reason: editReason,
      successMetric: editMetric,
    });
    setEditingItem(null);
  }

  async function handleCreateManual(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/roadmap`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_manual",
          bucket: newBucket,
          title: newTitle,
          reason: newReason,
          successMetric: newMetric,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Create failed.");
      setItems((prev) => [...prev, data.item]);
      setShowAddModal(false);
      setNewTitle("");
      setNewReason("");
      setNewMetric("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  async function handleDelete(itemId: string) {
    try {
      const res = await fetch(`/api/projects/${project.id}/roadmap/${itemId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed.");
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Now / Next / Later Decision Board
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {approvedCount} approved roadmap item
            {approvedCount === 1 ? "" : "s"} • Only approved items appear in the
            PDF report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Manual Item
          </button>

          <button
            type="button"
            onClick={handleGenerateFromRice}
            disabled={generating || approvedOppsCount === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {items.length > 0
              ? "Rebuild from RICE"
              : "Generate Roadmap from RICE"}
          </button>

          <Link
            href={`/projects/${project.id}/report`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <FileText className="h-3.5 w-3.5" />
            Preview PDF Report
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {approvedOppsCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>
            Approve at least one Opportunity on{" "}
            <strong>Opportunities & RICE</strong> before auto-generating the
            roadmap.
          </span>
          <Link
            href={`/projects/${project.id}/opportunities`}
            className="rounded-xl bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Go to Opportunities
          </Link>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {infoMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          {infoMsg}
        </div>
      )}

      {/* 3-Column Now / Next / Later Board */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {BUCKETS.map((bucket) => {
          const bucketItems = items.filter((i) => i.bucket === bucket.key);
          return (
            <section
              key={bucket.key}
              className={`flex flex-col rounded-3xl border bg-white shadow-xs ${bucket.border}`}
            >
              <div
                className={`flex items-center justify-between rounded-t-3xl border-b px-5 py-4 ${bucket.border} ${bucket.headerBg}`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg px-2 py-0.5 text-xs font-bold uppercase ${bucket.badgeColor}`}
                    >
                      {bucket.title}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-700">
                      {bucketItems.length}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">
                    {bucket.subtitle}
                  </p>
                </div>
              </div>

              <div className="space-y-3 p-4">
                {bucketItems.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                    No items in {bucket.title}.
                  </p>
                ) : (
                  bucketItems.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 transition ${
                        item.status === "approved"
                          ? "border-emerald-200 bg-emerald-50/30"
                          : item.status === "rejected"
                            ? "border-slate-200 bg-slate-50 opacity-55"
                            : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <OriginBadge origin={item.originLabel} />
                          {item.riceScore !== null && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                              RICE {item.riceScore}
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.status === "approved"
                              ? "bg-emerald-600 text-white"
                              : item.status === "rejected"
                                ? "bg-slate-400 text-white"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        <strong>Reason:</strong> {item.reason}
                      </p>
                      <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-slate-50 p-2 text-[11px] text-slate-700">
                        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>
                          <strong>Success Metric:</strong>{" "}
                          {item.successMetric}
                        </span>
                      </p>

                      {item.evidenceCodes.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.evidenceCodes.slice(0, 4).map((code) => (
                            <span
                              key={code}
                              className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Move bucket & human review controls */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <select
                          value={item.bucket}
                          onChange={(e) =>
                            handleUpdate(item.id, {
                              bucket: e.target.value as RoadmapBucket,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
                        >
                          <option value="now">Move: Now</option>
                          <option value="next">Move: Next</option>
                          <option value="later">Move: Later</option>
                        </select>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdate(item.id, { status: "approved" })
                            }
                            className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            title="Approve for PDF report"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdate(item.id, { status: "rejected" })
                            }
                            className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
                            title="Reject"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setEditBucket(item.bucket);
                              setEditTitle(item.title);
                              setEditReason(item.reason);
                              setEditMetric(item.successMetric);
                            }}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Edit Roadmap Item
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Horizon Bucket
                </label>
                <select
                  value={editBucket}
                  onChange={(e) =>
                    setEditBucket(e.target.value as RoadmapBucket)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="now">Now</option>
                  <option value="next">Next</option>
                  <option value="later">Later</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason (Evidence & Priority Rationale)
                </label>
                <textarea
                  required
                  rows={2}
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Success Metric
                </label>
                <textarea
                  required
                  rows={2}
                  value={editMetric}
                  onChange={(e) => setEditMetric(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manual Item Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleCreateManual}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  Add Manual Roadmap Item
                </h3>
                <OriginBadge origin="Entered by user" />
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bucket
                </label>
                <select
                  value={newBucket}
                  onChange={(e) =>
                    setNewBucket(e.target.value as RoadmapBucket)
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="now">Now</option>
                  <option value="next">Next</option>
                  <option value="later">Later</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason
                </label>
                <textarea
                  required
                  rows={2}
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Success Metric
                </label>
                <textarea
                  required
                  rows={2}
                  value={newMetric}
                  onChange={(e) => setNewMetric(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Add to Roadmap
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
