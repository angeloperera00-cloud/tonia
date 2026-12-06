import "server-only";
import { getStore, StoreError } from "./store";
import { buildExerciseLibrary, buildFoodLibrary } from "./seed/library";
import type { Exercise, Food, NutritionPlan, NutritionSummary, Settings, WorkoutPlan, WorkoutSummary } from "@/lib/domain/types";
import type { ExerciseInput, FoodInput, NutritionPlanInput, SettingsInput, WorkoutPlanInput } from "@/lib/domain/schemas";
import { DEFAULT_MEAL_SLOTS } from "@/lib/domain/constants";
import { nutritionCounts } from "@/lib/domain/nutrition";
import { workoutCounts } from "@/lib/domain/workout";
import { uuid } from "@/lib/id";

export { StoreError };
export class NotFoundError extends StoreError {}

const now = () => new Date().toISOString();
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, "it", { sensitivity: "base" });
const byRecent = <T extends { updatedAt: string }>(a: T, b: T) => b.updatedAt.localeCompare(a.updatedAt);

/* ---------------------------------- settings --------------------------------- */
export const DEFAULT_SETTINGS: Settings = {
  fullName: "Tonia",
  title: "Personal trainer",
  phone: null,
  email: null,
  instagram: null,
  pdfFooter: null,
  defaultSets: 3,
  defaultReps: "10",
  defaultRestSeconds: 90,
  favoriteExercises: [],
  favoriteFoods: [],
  updatedAt: new Date(0).toISOString(),
};

export async function getSettings(): Promise<Settings> {
  const saved = await getStore().get<Settings>("settings", "main");
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveSettings(input: SettingsInput): Promise<Settings> {
  const next: Settings = { ...(await getSettings()), ...input, updatedAt: now() };
  await getStore().put("settings", "main", next);
  return next;
}

export async function toggleFavorite(kind: "exercise" | "food", id: string): Promise<boolean> {
  const settings = await getSettings();
  const key = kind === "exercise" ? "favoriteExercises" : "favoriteFoods";
  const list = settings[key];
  const on = !list.includes(id);
  const next = { ...settings, [key]: on ? [id, ...list].slice(0, 200) : list.filter((x) => x !== id), updatedAt: now() };
  await getStore().put("settings", "main", next);
  return on;
}

/* ---------------------------------- library ---------------------------------- */
const builtins = { exercises: buildExerciseLibrary("2026-01-01T00:00:00.000Z"), foods: buildFoodLibrary("2026-01-01T00:00:00.000Z") };
const builtinExerciseIds = new Set(builtins.exercises.map((e) => e.id));
const builtinFoodIds = new Set(builtins.foods.map((f) => f.id));

export async function listExercises(): Promise<Exercise[]> {
  const custom = await getStore().all<Exercise>("exercise");
  return [...builtins.exercises, ...custom].sort(byName);
}

export async function saveExercise(input: ExerciseInput): Promise<Exercise> {
  if (builtinExerciseIds.has(input.id)) throw new StoreError("Gli esercizi predefiniti non si possono modificare: creane uno nuovo.");
  const store = getStore();
  const current = await store.get<Exercise>("exercise", input.id);
  const all = await listExercises();
  const clash = all.find((e) => e.id !== input.id && e.name.toLowerCase() === input.name.toLowerCase());
  if (clash) throw new StoreError(`Esiste già un esercizio chiamato "${clash.name}".`);
  const exercise: Exercise = {
    id: input.id,
    name: input.name,
    categories: [input.category],
    primaryMuscles: input.primaryMuscles ?? current?.primaryMuscles ?? [],
    equipment: input.equipment ?? current?.equipment ?? "other",
    description: input.description,
    instructions: input.instructions ? input.instructions.split(/\n+/).map((s) => s.trim()).filter(Boolean) : [],
    imageUrls: [],
    isCustom: true,
    createdAt: current?.createdAt ?? now(),
    updatedAt: now(),
  };
  await store.put("exercise", exercise.id, exercise);
  return exercise;
}

export async function deleteExercise(id: string): Promise<void> {
  if (builtinExerciseIds.has(id)) throw new StoreError("Gli esercizi predefiniti non si possono eliminare.");
  const used = (await getStore().all<WorkoutPlan>("workout")).filter((p) => p.days.some((d) => d.exercises.some((e) => e.exerciseId === id)));
  if (used.length) throw new StoreError(`Esercizio usato in ${used.length === 1 ? "1 scheda" : `${used.length} schede`}: toglilo prima dalle schede.`);
  await getStore().remove("exercise", id);
}

export async function listFoods(): Promise<Food[]> {
  const custom = await getStore().all<Food>("food");
  return [...builtins.foods, ...custom].sort(byName);
}

export async function saveFood(input: FoodInput): Promise<Food> {
  if (builtinFoodIds.has(input.id)) throw new StoreError("Gli alimenti predefiniti non si possono modificare: creane uno nuovo.");
  const store = getStore();
  const current = await store.get<Food>("food", input.id);
  const food: Food = {
    id: input.id,
    name: input.name,
    category: input.category,
    kind: "food",
    imageUrl: null,
    unit: input.unit,
    servingSize: input.servingSize,
    servingLabel: null,
    per100: input.per100,
    servings: null,
    ingredients: [],
    notes: input.notes,
    isCustom: true,
    createdAt: current?.createdAt ?? now(),
    updatedAt: now(),
  };
  await store.put("food", food.id, food);
  return food;
}

/** Meal entries keep their own copy of the name, so deleting a food never breaks a plan. */
export async function deleteFood(id: string): Promise<void> {
  if (builtinFoodIds.has(id)) throw new StoreError("Gli alimenti predefiniti non si possono eliminare.");
  await getStore().remove("food", id);
}

/* ---------------------------------- workouts --------------------------------- */
export function emptyWorkout(id = uuid()): WorkoutPlan {
  return { id, name: "", clientName: null, goal: null, duration: null, notes: null, dayMode: "weekdays", days: [], isTemplate: false, createdAt: now(), updatedAt: now() };
}

const workoutSummary = (p: WorkoutPlan): WorkoutSummary => ({
  id: p.id,
  name: p.name,
  clientName: p.clientName,
  goal: p.goal,
  isTemplate: p.isTemplate,
  updatedAt: p.updatedAt,
  ...workoutCounts(p),
});

export async function listWorkouts(): Promise<WorkoutSummary[]> {
  return (await getStore().all<WorkoutPlan>("workout")).sort(byRecent).map(workoutSummary);
}

export async function getWorkout(id: string): Promise<WorkoutPlan | null> {
  return getStore().get<WorkoutPlan>("workout", id);
}

export async function saveWorkout(input: WorkoutPlanInput): Promise<WorkoutPlan> {
  const current = await getWorkout(input.id);
  const plan: WorkoutPlan = { ...input, createdAt: current?.createdAt ?? now(), updatedAt: now() };
  await getStore().put("workout", plan.id, plan);
  return plan;
}

export async function deleteWorkout(id: string): Promise<void> {
  await getStore().remove("workout", id);
}

/** Copy with new ids. `template`: true = save as template, false = new plan from a template. */
export async function duplicateWorkout(id: string, options: { template?: boolean } = {}): Promise<WorkoutPlan> {
  const source = await getWorkout(id);
  if (!source) throw new NotFoundError("Scheda non trovata.");
  const supersets = new Map<string, string>();
  const isTemplate = options.template ?? source.isTemplate;
  const copy: WorkoutPlan = {
    ...source,
    id: uuid(),
    name: options.template === undefined ? `${source.name} (copia)` : source.name,
    clientName: options.template === undefined ? source.clientName : isTemplate ? null : source.clientName,
    isTemplate,
    days: source.days.map((d) => ({
      ...d,
      id: uuid(),
      exercises: d.exercises.map((e) => {
        if (e.supersetId && !supersets.has(e.supersetId)) supersets.set(e.supersetId, uuid());
        return { ...e, id: uuid(), supersetId: e.supersetId ? supersets.get(e.supersetId)! : null };
      }),
    })),
    createdAt: now(),
    updatedAt: now(),
  };
  await getStore().put("workout", copy.id, copy);
  return copy;
}

/** Exercises used most recently, newest first. */
export async function recentExerciseIds(limit = 12): Promise<string[]> {
  const plans = (await getStore().all<WorkoutPlan>("workout")).sort(byRecent);
  const seen = new Set<string>();
  for (const p of plans) for (const d of p.days) for (const e of [...d.exercises].reverse()) if (seen.size < limit) seen.add(e.exerciseId);
  return [...seen];
}

/* --------------------------------- nutrition --------------------------------- */
export function emptyNutrition(id = uuid()): NutritionPlan {
  return {
    id,
    name: "",
    clientName: null,
    goal: null,
    notes: null,
    dayMode: "weekdays",
    slots: DEFAULT_MEAL_SLOTS.map((s) => ({ ...s })),
    targets: { kcal: null, protein: null, carbs: null, fat: null },
    meals: [],
    isTemplate: false,
    createdAt: now(),
    updatedAt: now(),
  };
}

const nutritionSummary = (p: NutritionPlan): NutritionSummary => ({
  id: p.id,
  name: p.name,
  clientName: p.clientName,
  goal: p.goal,
  isTemplate: p.isTemplate,
  updatedAt: p.updatedAt,
  ...nutritionCounts(p),
});

export async function listNutrition(): Promise<NutritionSummary[]> {
  return (await getStore().all<NutritionPlan>("nutrition")).sort(byRecent).map(nutritionSummary);
}

export async function getNutrition(id: string): Promise<NutritionPlan | null> {
  return getStore().get<NutritionPlan>("nutrition", id);
}

export async function saveNutrition(input: NutritionPlanInput): Promise<NutritionPlan> {
  const current = await getNutrition(input.id);
  const plan: NutritionPlan = { ...input, createdAt: current?.createdAt ?? now(), updatedAt: now() };
  await getStore().put("nutrition", plan.id, plan);
  return plan;
}

export async function deleteNutrition(id: string): Promise<void> {
  await getStore().remove("nutrition", id);
}

export async function duplicateNutrition(id: string, options: { template?: boolean } = {}): Promise<NutritionPlan> {
  const source = await getNutrition(id);
  if (!source) throw new NotFoundError("Piano non trovato.");
  const isTemplate = options.template ?? source.isTemplate;
  const copy: NutritionPlan = {
    ...source,
    id: uuid(),
    name: options.template === undefined ? `${source.name} (copia)` : source.name,
    clientName: options.template === undefined ? source.clientName : isTemplate ? null : source.clientName,
    isTemplate,
    meals: source.meals.map((m) => ({ ...m, id: uuid() })),
    createdAt: now(),
    updatedAt: now(),
  };
  await getStore().put("nutrition", copy.id, copy);
  return copy;
}

/** Library foods used most recently, newest first. */
export async function recentFoodIds(limit = 12): Promise<string[]> {
  const plans = (await getStore().all<NutritionPlan>("nutrition")).sort(byRecent);
  const seen = new Set<string>();
  for (const p of plans) for (const m of [...p.meals].reverse()) if (m.foodId && seen.size < limit) seen.add(m.foodId);
  return [...seen];
}

/* ----------------------------------- backup ---------------------------------- */
export async function exportAll() {
  const store = getStore();
  const [settings, exercises, foods, workouts, nutrition] = await Promise.all([
    getSettings(),
    store.all<Exercise>("exercise"),
    store.all<Food>("food"),
    store.all<WorkoutPlan>("workout"),
    store.all<NutritionPlan>("nutrition"),
  ]);
  return { app: "Tonia", exportedAt: now(), settings, exercises, foods, workouts, nutrition };
}

export function dataMode() {
  return getStore().mode;
}
