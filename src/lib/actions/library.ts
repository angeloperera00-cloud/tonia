"use server";

import { exerciseSchema, firstIssue, foodSchema, idSchema } from "@/lib/domain/schemas";
import { deleteExercise, deleteFood, saveExercise, saveFood, toggleFavorite } from "@/lib/data/repo";
import type { Exercise, Food } from "@/lib/domain/types";
import { guarded, invalid, type Result } from "./result";

export async function saveExerciseAction(raw: unknown): Promise<Result<Exercise>> {
  const parsed = exerciseSchema.safeParse(raw);
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  return guarded(async () => {
    const exercise = await saveExercise(parsed.data);
    return exercise;
  });
}

export async function deleteExerciseAction(id: unknown): Promise<Result> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Esercizio non valido.");
  return guarded(async () => {
    await deleteExercise(parsed.data);
    return undefined;
  });
}

export async function saveFoodAction(raw: unknown): Promise<Result<Food>> {
  const parsed = foodSchema.safeParse(raw);
  if (!parsed.success) return invalid(firstIssue(parsed.error));
  return guarded(async () => {
    const food = await saveFood(parsed.data);
    return food;
  });
}

export async function deleteFoodAction(id: unknown): Promise<Result> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return invalid("Alimento non valido.");
  return guarded(async () => {
    await deleteFood(parsed.data);
    return undefined;
  });
}

/** Star / unstar. Returns the new state. */
export async function toggleFavoriteAction(kind: "exercise" | "food", id: unknown): Promise<Result<boolean>> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success || (kind !== "exercise" && kind !== "food")) return invalid("Elemento non valido.");
  return guarded(() => toggleFavorite(kind, parsed.data));
}
