import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SANDBOX_COOKIE_NAME } from "@/lib/supabase/middleware";
import type { UserSession } from "@/lib/types";

export async function getSessionUser(): Promise<UserSession | null> {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    const raw = cookieStore.get(SANDBOX_COOKIE_NAME)?.value;
    if (!raw) return null;
    try {
      const parsed = JSON.parse(
        Buffer.from(raw, "base64url").toString("utf8")
      ) as { id?: string; email?: string };
      if (parsed.id && parsed.email) {
        return { id: parsed.id, email: parsed.email, mode: "sandbox" };
      }
      return null;
    } catch {
      return null;
    }
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) return null;
  return {
    id: user.id,
    email: user.email,
    mode: "supabase",
  };
}

export async function requireSessionUser(): Promise<UserSession> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export function encodeSandboxCookie(user: { id: string; email: string }): string {
  return Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
}
