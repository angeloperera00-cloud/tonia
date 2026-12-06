import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getNutrition, getSettings, listFoods, recentFoodIds } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { NutritionEditor } from "@/components/nutrition/nutrition-editor";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/alimentazione/[id]">): Promise<Metadata> {
  const { id } = await params;
  const plan = idSchema.safeParse(id).success ? await getNutrition(id) : null;
  return { title: plan?.name || "Piano alimentare" };
}

export default async function EditNutritionPage({ params }: PageProps<"/alimentazione/[id]">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [plan, foods, settings, recents] = await Promise.all([getNutrition(id), listFoods(), getSettings(), recentFoodIds()]);
  if (!plan) notFound();
  return <NutritionEditor key={plan.id} initialPlan={plan} isNew={false} foods={foods} favorites={settings.favoriteFoods} recents={recents} templates={[]} />;
}
