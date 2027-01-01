import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { getProjectForUser } from "@/lib/data/repository";
import {
  createProjectIntegration,
  createScheduledImport,
  deleteProjectIntegration,
  listIntegrationsForProject,
  listScheduledImportsForProject,
  runScheduledImportNow,
  toggleOrDeleteScheduledImport,
} from "@/lib/data/phase5-repository";

const SchedulePostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_schedule"),
    name: z.string().min(2).max(120),
    connectorType: z.enum(["csv_url", "json_feed", "app_store_feed"]),
    feedUrl: z.string().url("Enter a valid http/https feed URL."),
    cadence: z.enum(["hourly", "daily", "weekly"]),
  }),
  z.object({
    action: z.literal("run_schedule"),
    scheduleId: z.string().min(1),
  }),
  z.object({
    action: z.literal("toggle_schedule"),
    scheduleId: z.string().min(1),
  }),
  z.object({
    action: z.literal("delete_schedule"),
    scheduleId: z.string().min(1),
  }),
  z.object({
    action: z.literal("create_integration"),
    provider: z.enum(["webhook", "zendesk", "intercom", "play_store"]),
    label: z.string().min(2).max(120),
  }),
  z.object({
    action: z.literal("delete_integration"),
    integrationId: z.string().min(1),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId } = await context.params;
  const project = await getProjectForUser(user.id, projectId);
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const [schedules, integrations] = await Promise.all([
    listScheduledImportsForProject(user.id, projectId),
    listIntegrationsForProject(user.id, projectId),
  ]);

  return NextResponse.json({ project, schedules, integrations });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId } = await context.params;

  try {
    const body = await request.json();
    const parsed = SchedulePostSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 }
      );
    }

    if (parsed.data.action === "create_schedule") {
      const schedule = await createScheduledImport({
        userId: user.id,
        projectId,
        name: parsed.data.name,
        connectorType: parsed.data.connectorType,
        feedUrl: parsed.data.feedUrl,
        cadence: parsed.data.cadence,
      });
      return NextResponse.json({ schedule }, { status: 201 });
    }

    if (parsed.data.action === "run_schedule") {
      const runResult = await runScheduledImportNow(
        user.id,
        projectId,
        parsed.data.scheduleId
      );
      return NextResponse.json(runResult);
    }

    if (parsed.data.action === "toggle_schedule") {
      await toggleOrDeleteScheduledImport(
        user.id,
        projectId,
        parsed.data.scheduleId,
        "toggle"
      );
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.action === "delete_schedule") {
      await toggleOrDeleteScheduledImport(
        user.id,
        projectId,
        parsed.data.scheduleId,
        "delete"
      );
      return NextResponse.json({ ok: true });
    }

    if (parsed.data.action === "create_integration") {
      const integration = await createProjectIntegration({
        userId: user.id,
        projectId,
        provider: parsed.data.provider,
        label: parsed.data.label,
      });
      return NextResponse.json({ integration }, { status: 201 });
    }

    await deleteProjectIntegration(
      user.id,
      projectId,
      parsed.data.integrationId
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Schedule / integration action failed.",
      },
      { status: 400 }
    );
  }
}
