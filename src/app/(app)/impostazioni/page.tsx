import type { Metadata } from "next";
import { dataMode, getSettings, listExercises, listFoods } from "@/lib/data/repo";
import { isProduction } from "@/lib/auth/config";
import { PageHeader } from "@/components/shell/app-shell";
import { SettingsView } from "@/components/settings/settings-view";

export const metadata: Metadata = { title: "Impostazioni" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, exercises, foods] = await Promise.all([getSettings(), listExercises(), listFoods()]);
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <PageHeader title="Impostazioni" />
      <SettingsView
        settings={settings}
        counts={{ exercises: exercises.filter((e) => e.isCustom).length, foods: foods.filter((f) => f.isCustom).length }}
        storage={{ mode: dataMode(), production: isProduction() }}
      />
    </div>
  );
}
