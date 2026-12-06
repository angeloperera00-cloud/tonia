import type { Food, MealEntry, Nutrients, NutritionDayMode, NutritionPlan, NutritionTargets, RecipeIngredient } from "./types";
import { WEEKDAY_LABELS, WEEKDAY_SHORT, type MealUnit } from "./constants";
import { round } from "@/lib/utils";

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };

export function scaleNutrients(per100: Nutrients, amount: number): Nutrients {
  const f = amount / 100;
  return {
    kcal: round(per100.kcal * f, 0),
    protein: round(per100.protein * f, 1),
    carbs: round(per100.carbs * f, 1),
    fat: round(per100.fat * f, 1),
  };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat };
}

/** Recipe nutrition from ingredient data in the library (missing values are reported, never guessed). */
export function computeRecipe(ingredients: RecipeIngredient[], foodsById: Map<string, Food>, servings: number) {
  let totals = { ...ZERO };
  let totalWeight = 0;
  for (const ing of ingredients) {
    const food = foodsById.get(ing.foodId);
    if (!food?.per100) continue;
    totals = addNutrients(totals, scaleNutrients(food.per100, ing.amount));
    totalWeight += ing.amount;
  }
  const per100: Nutrients =
    totalWeight > 0
      ? {
          kcal: round((totals.kcal / totalWeight) * 100, 1),
          protein: round((totals.protein / totalWeight) * 100, 2),
          carbs: round((totals.carbs / totalWeight) * 100, 2),
          fat: round((totals.fat / totalWeight) * 100, 2),
        }
      : { ...ZERO };
  return { per100, servingSize: round(totalWeight / Math.max(1, servings), 1) };
}

/** Weight-based units for which library values per 100 g/ml can be applied. */
export const isWeightUnit = (unit: MealUnit | null): unit is "g" | "ml" => unit === "g" || unit === "ml";

/** Nutrition of an entry computed from its library food, when both amount and values are known. */
export function nutrientsFor(food: Food | undefined, amount: number | null, unit: MealUnit | null): Nutrients | null {
  if (!food?.per100 || amount === null || !isWeightUnit(unit)) return null;
  return scaleNutrients(food.per100, amount);
}

export interface NutritionSummary extends Nutrients {
  entries: number;
  /** entries without calorie data (excluded from totals) */
  unknown: number;
}

export function summarize(entries: MealEntry[]): NutritionSummary {
  const out: NutritionSummary = { ...ZERO, entries: entries.length, unknown: 0 };
  for (const e of entries) {
    if (e.kcal === null) {
      out.unknown++;
      continue;
    }
    out.kcal += e.kcal;
    out.protein += e.protein ?? 0;
    out.carbs += e.carbs ?? 0;
    out.fat += e.fat ?? 0;
  }
  out.kcal = round(out.kcal, 0);
  out.protein = round(out.protein, 1);
  out.carbs = round(out.carbs, 1);
  out.fat = round(out.fat, 1);
  return out;
}

export function daySummary(meals: MealEntry[], day: number): NutritionSummary {
  return summarize(meals.filter((m) => m.day === day));
}

/** True when at least one entry of the day has calories: totals are worth showing. */
export function hasNutrition(summary: NutritionSummary) {
  return summary.entries > summary.unknown;
}

export function hasTargets(t: NutritionTargets): boolean {
  return t.kcal !== null || t.protein !== null || t.carbs !== null || t.fat !== null;
}

export function slotEntries(meals: MealEntry[], day: number, slot: string): MealEntry[] {
  return meals.filter((m) => m.day === day && m.slot === slot).sort((a, b) => a.position - b.position);
}

/** Days shown by the plan: the 7 weekdays, or one typical day. */
export function planDays(mode: NutritionDayMode): number[] {
  return mode === "single" ? [0] : [0, 1, 2, 3, 4, 5, 6];
}

export function nutritionDayName(mode: NutritionDayMode, day: number): string {
  return mode === "single" ? "Giornata tipo" : WEEKDAY_LABELS[day];
}

export function nutritionDayShort(mode: NutritionDayMode, day: number): string {
  return mode === "single" ? "Giornata tipo" : WEEKDAY_SHORT[day];
}

/** "80 g", "1 porzione", "q.b." */
export function formatAmount(amount: number | null, unit: MealUnit | null): string | null {
  if (unit === "q.b.") return "q.b.";
  if (amount === null) return unit && unit !== "g" && unit !== "ml" ? `1 ${unit}` : null;
  const n = Number.isInteger(amount) ? String(amount) : String(round(amount, 1)).replace(".", ",");
  if (!unit) return n;
  return unit === "g" || unit === "ml" ? `${n} ${unit}` : `${n} ${unit}`;
}

export function nutritionCounts(plan: Pick<NutritionPlan, "meals" | "dayMode">) {
  const days = new Set(plan.meals.map((m) => m.day));
  return { dayCount: plan.dayMode === "single" ? (plan.meals.length ? 1 : 0) : days.size, mealCount: plan.meals.length };
}
