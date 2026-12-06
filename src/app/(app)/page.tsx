import { ArrowRight, Dumbbell, Salad } from "lucide-react";
import Link from "next/link";
import { getSettings, listNutrition, listWorkouts } from "@/lib/data/repo";
import { RecentPlans } from "@/components/home/recent-plans";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, workouts, nutrition] = await Promise.all([getSettings(), listWorkouts(), listNutrition()]);
  const firstName = settings.fullName.trim().split(/\s+/)[0] || "Tonia";

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col">
      <section className="mb-6">
        <h1 className="text-[30px] leading-tight font-bold tracking-tight md:text-[36px]">
          Ciao, {firstName}! <span aria-hidden>👋</span>
        </h1>
        <p className="mt-1.5 text-[17px] text-muted-foreground">Cosa vuoi creare oggi?</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Link
          href="/allenamenti/nuova"
          className="group relative flex min-h-[150px] flex-col justify-between overflow-hidden rounded-[26px] bg-forest-2 p-5 text-white shadow-[0_18px_40px_-24px_rgb(18_62_48/0.7)] outline-none transition-transform duration-200 focus-visible:ring-4 focus-visible:ring-ring/30 active:scale-[0.99] sm:min-h-[190px] sm:p-6"
        >
          <Dumbbell className="size-9 stroke-[1.8]" />
          <div className="mt-6">
            <h2 className="text-[20px] font-bold tracking-tight sm:text-[22px]">Crea scheda di allenamento</h2>
            <p className="mt-1 text-[14.5px] text-white/80">Prepara un nuovo programma.</p>
          </div>
          <ArrowRight className="absolute right-5 bottom-5 size-6 transition-transform duration-200 group-hover:translate-x-1 sm:right-6 sm:bottom-6" />
        </Link>
        <Link
          href="/alimentazione/nuovo"
          className="group relative flex min-h-[150px] flex-col justify-between overflow-hidden rounded-[26px] border border-primary/15 bg-pale p-5 text-forest shadow-[0_18px_40px_-28px_rgb(18_62_48/0.45)] outline-none transition-transform duration-200 focus-visible:ring-4 focus-visible:ring-ring/30 active:scale-[0.99] sm:min-h-[190px] sm:p-6"
        >
          <Salad className="size-9 stroke-[1.8]" />
          <div className="mt-6">
            <h2 className="text-[20px] font-bold tracking-tight sm:text-[22px]">Crea piano alimentare</h2>
            <p className="mt-1 text-[14.5px] text-forest/75">Organizza i pasti della settimana.</p>
          </div>
          <ArrowRight className="absolute right-5 bottom-5 size-6 transition-transform duration-200 group-hover:translate-x-1 sm:right-6 sm:bottom-6" />
        </Link>
      </div>

      <RecentPlans workouts={workouts.filter((w) => !w.isTemplate)} nutrition={nutrition.filter((n) => !n.isTemplate)} />
    </div>
  );
}
