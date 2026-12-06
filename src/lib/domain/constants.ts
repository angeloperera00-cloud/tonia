/* ---------------------------------- esercizi ---------------------------------- */
export const EXERCISE_CATEGORIES = ["gambe", "glutei", "petto", "schiena", "spalle", "braccia", "addominali", "cardio", "mobilita", "corpo_libero"] as const;
export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];
export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  gambe: "Gambe",
  glutei: "Glutei",
  petto: "Petto",
  schiena: "Schiena",
  spalle: "Spalle",
  braccia: "Braccia",
  addominali: "Addominali",
  cardio: "Cardio",
  mobilita: "Mobilità",
  corpo_libero: "Corpo libero",
};

/** Muscles of the built-in library (used to derive categories and in exercise details). */
export const MUSCLE_GROUPS = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "forearms",
  "core",
  "glutes",
  "quadriceps",
  "hamstrings",
  "calves",
  "adductors",
  "full_body",
  "cardio",
] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: "Petto",
  back: "Dorsali",
  shoulders: "Spalle",
  biceps: "Bicipiti",
  triceps: "Tricipiti",
  forearms: "Avambracci",
  core: "Core",
  glutes: "Glutei",
  quadriceps: "Quadricipiti",
  hamstrings: "Femorali",
  calves: "Polpacci",
  adductors: "Adduttori",
  full_body: "Total body",
  cardio: "Cardio",
};
export const MUSCLE_TO_CATEGORY: Record<MuscleGroup, ExerciseCategory> = {
  chest: "petto",
  back: "schiena",
  shoulders: "spalle",
  biceps: "braccia",
  triceps: "braccia",
  forearms: "braccia",
  core: "addominali",
  glutes: "glutei",
  quadriceps: "gambe",
  hamstrings: "gambe",
  calves: "gambe",
  adductors: "gambe",
  full_body: "corpo_libero",
  cardio: "cardio",
};

export const EQUIPMENT = ["barbell", "dumbbell", "kettlebell", "machine", "cable", "bodyweight", "bands", "other"] as const;
export type Equipment = (typeof EQUIPMENT)[number];
export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: "Bilanciere",
  dumbbell: "Manubri",
  kettlebell: "Kettlebell",
  machine: "Macchina",
  cable: "Cavi",
  bodyweight: "Corpo libero",
  bands: "Elastici",
  other: "Altro",
};

/* ----------------------------------- giorni ----------------------------------- */
/** 0 = Monday … 6 = Sunday */
export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
export const WEEKDAY_LABELS = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"] as const;
export const WEEKDAY_SHORT = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"] as const;
export const MAX_DAYS = 7;

/** "weekdays": Lunedì…Domenica · "custom": Giorno 1, Allenamento A… (named by Tonia) */
export const DAY_MODES = ["weekdays", "custom"] as const;
export type DayMode = (typeof DAY_MODES)[number];

/* ------------------------------------ pasti ------------------------------------ */
export interface MealSlotDef {
  id: string;
  label: string;
}
/** Default meals of a new nutrition plan. Tonia can rename, remove and add her own. */
export const DEFAULT_MEAL_SLOTS: MealSlotDef[] = [
  { id: "colazione", label: "Colazione" },
  { id: "spuntino", label: "Spuntino" },
  { id: "pranzo", label: "Pranzo" },
  { id: "merenda", label: "Merenda" },
  { id: "cena", label: "Cena" },
];
/** Suggestions offered when adding a meal. */
export const MEAL_SLOT_SUGGESTIONS = ["Colazione", "Spuntino", "Pranzo", "Merenda", "Cena", "Pre-allenamento", "Post-allenamento", "Prima di dormire", "Altro"];
export const MAX_MEAL_SLOTS = 10;

export const MEAL_UNITS = ["g", "ml", "pz", "porzione", "cucchiaio", "cucchiaino", "tazza", "fetta", "q.b."] as const;
export type MealUnit = (typeof MEAL_UNITS)[number];
export const MEAL_UNIT_LABELS: Record<MealUnit, string> = {
  g: "g",
  ml: "ml",
  pz: "pz",
  porzione: "porzione",
  cucchiaio: "cucchiaio",
  cucchiaino: "cucchiaino",
  tazza: "tazza",
  fetta: "fetta",
  "q.b.": "q.b.",
};

/* ---------------------------------- alimenti ---------------------------------- */
export const FOOD_CATEGORIES = [
  "grains",
  "dairy",
  "meat_fish",
  "eggs",
  "legumes",
  "fruit",
  "vegetables",
  "nuts_seeds",
  "fats_oils",
  "sweets",
  "drinks",
  "supplements",
  "dishes",
  "other",
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];
export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  grains: "Cereali e derivati",
  dairy: "Latte e derivati",
  meat_fish: "Carne e pesce",
  eggs: "Uova",
  legumes: "Legumi",
  fruit: "Frutta",
  vegetables: "Verdura",
  nuts_seeds: "Frutta secca e semi",
  fats_oils: "Grassi e condimenti",
  sweets: "Dolci",
  drinks: "Bevande",
  supplements: "Integratori",
  dishes: "Piatti e ricette",
  other: "Altro",
};

export const FOOD_UNITS = ["g", "ml"] as const;
export type FoodUnit = (typeof FOOD_UNITS)[number];
