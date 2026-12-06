import Link from "next/link";
import { ChevronRight, Dumbbell, Plus, UtensilsCrossed } from "lucide-react";
import type { NutritionSummary, WorkoutSummary } from "@/lib/domain/types";
import { Button } from "@/components/ui/button";
import { planMeta, updatedLabel } from "@/components/plans/plan-text";

const SHOWN = 3;

/** "Le mie schede" and "I miei piani alimentari" on the home page: latest items or a friendly empty state. */
export function RecentPlans({ workouts, nutrition }: { workouts: WorkoutSummary[]; nutrition: NutritionSummary[] }) {
  if (workouts.length === 0 && nutrition.length === 0) {
    return (
      <section className="mt-8 flex flex-col items-center rounded-[26px] border border-dashed border-border-strong bg-card/60 px-6 py-10 text-center">
        <p className="text-[17px] font-semibold">Non hai ancora creato nessuna scheda.</p>
        <p className="mt-1 max-w-sm text-[14.5px] text-muted-foreground">Inizia da qui: bastano pochi minuti e la puoi inviare subito su WhatsApp.</p>
        <Button asChild size="lg" className="mt-5">
          <Link href="/allenamenti/nuova">
            <Plus /> Crea la prima scheda
          </Link>
        </Button>
      </section>
    );
  }

  return (
    <section className="mt-9 flex flex-col gap-6">
      <PlanGroup
        title="Le mie schede"
        href="/allenamenti"
        icon={<Dumbbell className="size-5" />}
        empty="Nessuna scheda creata"
        total={workouts.length}
        items={workouts.slice(0, SHOWN).map((w) => ({ id: w.id, href: `/allenamenti/${w.id}`, name: w.name, meta: planMeta("workout", w), updatedAt: w.updatedAt }))}
        createHref="/allenamenti/nuova"
        createLabel="Crea scheda"
        feminine
      />
      <PlanGroup
        title="I miei piani alimentari"
        href="/alimentazione"
        icon={<UtensilsCrossed className="size-5" />}
        empty="Nessun piano creato"
        total={nutrition.length}
        items={nutrition.slice(0, SHOWN).map((n) => ({ id: n.id, href: `/alimentazione/${n.id}`, name: n.name, meta: planMeta("nutrition", n), updatedAt: n.updatedAt }))}
        createHref="/alimentazione/nuovo"
        createLabel="Crea piano"
      />
    </section>
  );
}

function PlanGroup(props: {
  title: string;
  href: string;
  icon: React.ReactNode;
  empty: string;
  total: number;
  items: { id: string; href: string; name: string; meta: string; updatedAt: string }[];
  createHref: string;
  createLabel: string;
  feminine?: boolean;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-tight">
          <span className="text-forest">{props.icon}</span>
          {props.title}
        </h2>
        {props.total > 0 && (
          <Link href={props.href} className="flex h-9 items-center gap-0.5 rounded-lg px-2 text-[14px] font-semibold text-primary hover:bg-pale">
            {props.total > SHOWN ? `${props.feminine ? "Tutte" : "Tutti"} (${props.total})` : props.feminine ? "Vedi tutte" : "Vedi tutti"} <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      {props.items.length === 0 ? (
        <Link href={props.createHref} className="flex items-center gap-3 rounded-2xl border border-dashed border-border-strong px-4 py-4 text-[15px] text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
          <span className="flex-1">{props.empty}</span>
          <span className="flex items-center gap-1 font-semibold text-primary">
            <Plus className="size-4" /> {props.createLabel}
          </span>
        </Link>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
          {props.items.map((item) => (
            <li key={item.id}>
              <Link href={item.href} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/60 active:bg-muted">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-semibold">{item.name || "Senza nome"}</span>
                  <span className="block truncate text-[13.5px] text-muted-foreground">{[item.meta, updatedLabel(item.updatedAt)].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
