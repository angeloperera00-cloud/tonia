"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Dumbbell, FileDown, ImageDown, MessageCircle, Pencil, Timer, UtensilsCrossed } from "lucide-react";
import type { Exercise, NutritionPlan, Settings, WorkoutPlan } from "@/lib/domain/types";
import { EXERCISE_CATEGORY_LABELS } from "@/lib/domain/constants";
import { dayName, daySubtitle, formatRest, sortDays, supersetInfo } from "@/lib/domain/workout";
import { daySummary, formatAmount, hasNutrition, nutritionDayName, planDays, slotEntries } from "@/lib/domain/nutrition";
import { Thumb } from "@/components/common/basics";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/shell/brand";
import { usePlanExport, type PlanKind } from "./share";

/** Read-only view of a plan, as the client will receive it, with download/share actions. */
function PreviewFrame({
  kind,
  id,
  name,
  info,
  notes,
  settings,
  children,
}: {
  kind: PlanKind;
  id: string;
  name: string;
  info: { label: string; value: string }[];
  notes: string | null;
  settings: Settings;
  children: React.ReactNode;
}) {
  const base = kind === "workout" ? "/allenamenti" : "/alimentazione";
  const exporter = usePlanExport(kind, id, name);
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <div className="sticky top-0 z-20 -mx-4 -mt-5 mb-4 flex h-[64px] items-center gap-2 border-b bg-background/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:-mx-6 sm:px-6 md:top-[68px] md:-mt-8">
        <Button asChild variant="ghost" size="icon" className="-ml-2">
          <Link href={`${base}/${id}`} aria-label="Torna alla modifica">
            <ArrowLeft />
          </Link>
        </Button>
        <p className="min-w-0 flex-1 truncate text-[16px] font-semibold">Anteprima</p>
        <Button variant="outline" size="icon" className="sm:w-auto sm:px-3.5 md:w-auto" onClick={() => exporter.download("pdf")} loading={exporter.busy === "pdf"} aria-label="Scarica PDF">
          {exporter.busy !== "pdf" && <FileDown />} <span className="max-sm:sr-only">PDF</span>
        </Button>
        <Button variant="outline" size="icon" className="sm:w-auto sm:px-3.5 md:w-auto" onClick={() => exporter.download("jpg")} loading={exporter.busy === "jpg"} aria-label="Scarica immagine">
          {exporter.busy !== "jpg" && <ImageDown />} <span className="max-sm:sr-only">Immagine</span>
        </Button>
        <Button onClick={exporter.share} className="max-sm:px-3" aria-label="Condividi su WhatsApp">
          <MessageCircle /> <span className="max-sm:sr-only">WhatsApp</span>
        </Button>
      </div>

      <article className="overflow-hidden rounded-[26px] border bg-card shadow-card">
        <header className="bg-forest px-5 py-6 text-white sm:px-8 sm:py-8">
          <div className="flex items-center gap-2.5">
            <BrandMark size={34} className="bg-white/15 shadow-none" />
            <div className="leading-tight">
              <p className="text-[14px] font-bold tracking-[0.12em]">TONIA</p>
              <p className="text-[11.5px] text-white/65">Allenamento &amp; Alimentazione</p>
            </div>
          </div>
          <p className="mt-6 text-[12.5px] font-semibold tracking-[0.12em] text-[#8FD19E] uppercase">{kind === "workout" ? "Scheda di allenamento" : "Piano alimentare"}</p>
          <h1 className="mt-1 text-[26px] leading-tight font-bold sm:text-[30px]">{name}</h1>
          {info.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14.5px]">
              {info.map((i) => (
                <div key={i.label} className="flex gap-1.5">
                  <dt className="text-white/65">{i.label}:</dt>
                  <dd className="font-semibold">{i.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-4 text-[13px] text-white/65">{[settings.fullName, settings.title].filter(Boolean).join(" · ")}</p>
        </header>
        <div className="flex flex-col gap-6 px-4 py-6 sm:px-8">
          {notes && <p className="rounded-2xl bg-tile px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line">{notes}</p>}
          {children}
        </div>
      </article>
      <div className="mt-4 flex justify-center">
        <Button asChild variant="ghost">
          <Link href={`${base}/${id}`}>
            <Pencil /> Modifica
          </Link>
        </Button>
      </div>
      {exporter.dialog}
    </div>
  );
}

export function WorkoutPreview({ plan, exercises, settings }: { plan: WorkoutPlan; exercises: Exercise[]; settings: Settings }) {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const days = sortDays(plan.days);
  const info = [plan.clientName && { label: "Cliente", value: plan.clientName }, plan.goal && { label: "Obiettivo", value: plan.goal }, plan.duration && { label: "Durata", value: plan.duration }].filter(Boolean) as {
    label: string;
    value: string;
  }[];
  return (
    <PreviewFrame kind="workout" id={plan.id} name={plan.name || "Scheda senza nome"} info={info} notes={plan.notes} settings={settings}>
      {days.length === 0 && <p className="text-muted-foreground">Questa scheda non contiene ancora giorni di allenamento.</p>}
      {days.map((day, index) => {
        const ss = supersetInfo(day.exercises);
        const subtitle = daySubtitle(plan.dayMode, day);
        return (
          <section key={day.id}>
            <h2 className="border-b-2 border-forest pb-2 text-[20px] font-bold text-forest">
              {dayName(plan.dayMode, day, index)}
              {subtitle && <span className="font-semibold text-muted-foreground"> · {subtitle}</span>}
            </h2>
            {day.notes && <p className="mt-3 rounded-xl bg-tile px-3 py-2 text-[14px] whitespace-pre-line">{day.notes}</p>}
            <ol className="mt-2 divide-y">
              {day.exercises.map((ex, i) => {
                const def = byId.get(ex.exerciseId);
                const s = ss.get(ex.id);
                return (
                  <li key={ex.id} className={`flex gap-3 py-3 ${s ? "border-l-[3px] border-l-primary pl-2" : ""}`}>
                    <Thumb src={def?.imageUrls[0]} className="size-16 rounded-xl" sizes="64px" fallback={<Dumbbell className="size-5" />} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[15.5px] leading-snug font-semibold">
                        <span className="mr-1.5 text-muted-foreground tabular">{s ? `${s.label}${s.index}` : `${i + 1}.`}</span>
                        {def?.name ?? "Esercizio"}
                      </p>
                      {def && <p className="text-[12.5px] text-muted-foreground">{def.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" · ")}</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[13.5px]">
                        <span className="rounded-full bg-pale px-2.5 py-0.5 font-bold text-forest">
                          {ex.sets} × {ex.reps}
                        </span>
                        {ex.weight && <span className="rounded-full bg-tile px-2.5 py-0.5">{ex.weight}</span>}
                        <span className="flex items-center gap-1 rounded-full bg-tile px-2.5 py-0.5">
                          <Timer className="size-3.5" /> {formatRest(ex.restSeconds)}
                        </span>
                      </div>
                      {ex.notes && <p className="mt-1.5 text-[13.5px] text-muted-foreground">{ex.notes}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </PreviewFrame>
  );
}

export function NutritionPreview({ plan, settings }: { plan: NutritionPlan; settings: Settings }) {
  const days = planDays(plan.dayMode).filter((d) => plan.meals.some((m) => m.day === d));
  const t = plan.targets;
  const target = [t.kcal !== null && `${t.kcal} kcal`, t.protein !== null && `P ${t.protein} g`, t.carbs !== null && `C ${t.carbs} g`, t.fat !== null && `G ${t.fat} g`].filter(Boolean).join(" · ");
  const info = [plan.clientName && { label: "Cliente", value: plan.clientName }, plan.goal && { label: "Obiettivo", value: plan.goal }, target && { label: "Obiettivo giornaliero", value: target }].filter(Boolean) as {
    label: string;
    value: string;
  }[];
  return (
    <PreviewFrame kind="nutrition" id={plan.id} name={plan.name || "Piano senza nome"} info={info} notes={plan.notes} settings={settings}>
      {days.length === 0 && <p className="text-muted-foreground">Questo piano non contiene ancora alimenti.</p>}
      {days.map((day) => {
        const sum = daySummary(plan.meals, day);
        return (
          <section key={day}>
            <div className="flex items-baseline justify-between gap-3 border-b-2 border-forest pb-2">
              <h2 className="text-[20px] font-bold text-forest">{nutritionDayName(plan.dayMode, day)}</h2>
              {hasNutrition(sum) && <span className="text-[13px] text-muted-foreground tabular">{Math.round(sum.kcal)} kcal</span>}
            </div>
            <div className="mt-3 flex flex-col gap-3">
              {plan.slots.map((slot) => {
                const entries = slotEntries(plan.meals, day, slot.id);
                if (!entries.length) return null;
                return (
                  <div key={slot.id} className="overflow-hidden rounded-2xl border">
                    <h3 className="bg-pale px-4 py-2 text-[15px] font-bold text-forest">{slot.label}</h3>
                    <ul className="divide-y">
                      {entries.map((m) => (
                        <li key={m.id} className="flex gap-3 px-4 py-2.5">
                          <Thumb src={m.imageUrl} contain className="size-9 rounded-lg" sizes="36px" fallback={<UtensilsCrossed className="size-4" />} />
                          <div className="min-w-0 flex-1">
                            <div className="flex justify-between gap-3">
                              <span className="text-[15px] font-semibold">{m.name}</span>
                              <span className="shrink-0 text-[15px] font-semibold tabular">{formatAmount(m.amount, m.unit)}</span>
                            </div>
                            {m.alternatives && <p className="text-[13.5px] text-primary">Oppure: {m.alternatives}</p>}
                            {m.notes && <p className="text-[13.5px] text-muted-foreground">{m.notes}</p>}
                            {m.preparation && <p className="mt-0.5 text-[13.5px] whitespace-pre-line">Preparazione: {m.preparation}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </PreviewFrame>
  );
}
