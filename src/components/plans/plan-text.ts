import type { NutritionSummary, WorkoutSummary } from "@/lib/domain/types";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Maria · 3 giorni · 18 esercizi" */
export function planMeta(kind: "workout" | "nutrition", p: WorkoutSummary | NutritionSummary): string {
  const parts: string[] = [];
  if (p.clientName) parts.push(p.clientName);
  if (kind === "workout") {
    const w = p as WorkoutSummary;
    if (w.dayCount) parts.push(plural(w.dayCount, "giorno", "giorni"));
    if (w.exerciseCount) parts.push(plural(w.exerciseCount, "esercizio", "esercizi"));
  } else {
    const n = p as NutritionSummary;
    if (n.mealCount) parts.push(plural(n.mealCount, "alimento", "alimenti"));
  }
  if (parts.length === 0 || (parts.length === 1 && p.clientName)) parts.push(kind === "workout" ? "Ancora vuota" : "Ancora vuoto");
  return parts.join(" · ");
}

/** "oggi", "ieri", "3 giorni fa", "12 mar" */
export function updatedLabel(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(date)) / 86_400_000);
  if (diff <= 0) return "oggi";
  if (diff === 1) return "ieri";
  if (diff < 7) return `${diff} giorni fa`;
  return date.toLocaleDateString("it-IT", { day: "numeric", month: "short", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}
