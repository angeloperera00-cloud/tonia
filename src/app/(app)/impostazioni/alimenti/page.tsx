import type { Metadata } from "next";
import { getSettings, listFoods } from "@/lib/data/repo";
import { FoodLibrary } from "@/components/settings/library-views";

export const metadata: Metadata = { title: "I miei alimenti" };
export const dynamic = "force-dynamic";

export default async function FoodsPage() {
  const [foods, settings] = await Promise.all([listFoods(), getSettings()]);
  return <FoodLibrary foods={foods} favorites={settings.favoriteFoods} />;
}
