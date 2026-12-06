import { z } from "zod";
import { DAY_MODES, EQUIPMENT, EXERCISE_CATEGORIES, FOOD_CATEGORIES, FOOD_UNITS, MAX_MEAL_SLOTS, MEAL_UNITS, MUSCLE_GROUPS } from "./constants";

/** uuid-like ids (built-in library ids are deterministic uuids, new ids come from crypto.randomUUID). */
export const idSchema = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "ID non valido");

/** Trimmed optional text: "" → null. */
const text = (max: number) =>
  z
    .string()
    .max(max, `Massimo ${max} caratteri`)
    .nullish()
    .transform((v) => (v?.trim() ? v.trim() : null));

const name = (max: number, fallback: string) =>
  z
    .string()
    .max(max, `Massimo ${max} caratteri`)
    .transform((v) => v.trim() || fallback);

const number = (min: number, max: number) => z.number().finite().min(min).max(max);

/* ---------------------------------- workout ---------------------------------- */
export const workoutExerciseSchema = z.object({
  id: idSchema,
  exerciseId: idSchema,
  sets: z.number().int().min(1, "Almeno 1 serie").max(20, "Massimo 20 serie"),
  reps: z.string().trim().min(1, "Inserisci le ripetizioni").max(20, "Ripetizioni: massimo 20 caratteri"),
  restSeconds: z.number().int().min(0).max(900, "Recupero massimo 15 minuti"),
  weight: text(30),
  notes: text(500),
  supersetId: idSchema.nullable(),
});

export const workoutDaySchema = z.object({
  id: idSchema,
  weekday: z.number().int().min(0).max(6),
  title: text(60),
  notes: text(1000),
  exercises: z.array(workoutExerciseSchema).max(40, "Massimo 40 esercizi per giorno"),
});

export const workoutPlanSchema = z
  .object({
    id: idSchema,
    name: name(120, "Scheda senza nome"),
    clientName: text(120),
    goal: text(200),
    duration: text(60),
    notes: text(3000),
    dayMode: z.enum(DAY_MODES),
    days: z.array(workoutDaySchema).max(7),
    isTemplate: z.boolean(),
  })
  .refine((p) => new Set(p.days.map((d) => d.weekday)).size === p.days.length, { message: "Giorni duplicati", path: ["days"] });
export type WorkoutPlanInput = z.infer<typeof workoutPlanSchema>;

/* --------------------------------- nutrition --------------------------------- */
const nutrient = number(0, 10000).nullable();

export const mealEntrySchema = z.object({
  id: idSchema,
  day: z.number().int().min(0).max(6),
  slot: z.string().min(1).max(60),
  position: z.number().int().min(0).max(1000),
  foodId: idSchema.nullable(),
  name: z.string().trim().min(1, "Scrivi l'alimento").max(160, "Nome alimento: massimo 160 caratteri"),
  imageUrl: z
    .string()
    .max(300)
    .regex(/^\/foods\/[a-z0-9-]+\.png$/, "Immagine non valida")
    .nullable(),
  amount: number(0, 100000).nullable(),
  unit: z.enum(MEAL_UNITS).nullable(),
  alternatives: text(500),
  notes: text(500),
  preparation: text(1000),
  kcal: nutrient,
  protein: nutrient,
  carbs: nutrient,
  fat: nutrient,
});

export const nutritionPlanSchema = z
  .object({
    id: idSchema,
    name: name(120, "Piano senza nome"),
    clientName: text(120),
    goal: text(200),
    notes: text(3000),
    dayMode: z.enum(["weekdays", "single"]),
    slots: z
      .array(z.object({ id: z.string().min(1).max(60), label: name(40, "Pasto") }))
      .min(1, "Serve almeno un pasto")
      .max(MAX_MEAL_SLOTS),
    targets: z.object({ kcal: nutrient, protein: nutrient, carbs: nutrient, fat: nutrient }),
    meals: z.array(mealEntrySchema).max(1500),
    isTemplate: z.boolean(),
  })
  .refine((p) => new Set(p.slots.map((s) => s.id)).size === p.slots.length, { message: "Pasti duplicati", path: ["slots"] })
  .refine((p) => p.meals.every((m) => p.slots.some((s) => s.id === m.slot)), { message: "Alimento in un pasto inesistente", path: ["meals"] });
export type NutritionPlanInput = z.infer<typeof nutritionPlanSchema>;

/* ---------------------------------- library ---------------------------------- */
export const exerciseSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(2, "Scrivi il nome dell'esercizio").max(100, "Nome: massimo 100 caratteri"),
  category: z.enum(EXERCISE_CATEGORIES),
  description: text(500),
  instructions: text(2000),
  equipment: z.enum(EQUIPMENT).optional(),
  primaryMuscles: z.array(z.enum(MUSCLE_GROUPS)).max(6).optional(),
});
export type ExerciseInput = z.infer<typeof exerciseSchema>;

export const foodSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(2, "Scrivi il nome dell'alimento").max(120, "Nome: massimo 120 caratteri"),
  category: z.enum(FOOD_CATEGORIES),
  unit: z.enum(FOOD_UNITS),
  servingSize: number(0.1, 5000),
  notes: text(500),
  /** per 100 g/ml — optional: Tonia can save a food without nutrition values */
  per100: z.object({ kcal: number(0, 900), protein: number(0, 100), carbs: number(0, 100), fat: number(0, 100) }).nullable(),
});
export type FoodInput = z.infer<typeof foodSchema>;

/* --------------------------------- settings ---------------------------------- */
export const settingsSchema = z.object({
  fullName: name(80, "Tonia"),
  title: text(80),
  phone: text(40),
  email: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => v || null)
    .refine((v) => v === null || z.email().safeParse(v).success, "Email non valida"),
  instagram: text(60),
  pdfFooter: text(300),
  defaultSets: z.number().int().min(1).max(20),
  defaultReps: z.string().trim().min(1).max(20),
  defaultRestSeconds: z.number().int().min(0).max(900),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

/** First validation error as a readable Italian message. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message && !issue.message.startsWith("Invalid") ? issue.message : "Alcuni dati non sono validi. Controlla e riprova.";
}
