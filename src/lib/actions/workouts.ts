"use server";

// No revalidatePath here: pages are always rendered fresh, and a refresh would rebuild an open editor.

import { firstIssue, idSchema, workoutPlanSchema } from "@/lib/domain/schemas";
import { deleteWorkout, duplicateWorkout, listExercises, saveWorkout } from "@/lib/data/repo";
import { guarded, invalid, type Result } from "./result";

/** Creates or updates a plan (used by autosave and the Salva button). */
export async function saveWorkoutAction(raw: unknown): Promise<Result<{ updatedAt: string }>> {
  const parsed = workoutPlanSchema.safeParse(raw);
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  return guarded(async () => {
    const known = new Set((await listExercises()).map((e) => e.id));
    const input = { ...parsed.data, days: parsed.data.days.map((d) => ({ ...d, exercises: d.exercises.filter((e) => known.has(e.exerciseId)) })) };
    const plan = await saveWorkout(input);
    return { updatedAt: plan.updatedAt };
  });
}

export async function deleteWorkoutAction(id: unknown): Promise<Result> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Scheda non valida.");
  return guarded(async () => {
    await deleteWorkout(parsed.data);
    return undefined;
  });
}

/** mode: "copy" = Duplica · "template" = Salva come modello · "fromTemplate" = Usa modello */
export async function duplicateWorkoutAction(id: unknown, mode: "copy" | "template" | "fromTemplate" = "copy"): Promise<Result<{ id: string }>> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Scheda non valida.");
  return guarded(async () => {
    const copy = await duplicateWorkout(parsed.data, mode === "copy" ? {} : { template: mode === "template" });
    return { id: copy.id };
  });
}
