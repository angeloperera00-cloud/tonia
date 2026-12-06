import type { Metadata } from "next";
import { getSettings, listExercises } from "@/lib/data/repo";
import { ExerciseLibrary } from "@/components/settings/library-views";

export const metadata: Metadata = { title: "I miei esercizi" };
export const dynamic = "force-dynamic";

export default async function ExercisesPage() {
  const [exercises, settings] = await Promise.all([listExercises(), getSettings()]);
  return <ExerciseLibrary exercises={exercises} favorites={settings.favoriteExercises} />;
}
