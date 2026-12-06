import "server-only";
import { requireSession, UnauthorizedError } from "@/lib/auth/session";
import { StoreError } from "@/lib/data/repo";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

/** Runs a server action for the signed-in Tonia, turning errors into readable Italian messages. */
export async function guarded<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireSession();
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof StoreError) return { ok: false, error: error.message };
    console.error("[action]", error);
    return { ok: false, error: "Qualcosa è andato storto. Riprova tra qualche istante." };
  }
}

export const invalid = (message: string): Result<never> => ({ ok: false, error: message });
