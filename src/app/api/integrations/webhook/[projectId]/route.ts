import { NextResponse } from "next/server";
import { verifyAndIngestWebhookPayload } from "@/lib/data/phase5-repository";

export async function POST(
  request: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await context.params;
  const headerToken =
    request.headers.get("x-voc-token")?.trim() ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();

  if (!headerToken) {
    return NextResponse.json(
      { error: "Missing x-voc-token or Bearer token header." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as unknown;
    const items = Array.isArray(body)
      ? body
      : body && typeof body === "object" && Array.isArray((body as { items?: unknown[] }).items)
        ? (body as { items: unknown[] }).items
        : body && typeof body === "object"
          ? [body]
          : [];

    if (items.length === 0) {
      return NextResponse.json(
        { error: "Provide a JSON feedback object or { items: [...] } array." },
        { status: 400 }
      );
    }

    const result = await verifyAndIngestWebhookPayload({
      projectId,
      token: headerToken,
      items: items as Array<Record<string, unknown>>,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook ingest failed.";
    const status = msg.includes("Invalid") ? 401 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
