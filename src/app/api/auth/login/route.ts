import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encodeSandboxCookie } from "@/lib/data/auth";
import { SANDBOX_COOKIE_NAME } from "@/lib/supabase/middleware";
import { hashPassword, mutateSandboxDb } from "@/lib/data/sandbox-store";

const AuthSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  intent: z.enum(["signin", "signup"]).default("signin"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const { password, intent } = parsed.data;

    if (!isSupabaseConfigured()) {
      const passwordHash = hashPassword(password);
      const user = await mutateSandboxDb((db) => {
        const existing = db.users.find((u) => u.email === email);
        if (intent === "signup") {
          if (existing) {
            throw new Error("An account with this email already exists.");
          }
          const created = {
            id: crypto.randomUUID(),
            email,
            passwordHash,
            createdAt: new Date().toISOString(),
          };
          db.users.push(created);
          return created;
        }

        if (!existing) {
          // In sandbox mode, allow creating a new user seamlessly only on signup,
          // except provide a clear error on wrong credentials or missing user.
          throw new Error(
            "No account found for this email. Switch to Create Account or use the Demo Quick-Login."
          );
        }
        if (existing.passwordHash !== passwordHash) {
          throw new Error("Incorrect password.");
        }
        return existing;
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

    const supabase = await createSupabaseServerClient();
    if (intent === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (!data.session) {
        return NextResponse.json({
          requiresEmailVerification: true,
          message:
            "Account created! Check your inbox to confirm your email, then sign in.",
        });
      }
      return NextResponse.json({
        user: { id: data.user?.id, email: data.user?.email, mode: "supabase" },
      });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json({
      user: { id: data.user?.id, email: data.user?.email, mode: "supabase" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Authentication failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
