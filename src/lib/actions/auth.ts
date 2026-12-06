"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimited, recordFailure, signIn, signOut } from "@/lib/auth/session";

/** Only same-site relative paths (no open redirects). */
function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/";
}

export async function signInAction(_prev: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const key = `login:${ip}`;
  if (rateLimited(key)) return { error: "Troppi tentativi. Riprova tra 15 minuti." };
  const password = String(form.get("password") ?? "");
  if (!password) return { error: "Inserisci la password." };
  if (!(await signIn(password))) {
    recordFailure(key);
    return { error: "Password non corretta." };
  }
  redirect(safeNext(form.get("next")));
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}
