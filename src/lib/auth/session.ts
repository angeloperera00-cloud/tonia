import "server-only";
import { cache } from "react";
import { promises as fs } from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { configuredPassword, isProduction, SESSION_COOKIE, SESSION_DAYS } from "./config";
import { safeEqual, signToken, verifyToken } from "./token";
import { localDataDir } from "@/lib/data/store";

/* --------------------------------- signing key -------------------------------- */
const g = globalThis as unknown as { __toniaSecret?: string };

/** AUTH_SECRET (≥ 32 characters, required in production) or, in development, a random key kept in .data/. */
async function secret(): Promise<string | null> {
  const env = process.env.AUTH_SECRET;
  if (env && env.length >= 32) return env;
  if (isProduction()) return null;
  if (g.__toniaSecret) return g.__toniaSecret;
  const file = path.join(await localDataDir(), "auth-secret");
  try {
    g.__toniaSecret = (await fs.readFile(file, "utf8")).trim();
  } catch {
    g.__toniaSecret = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
    await fs.writeFile(file, g.__toniaSecret, { mode: 0o600 });
  }
  return g.__toniaSecret;
}

/** What is missing for sign-in to work (shown on the login page), or null when ready. */
export async function authProblem(): Promise<string | null> {
  if (!configuredPassword()) return "Manca la password: imposta TONIA_PASSWORD (almeno 8 caratteri) nelle variabili d'ambiente.";
  if (!(await secret())) return "Manca la chiave di sicurezza: imposta AUTH_SECRET (almeno 32 caratteri) nelle variabili d'ambiente.";
  return null;
}

/* ----------------------------------- session ---------------------------------- */
export const isSignedIn = cache(async (): Promise<boolean> => {
  const key = await secret();
  if (!key || !configuredPassword()) return false;
  const payload = await verifyToken((await cookies()).get(SESSION_COOKIE)?.value, key);
  return payload?.sub === "tonia";
});

/** Pages: send visitors without a session to the login page. */
export async function requirePage(next?: string) {
  if (!(await isSignedIn())) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
}

export class UnauthorizedError extends Error {
  constructor() {
    super("Sessione scaduta: accedi di nuovo.");
  }
}

/** Server actions and API routes. */
export async function requireSession() {
  if (!(await isSignedIn())) throw new UnauthorizedError();
}

/* -------------------------------- rate limiting ------------------------------- */
const attempts = new Map<string, { count: number; since: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 8;

export function rateLimited(key: string) {
  const entry = attempts.get(key);
  return Boolean(entry && Date.now() - entry.since <= WINDOW_MS && entry.count >= MAX_ATTEMPTS);
}
export function recordFailure(key: string) {
  const entry = attempts.get(key);
  if (!entry || Date.now() - entry.since > WINDOW_MS) attempts.set(key, { count: 1, since: Date.now() });
  else entry.count++;
}

/* -------------------------------- sign in / out ------------------------------- */
export async function signIn(password: string): Promise<boolean> {
  const configured = configuredPassword();
  const key = await secret();
  if (!configured || !key || !safeEqual(password, configured.password)) return false;
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86_400;
  (await cookies()).set(SESSION_COOKIE, await signToken({ sub: "tonia", exp }, key), {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return true;
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
}
