import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getNutrition, getSettings } from "@/lib/data/repo";
import { idSchema } from "@/lib/domain/schemas";
import { NutritionPreview } from "@/components/plans/preview";

export const metadata: Metadata = { title: "Anteprima piano" };
export const dynamic = "force-dynamic";

export default async function NutritionPreviewPage({ params }: PageProps<"/alimentazione/[id]/anteprima">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [plan, settings] = await Promise.all([getNutrition(id), getSettings()]);
  if (!plan) notFound();
  return <NutritionPreview plan={plan} settings={settings} />;
}
