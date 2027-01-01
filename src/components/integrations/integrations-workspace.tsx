"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Webhook,
  Play,
  Plus,
  Trash2,
  PauseCircle,
  PlayCircle,
  Loader2,
  CheckCircle2,
  Copy,
  Send,
} from "lucide-react";
import type {
  ConnectorType,
  IntegrationProviderType,
  Project,
  ProjectIntegrationRecord,
  ScheduleCadence,
  ScheduledImportRecord,
} from "@/lib/types";

export function IntegrationsWorkspace({
  project,
  initialSchedules,
  initialIntegrations,
}: {
  project: Project;
  initialSchedules: ScheduledImportRecord[];
  initialIntegrations: ProjectIntegrationRecord[];
}) {
  const router = useRouter();
  const [schedules, setSchedules] =
    useState<ScheduledImportRecord[]>(initialSchedules);
  const [integrations, setIntegrations] =
    useState<ProjectIntegrationRecord[]>(initialIntegrations);

  // Schedule form
  const [schedName, setSchedName] = useState("Daily CSV Feedback Sync");
  const [connectorType, setConnectorType] = useState<ConnectorType>("csv_url");
  const [feedUrl, setFeedUrl] = useState("");
  const [cadence, setCadence] = useState<ScheduleCadence>("daily");

  // Integration form
  const [provider, setProvider] = useState<IntegrationProviderType>("webhook");
  const [integLabel, setIntegLabel] = useState("Zendesk / Support Webhook");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusyId("create_schedule");
    try {
      const res = await fetch(`/api/projects/${project.id}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_schedule",
          name: schedName,
          connectorType,
          feedUrl,
          cadence,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create schedule.");
      setSchedules((prev) => [data.schedule, ...prev]);
      setFeedUrl("");
      setInfoMsg("Scheduled import created.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRunSchedule(scheduleId: string) {
    setError(null);
    setInfoMsg(null);
    setBusyId(scheduleId);
    try {
      const res = await fetch(`/api/projects/${project.id}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_schedule", scheduleId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Schedule run failed.");
      setSchedules((prev) =>
        prev.map((s) => (s.id === scheduleId ? data.schedule : s))
      );
      setInfoMsg(
        `Sync complete: ${data.keptRows} new clean rows imported (${data.duplicatesRemoved} duplicates removed, ${data.piiMaskedTotal} PII masked).`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Run failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleOrDeleteSchedule(
    scheduleId: string,
    action: "toggle_schedule" | "delete_schedule"
  ) {
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, scheduleId }),
      });
      if (!res.ok) throw new Error("Action failed.");
      if (action === "delete_schedule") {
        setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
      } else {
        setSchedules((prev) =>
          prev.map((s) =>
            s.id === scheduleId ? { ...s, enabled: !s.enabled } : s
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  }

  async function handleCreateIntegration(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setBusyId("create_integration");
    try {
      const res = await fetch(`/api/projects/${project.id}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_integration",
          provider,
          label: integLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create integration.");
      setIntegrations((prev) => [data.integration, ...prev]);
      setInfoMsg("Webhook connector created with unique authentication token.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTestWebhook(integ: ProjectIntegrationRecord) {
    setError(null);
    setInfoMsg(null);
    setBusyId(integ.id);
    try {
      const res = await fetch(`/api/integrations/webhook/${project.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-voc-token": integ.webhookToken,
        },
        body: JSON.stringify({
          items: [
            {
              text: `[Webhook Test] Customer reported checkout lag via ${integ.provider}. Reach me at test.webhook@example.com`,
              rating: 2,
              source: integ.provider,
              user_segment: "Power User",
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Webhook test failed.");
      setIntegrations((prev) =>
        prev.map((i) =>
          i.id === integ.id
            ? {
                ...i,
                eventsReceived: i.eventsReceived + data.keptRows,
                lastEventAt: new Date().toISOString(),
              }
            : i
        )
      );
      setInfoMsg(
        `Webhook ingested ${data.keptRows} item(s) (${data.duplicatesRemoved} duplicates removed, ${data.piiMaskedTotal} PII masked).`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Webhook test failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteIntegration(integrationId: string) {
    try {
      await fetch(`/api/projects/${project.id}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_integration", integrationId }),
      });
      setIntegrations((prev) => prev.filter((i) => i.id !== integrationId));
    } catch {}
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {infoMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* Section 1: Scheduled Imports */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Scheduled Feedback Imports
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Pull remote CSV or JSON review feeds on an hourly, daily, or
              weekly cadence. Every synced batch automatically runs PII masking
              and deduplication.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateSchedule}
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            required
            value={schedName}
            onChange={(e) => setSchedName(e.target.value)}
            placeholder="Schedule name"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          />
          <select
            value={connectorType}
            onChange={(e) => setConnectorType(e.target.value as ConnectorType)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          >
            <option value="csv_url">Remote CSV URL</option>
            <option value="json_feed">JSON Feedback Feed</option>
            <option value="app_store_feed">App Store / Play Feed</option>
          </select>
          <input
            required
            type="url"
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder="https://example.com/feedback.csv"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs lg:col-span-2"
          />
          <div className="flex gap-2">
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value as ScheduleCadence)}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
            >
              <option value="hourly">Hourly</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
            <button
              type="submit"
              disabled={busyId === "create_schedule"}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </form>

        <div className="mt-5 space-y-2.5">
          {schedules.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              No scheduled imports configured yet. Tip: test with{" "}
              <code>http://localhost:3000/api/sample-csv</code>!
            </p>
          ) : (
            schedules.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{s.name}</span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-700">
                      {s.cadence} • {s.connectorType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.enabled
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {s.enabled ? "Active" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                    {s.feedUrl}
                  </p>
                  {s.lastSummary && (
                    <p className="mt-1 text-[11px] text-slate-600">
                      <strong>Last sync:</strong> {s.lastSummary}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRunSchedule(s.id)}
                    disabled={busyId === s.id}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {busyId === s.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Run Now
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleOrDeleteSchedule(s.id, "toggle_schedule")
                    }
                    className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                    title={s.enabled ? "Pause" : "Resume"}
                  >
                    {s.enabled ? (
                      <PauseCircle className="h-4 w-4" />
                    ) : (
                      <PlayCircle className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleOrDeleteSchedule(s.id, "delete_schedule")
                    }
                    className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Section 2: Webhook & Support Integrations */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Webhook className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Inbound Webhooks & Tool Integrations
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Connect Zendesk, Intercom, Play Store scrapers, or custom product
              backends via authenticated POST webhooks.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleCreateIntegration}
          className="mt-4 flex flex-wrap gap-3"
        >
          <select
            value={provider}
            onChange={(e) =>
              setProvider(e.target.value as IntegrationProviderType)
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium"
          >
            <option value="webhook">Custom JSON Webhook</option>
            <option value="zendesk">Zendesk Tickets</option>
            <option value="intercom">Intercom Conversations</option>
            <option value="play_store">Play Store Sync</option>
          </select>
          <input
            required
            value={integLabel}
            onChange={(e) => setIntegLabel(e.target.value)}
            placeholder="Integration label"
            className="min-w-60 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={busyId === "create_integration"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Webhook Token
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {integrations.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              No webhook integrations created yet.
            </p>
          ) : (
            integrations.map((integ) => (
              <div
                key={integ.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                      {integ.provider}
                    </span>
                    <span className="font-bold text-slate-900">
                      {integ.label}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-700">
                      {integ.eventsReceived} events ingested
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleTestWebhook(integ)}
                      disabled={busyId === integ.id}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {busyId === integ.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      Send Test Event
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteIntegration(integ.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-700">
                  <span className="truncate">
                    POST /api/integrations/webhook/{project.id} • x-voc-token:{" "}
                    {integ.webhookToken}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(integ.webhookToken);
                      setCopiedId(integ.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedId === integ.id ? "Copied" : "Copy Token"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
