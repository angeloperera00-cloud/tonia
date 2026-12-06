import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings, getWorkout, listExercises } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { WorkoutPreview } from "@/components/plans/preview";

export const metadata: Metadata = { title: "Anteprima scheda" };
export const dynamic = "force-dynamic";

export default async function WorkoutPreviewPage({ params }: PageProps<"/allenamenti/[id]/anteprima">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [plan, exercises, settings] = await Promise.all([getWorkout(id), listExercises(), getSettings()]);
  if (!plan) notFound();
  const used = new Set(plan.days.flatMap((d) => d.exercises.map((e) => e.exerciseId)));
  return <WorkoutPreview plan={plan} exercises={exercises.filter((e) => used.has(e.id))} settings={settings} />;
}
