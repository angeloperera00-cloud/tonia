import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings, getWorkout, listExercises, recentExerciseIds } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { WorkoutEditor } from "@/components/workouts/workout-editor";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/allenamenti/[id]">): Promise<Metadata> {
  const { id } = await params;
  const plan = idSchema.safeParse(id).success ? await getWorkout(id) : null;
  return { title: plan?.name || "Scheda" };
}

export default async function EditWorkoutPage({ params }: PageProps<"/allenamenti/[id]">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [plan, exercises, settings, recents] = await Promise.all([getWorkout(id), listExercises(), getSettings(), recentExerciseIds()]);
  if (!plan) notFound();
  return <WorkoutEditor key={plan.id} initialPlan={plan} isNew={false} exercises={exercises} favorites={settings.favoriteExercises} recents={recents} defaults={settings} templates={[]} />;
}
