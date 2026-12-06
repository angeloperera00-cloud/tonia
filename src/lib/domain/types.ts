import type { DayMode, Equipment, ExerciseCategory, FoodCategory, FoodUnit, MealSlotDef, MealUnit, MuscleGroup } from "./constants";

export type DataMode = "local" | "supabase";

/** Tonia's details (shown on PDFs) and editor defaults. */
export interface Settings {
  fullName: string;
  title: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  pdfFooter: string | null;
  defaultSets: number;
  defaultReps: string;
  defaultRestSeconds: number;
  favoriteExercises: string[];
  favoriteFoods: string[];
  updatedAt: string;
}

/* --------------------------------- esercizi --------------------------------- */
export interface Exercise {
  id: string;
  name: string;
  categories: ExerciseCategory[];
  primaryMuscles: MuscleGroup[];
  equipment: Equipment;
  description: string | null;
  instructions: string[];
  imageUrls: string[];
  /** Created by Tonia (editable); built-in exercises are read-only. */
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  sets: number;
  /** "10", "8-12", "30s", "AMRAP" */
  reps: string;
  restSeconds: number;
  /** Free text: "12 kg", "corpo libero", "RPE 8"… */
  weight: string | null;
  notes: string | null;
  /** Consecutive exercises sharing an id form a superset. */
  supersetId: string | null;
}

export interface WorkoutDay {
  id: string;
  /** Position 0…6. In "weekdays" mode 0 = Monday … 6 = Sunday. */
  weekday: number;
  /** Custom name ("Allenamento A") or an optional subtitle in weekday mode. */
  title: string | null;
  notes: string | null;
  exercises: WorkoutExercise[];
}

export interface WorkoutPlan {
  id: string;
  name: string;
  clientName: string | null;
  goal: string | null;
  duration: string | null;
  notes: string | null;
  dayMode: DayMode;
  days: WorkoutDay[];
  isTemplate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSummary {
  id: string;
  name: string;
  clientName: string | null;
  goal: string | null;
  isTemplate: boolean;
  updatedAt: string;
  dayCount: number;
  exerciseCount: number;
}

/* ---------------------------------- alimenti --------------------------------- */
export interface Nutrients {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface RecipeIngredient {
  foodId: string;
  /** in the ingredient's own unit (g or ml) */
  amount: number;
}

export interface Food {
  id: string;
  name: string;
  category: FoodCategory;
  kind: "food" | "recipe";
  imageUrl: string | null;
  unit: FoodUnit;
  /** default portion, in `unit` */
  servingSize: number;
  servingLabel: string | null;
  /** nutrients per 100 g / 100 ml, null when Tonia didn't enter them */
  per100: Nutrients | null;
  servings: number | null;
  ingredients: RecipeIngredient[];
  notes: string | null;
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MealEntry {
  id: string;
  /** 0 = Monday … 6 = Sunday (always 0 in a "single day" plan) */
  day: number;
  /** id of a meal in the plan's `slots` */
  slot: string;
  position: number;
  foodId: string | null;
  name: string;
  imageUrl: string | null;
  amount: number | null;
  unit: MealUnit | null;
  alternatives: string | null;
  notes: string | null;
  preparation: string | null;
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

export interface NutritionTargets {
  kcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
}

/** "weekdays": Lunedì…Domenica · "single": one typical day repeated every day */
export type NutritionDayMode = "weekdays" | "single";

export interface NutritionPlan {
  id: string;
  name: string;
  clientName: string | null;
  goal: string | null;
  notes: string | null;
  dayMode: NutritionDayMode;
  slots: MealSlotDef[];
  targets: NutritionTargets;
  meals: MealEntry[];
  isTemplate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NutritionSummary {
  id: string;
  name: string;
  clientName: string | null;
  goal: string | null;
  isTemplate: boolean;
  updatedAt: string;
  dayCount: number;
  mealCount: number;
}
