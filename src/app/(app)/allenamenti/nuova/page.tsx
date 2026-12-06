import type { Metadata } from "next";
import { emptyWorkout, getSettings, getWorkout, listExercises, listWorkouts, recentExerciseIds } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { uuid } from "@/lib/id";
import type { WorkoutPlan } from "@/lib/domain/types";
import { WorkoutEditor } from "@/components/workouts/workout-editor";

export const metadata: Metadata = { title: "Nuova scheda" };
export const dynamic = "force-dynamic";

/** New plan (not saved until Tonia writes something). ?modello=<id> starts from one of her templates. */
export default async function NewWorkoutPage({ searchParams }: PageProps<"/allenamenti/nuova">) {
  const { modello } = await searchParams;
  const [exercises, settings, recents, all] = await Promise.all([listExercises(), getSettings(), recentExerciseIds(), listWorkouts()]);

  let plan = emptyWorkout();
  const template = typeof modello === "string" && idSchema.safeParse(modello).success ? await getWorkout(modello) : null;
  if (template) plan = fromTemplate(template, plan);

  return (
    <WorkoutEditor
      key={plan.id}
      initialPlan={plan}
      isNew
      exercises={exercises}
      favorites={settings.favoriteExercises}
      recents={recents}
      defaults={settings}
      templates={all.filter((p) => p.isTemplate).map((p) => ({ id: p.id, name: p.name }))}
    />
  );
}

function fromTemplate(template: WorkoutPlan, base: WorkoutPlan): WorkoutPlan {
  const supersets = new Map<string, string>();
  return {
    ...base,
    name: template.name,
    goal: template.goal,
    duration: template.duration,
    notes: template.notes,
    dayMode: template.dayMode,
    days: template.days.map((d) => ({
      ...d,
      id: uuid(),
      exercises: d.exercises.map((e) => {
        if (e.supersetId && !supersets.has(e.supersetId)) supersets.set(e.supersetId, uuid());
        return { ...e, id: uuid(), supersetId: e.supersetId ? supersets.get(e.supersetId)! : null };
      }),
    })),
  };
}
