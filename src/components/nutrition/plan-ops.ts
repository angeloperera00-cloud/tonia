import type { MealEntry, NutritionDayMode, NutritionPlan } from "@/lib/domain/types";
import type { NutritionPlanInput } from "@/lib/domain/schemas";
import { MAX_MEAL_SLOTS } from "@/lib/domain/constants";
import { slotEntries } from "@/lib/domain/nutrition";
import { uuid } from "@/lib/id";

/** Pure operations on a nutrition plan, used by the editor. */

export function nutritionSnapshot(plan: NutritionPlan) {
  return JSON.stringify([plan.name, plan.clientName, plan.goal, plan.notes, plan.dayMode, plan.slots, plan.targets, plan.meals]);
}

const nextPosition = (meals: MealEntry[], day: number, slot: string) => Math.max(-1, ...slotEntries(meals, day, slot).map((m) => m.position)) + 1;

export function upsertEntry(plan: NutritionPlan, entry: MealEntry): NutritionPlan {
  const exists = plan.meals.some((m) => m.id === entry.id);
  if (exists) return { ...plan, meals: plan.meals.map((m) => (m.id === entry.id ? entry : m)) };
  return { ...plan, meals: [...plan.meals, { ...entry, position: nextPosition(plan.meals, entry.day, entry.slot) }] };
}

export function removeEntry(plan: NutritionPlan, id: string): NutritionPlan {
  return { ...plan, meals: plan.meals.filter((m) => m.id !== id) };
}

export function duplicateEntry(plan: NutritionPlan, id: string): NutritionPlan {
  const source = plan.meals.find((m) => m.id === id);
  if (!source) return plan;
  const list = slotEntries(plan.meals, source.day, source.slot);
  const reordered = list.flatMap((m) => (m.id === id ? [m, { ...m, id: uuid() }] : [m])).map((m, i) => ({ ...m, position: i }));
  const others = plan.meals.filter((m) => !(m.day === source.day && m.slot === source.slot));
  return { ...plan, meals: [...others, ...reordered] };
}

export function moveEntry(plan: NutritionPlan, id: string, direction: -1 | 1): NutritionPlan {
  const source = plan.meals.find((m) => m.id === id);
  if (!source) return plan;
  const list = slotEntries(plan.meals, source.day, source.slot);
  const i = list.findIndex((m) => m.id === id);
  const j = i + direction;
  if (j < 0 || j >= list.length) return plan;
  const swapped = list.slice();
  [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
  const positions = new Map(swapped.map((m, k) => [m.id, k]));
  return { ...plan, meals: plan.meals.map((m) => (positions.has(m.id) ? { ...m, position: positions.get(m.id)! } : m)) };
}

/** Replaces the target days with a copy of `from`. */
export function copyDay(plan: NutritionPlan, from: number, to: number[]): NutritionPlan {
  const source = plan.meals.filter((m) => m.day === from);
  const kept = plan.meals.filter((m) => !to.includes(m.day));
  const copies = to.flatMap((day) => source.map((m) => ({ ...m, id: uuid(), day })));
  return { ...plan, meals: [...kept, ...copies] };
}

export function clearDay(plan: NutritionPlan, day: number): NutritionPlan {
  return { ...plan, meals: plan.meals.filter((m) => m.day !== day) };
}

/** Replaces one meal of the target days with a copy of that meal on `from`. */
export function copySlot(plan: NutritionPlan, slot: string, from: number, to: number[]): NutritionPlan {
  const source = slotEntries(plan.meals, from, slot);
  const kept = plan.meals.filter((m) => !(m.slot === slot && to.includes(m.day)));
  const copies = to.flatMap((day) => source.map((m) => ({ ...m, id: uuid(), day })));
  return { ...plan, meals: [...kept, ...copies] };
}

export function addSlot(plan: NutritionPlan, label: string): { plan: NutritionPlan; id: string } | null {
  if (plan.slots.length >= MAX_MEAL_SLOTS) return null;
  const id = `pasto-${uuid().slice(0, 8)}`;
  return { plan: { ...plan, slots: [...plan.slots, { id, label: label.trim() || "Pasto" }] }, id };
}

export function renameSlot(plan: NutritionPlan, id: string, label: string): NutritionPlan {
  return { ...plan, slots: plan.slots.map((s) => (s.id === id ? { ...s, label } : s)) };
}

export function moveSlot(plan: NutritionPlan, id: string, direction: -1 | 1): NutritionPlan {
  const i = plan.slots.findIndex((s) => s.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= plan.slots.length) return plan;
  const slots = plan.slots.slice();
  [slots[i], slots[j]] = [slots[j], slots[i]];
  return { ...plan, slots };
}

/** Removes a meal and all its foods on every day. */
export function removeSlot(plan: NutritionPlan, id: string): NutritionPlan {
  if (plan.slots.length <= 1) return plan;
  return { ...plan, slots: plan.slots.filter((s) => s.id !== id), meals: plan.meals.filter((m) => m.slot !== id) };
}

/** Switching to "single day" keeps `keepDay` as the typical day. */
export function setDayMode(plan: NutritionPlan, mode: NutritionDayMode, keepDay = 0): NutritionPlan {
  if (mode === plan.dayMode) return plan;
  if (mode === "weekdays") return { ...plan, dayMode: mode };
  return { ...plan, dayMode: mode, meals: plan.meals.filter((m) => m.day === keepDay).map((m) => ({ ...m, day: 0 })) };
}

/** Plan → payload for the server (also used for exports). */
export function toNutritionInput(plan: NutritionPlan): NutritionPlanInput {
  return {
    id: plan.id,
    name: plan.name.trim() || "Piano senza nome",
    clientName: plan.clientName?.trim() || null,
    goal: plan.goal?.trim() || null,
    notes: plan.notes?.trim() || null,
    dayMode: plan.dayMode,
    slots: plan.slots.map((s) => ({ id: s.id, label: s.label.trim() || "Pasto" })),
    targets: plan.targets,
    isTemplate: plan.isTemplate,
    meals: plan.meals.map((m) => ({
      ...m,
      name: m.name.trim(),
      alternatives: m.alternatives?.trim() || null,
      notes: m.notes?.trim() || null,
      preparation: m.preparation?.trim() || null,
    })),
  };
}
