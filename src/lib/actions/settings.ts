"use server";

import { firstIssue, settingsSchema } from "@/lib/domain/schemas";
import { saveSettings } from "@/lib/data/repo";
import { guarded, invalid, type Result } from "./result";

export async function saveSettingsAction(raw: unknown): Promise<Result> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  return guarded(async () => {
    await saveSettings(parsed.data);
    return undefined;
  });
}
