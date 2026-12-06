"use server";

import { firstIssue, idSchema, nutritionPlanSchema } from "@/lib/domain/schemas";
import { deleteNutrition, duplicateNutrition, saveNutrition } from "@/lib/data/repo";
import { guarded, invalid, type Result } from "./result";

/** Creates or updates a plan (used by autosave and the Salva button). */
export async function saveNutritionAction(raw: unknown): Promise<Result<{ updatedAt: string }>> {
  const parsed = nutritionPlanSchema.safeParse(raw);
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  return guarded(async () => {
    const plan = await saveNutrition(parsed.data);
    return { updatedAt: plan.updatedAt };
  });
}

export async function deleteNutritionAction(id: unknown): Promise<Result> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Piano non valido.");
  return guarded(async () => {
    await deleteNutrition(parsed.data);
    return undefined;
  });
}

/** mode: "copy" = Duplica · "template" = Salva come modello · "fromTemplate" = Usa modello */
export async function duplicateNutritionAction(id: unknown, mode: "copy" | "template" | "fromTemplate" = "copy"): Promise<Result<{ id: string }>> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Piano non valido.");
  return guarded(async () => {
    const copy = await duplicateNutrition(parsed.data, mode === "copy" ? {} : { template: mode === "template" });
    return { id: copy.id };
  });
}
