import crypto from "crypto";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { encodeSandboxCookie } from "@/lib/data/auth";
import { SANDBOX_COOKIE_NAME } from "@/lib/supabase/middleware";
import { hashPassword, mutateSandboxDb } from "@/lib/data/sandbox-store";

export async function POST() {
  if (isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Demo quick-login is only available in Local Sandbox Mode." },
      { status: 400 }
    );
  }

  const demoEmail = "pm.demo@voc-copilot.local";
  const user = await mutateSandboxDb((db) => {
    const existing = db.users.find((u) => u.email === demoEmail);
    if (existing) return existing;
    const created = {
      id: crypto.randomUUID(),
      email: demoEmail,
      passwordHash: hashPassword("demo-password-local"),
      createdAt: new Date().toISOString(),
    };
    db.users.push(created);
    return created;
  });

  const response = NextResponse.json({
    user: { id: user.id, email: user.email, mode: "sandbox" },
  });
  response.cookies.set(
    SANDBOX_COOKIE_NAME,
    encodeSandboxCookie({ id: user.id, email: user.email }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    }
  );
  return response;
}
