import type { Metadata } from "next";
import { emptyNutrition, getNutrition, getSettings, listFoods, listNutrition, recentFoodIds } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { uuid } from "@/lib/id";
import { NutritionEditor } from "@/components/nutrition/nutrition-editor";

export const metadata: Metadata = { title: "Nuovo piano alimentare" };
export const dynamic = "force-dynamic";

/** New plan (not saved until Tonia writes something). ?modello=<id> starts from one of her templates. */
export default async function NewNutritionPage({ searchParams }: PageProps<"/alimentazione/nuovo">) {
  const { modello } = await searchParams;
  const [foods, settings, recents, all] = await Promise.all([listFoods(), getSettings(), recentFoodIds(), listNutrition()]);
  let plan = emptyNutrition();
  const template = typeof modello === "string" && idSchema.safeParse(modello).success ? await getNutrition(modello) : null;
  if (template) {
    plan = {
      ...plan,
      name: template.name,
      goal: template.goal,
      notes: template.notes,
      dayMode: template.dayMode,
      slots: template.slots,
      targets: template.targets,
      meals: template.meals.map((m) => ({ ...m, id: uuid() })),
    };
  }
  return (
    <NutritionEditor
      key={plan.id}
      initialPlan={plan}
      isNew
      foods={foods}
      favorites={settings.favoriteFoods}
      recents={recents}
      templates={all.filter((p) => p.isTemplate).map((p) => ({ id: p.id, name: p.name }))}
    />
  );
}
