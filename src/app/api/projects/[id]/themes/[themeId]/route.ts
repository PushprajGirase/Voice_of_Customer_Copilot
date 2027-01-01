import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/data/auth";
import { deleteTheme, updateTheme } from "@/lib/data/phase2-repository";

const ThemePatchSchema = z.object({
  name: z.string().min(3).max(140).optional(),
  description: z.string().min(5).max(600).optional(),
  severity: z.enum(["critical", "high", "medium", "low"]).optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; themeId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, themeId } = await context.params;

  try {
    const body = await request.json();
    const parsed = ThemePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid theme update." },
        { status: 400 }
      );
    }
    const theme = await updateTheme(user.id, projectId, themeId, parsed.data);
    return NextResponse.json({ theme });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update theme." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; themeId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id: projectId, themeId } = await context.params;

  try {
    await deleteTheme(user.id, projectId, themeId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete theme." },
      { status: 400 }
    );
  }
}
