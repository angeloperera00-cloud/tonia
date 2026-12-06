"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, CopyPlus, Eraser, LayoutTemplate, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import type { Food, MealEntry, NutritionDayMode, NutritionPlan } from "@/lib/domain/types";
import { MAX_MEAL_SLOTS, MEAL_SLOT_SUGGESTIONS, WEEKDAY_LABELS } from "@/lib/domain/constants";
import { daySummary, formatAmount, hasNutrition, nutritionDayName, nutritionDayShort, planDays, slotEntries } from "@/lib/domain/nutrition";
import { saveNutritionAction } from "@/lib/actions/nutrition";
import { toggleFavoriteAction } from "@/lib/actions/library";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/misc";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/overlays";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/menus";
import { Thumb } from "@/components/common/basics";
import { useConfirm } from "@/components/common/confirm";
import { useAutosave } from "@/components/editor/autosave";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { FoodEntrySheet, type EntryTarget } from "./food-entry-sheet";
import * as ops from "./plan-ops";

const GOALS = ["Dimagrimento", "Mantenimento", "Aumento massa", "Ricomposizione corporea", "Alimentazione equilibrata", "Performance sportiva"];

interface Props {
  initialPlan: NutritionPlan;
  isNew: boolean;
  foods: Food[];
  favorites: string[];
  recents: string[];
  templates: { id: string; name: string }[];
}

export function NutritionEditor({ initialPlan, isNew: initiallyNew, foods: initialFoods, favorites: initialFavorites, recents, templates }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const [plan, setPlan] = React.useState(initialPlan);
  const [isNew, setIsNew] = React.useState(initiallyNew);
  const [deleted, setDeleted] = React.useState(false);
  const [foods, setFoods] = React.useState(initialFoods);
  const [favorites, setFavorites] = React.useState(() => new Set(initialFavorites));
  const days = planDays(plan.dayMode);
  const today = (new Date().getDay() + 6) % 7;
  const [activeDay, setActiveDay] = React.useState(() => (plan.dayMode === "single" ? 0 : plan.meals.some((m) => m.day === today) || !plan.meals.length ? today : (plan.meals[0]?.day ?? 0)));
  const day = plan.dayMode === "single" ? 0 : activeDay;
  const [target, setTarget] = React.useState<EntryTarget | null>(null);
  const [showNotes, setShowNotes] = React.useState(Boolean(plan.notes));
  const [showTargets, setShowTargets] = React.useState(Object.values(plan.targets).some((v) => v !== null));
  const [mealDialog, setMealDialog] = React.useState<{ mode: "add" } | { mode: "rename"; id: string; label: string } | null>(null);
  const meaningful = Boolean(plan.name.trim() || plan.clientName?.trim() || plan.meals.length);

  const update = (fn: (p: NutritionPlan) => NutritionPlan) => setPlan((p) => fn(p));
  const meta = (patch: Partial<NutritionPlan>) => update((p) => ({ ...p, ...patch }));

  /* --------------------------------- saving --------------------------------- */
  const latestPlan = React.useRef(plan);
  React.useEffect(() => {
    latestPlan.current = plan;
  });
  const getBody = React.useCallback(() => ops.toNutritionInput(latestPlan.current), []);
  const { status, flush } = useAutosave({
    snapshot: ops.nutritionSnapshot(plan),
    enabled: !deleted && (!isNew || meaningful),
    save: async () => {
      const res = await saveNutritionAction(ops.toNutritionInput(latestPlan.current));
      if (!res.ok) {
        toast.error(res.error);
        return false;
      }
      if (isNew) {
        setIsNew(false);
        window.history.replaceState(null, "", `/alimentazione/${latestPlan.current.id}`);
      }
      return true;
    },
  });

  /* ---------------------------------- actions --------------------------------- */
  const toggleFavorite = async (id: string) => {
    const on = !favorites.has(id);
    setFavorites((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
    const res = await toggleFavoriteAction("food", id);
    if (!res.ok) toast.error(res.error);
  };

  const changeDayMode = async (mode: NutritionDayMode) => {
    if (mode === "single") {
      const others = plan.meals.filter((m) => m.day !== day);
      if (others.length) {
        const ok = await confirm({
          title: "Passare alla giornata tipo?",
          description: `${WEEKDAY_LABELS[day]} diventa la giornata tipo: gli alimenti degli altri giorni verranno tolti.`,
          confirmLabel: "Usa giornata tipo",
        });
        if (!ok) return;
      }
      update((p) => ops.setDayMode(p, "single", day));
      setActiveDay(0);
    } else {
      update((p) => ops.setDayMode(p, "weekdays"));
      setActiveDay(0);
      if (plan.meals.length) toast("La giornata tipo è ora il Lunedì", { description: "Usa ⋯ → «Copia su tutti gli altri giorni» per ripeterla." });
    }
  };

  const copyDayTo = (to: number[]) => {
    update((p) => ops.copyDay(p, day, to));
    toast.success(to.length > 1 ? "Copiato su tutti gli altri giorni" : `Copiato su ${WEEKDAY_LABELS[to[0]]}`);
  };

  const clearCurrentDay = async () => {
    if (!(await confirm({ title: `Svuotare ${nutritionDayName(plan.dayMode, day)}?`, description: "Verranno tolti tutti gli alimenti di questa giornata.", confirmLabel: "Svuota", destructive: true }))) return;
    update((p) => ops.clearDay(p, day));
  };

  const removeMeal = async (id: string, label: string) => {
    const count = plan.meals.filter((m) => m.slot === id).length;
    if (count && !(await confirm({ title: `Rimuovere «${label}»?`, description: "Il pasto verrà tolto da tutti i giorni, insieme ai suoi alimenti.", confirmLabel: "Rimuovi pasto", destructive: true }))) return;
    update((p) => ops.removeSlot(p, id));
  };

  const removeEntryWithUndo = (entry: MealEntry) => {
    update((p) => ops.removeEntry(p, entry.id));
    toast(`${entry.name} rimosso`, { action: { label: "Annulla", onClick: () => update((p) => ({ ...p, meals: [...p.meals, entry] })) } });
  };

  // keep the selected day chip visible (horizontal scroll only, never the page)
  const dayRow = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const row = dayRow.current;
    const chip = row?.querySelector<HTMLElement>("[data-active]");
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
  }, [day, plan.dayMode]);

  const summary = daySummary(plan.meals, day);
  const showTotals = hasNutrition(summary);

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <EditorToolbar
        kind="nutrition"
        id={plan.id}
        name={plan.name}
        isTemplate={plan.isTemplate}
        status={status}
        isNew={isNew}
        flush={flush}
        getBody={getBody}
        onDeleted={() => setDeleted(true)}
        blocked={isNew && !meaningful ? "Scrivi un nome o aggiungi un alimento: poi il piano si salva da solo." : null}
      />

      {isNew && templates.length > 0 && !meaningful && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/20 bg-pale/70 px-4 py-3">
          <LayoutTemplate className="size-5 text-forest" />
          <p className="flex-1 text-[14.5px] text-forest">Vuoi partire da un tuo modello?</p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                Scegli modello
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {templates.map((tpl) => (
                <DropdownMenuItem key={tpl.id} onSelect={() => router.replace(`/alimentazione/nuovo?modello=${tpl.id}`)}>
                  <LayoutTemplate /> {tpl.name || "Senza nome"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {plan.isTemplate && <p className="mb-4 rounded-2xl bg-muted px-4 py-3 text-[14px] text-muted-foreground">Stai modificando un modello. Per usarlo con un cliente: menu ⋯ → «Usa questo modello».</p>}

      {/* -------------------------------- details -------------------------------- */}
      <section className="rounded-[24px] border bg-card p-4 shadow-card md:p-6">
        <Field label="Nome del piano" htmlFor="plan-name">
          <Input
            id="plan-name"
            value={plan.name}
            onChange={(e) => meta({ name: e.target.value })}
            placeholder="es. Piano equilibrato 1800 kcal"
            maxLength={120}
            className="h-12 text-[17px] font-semibold md:h-12 md:text-[17px]"
            autoComplete="off"
          />
        </Field>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Cliente" htmlFor="plan-client" optional>
            <Input id="plan-client" value={plan.clientName ?? ""} onChange={(e) => meta({ clientName: e.target.value })} placeholder="Nome del cliente" maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Obiettivo" htmlFor="plan-goal" optional>
            <Input id="plan-goal" list="nutrition-goals" value={plan.goal ?? ""} onChange={(e) => meta({ goal: e.target.value })} placeholder="es. Dimagrimento" maxLength={200} autoComplete="off" />
            <datalist id="nutrition-goals">
              {GOALS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
        </div>
        {showNotes ? (
          <Field label="Note" htmlFor="plan-notes" optional className="mt-4">
            <Textarea id="plan-notes" value={plan.notes ?? ""} onChange={(e) => meta({ notes: e.target.value })} rows={3} maxLength={3000} placeholder="Indicazioni generali: acqua, condimenti, pasto libero…" />
          </Field>
        ) : null}
        {showTargets ? (
          <div className="mt-4 flex flex-col gap-1.5">
            <span className="text-[13.5px] font-medium text-muted-foreground">Obiettivo giornaliero (facoltativo)</span>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  ["kcal", "kcal"],
                  ["protein", "Prot. g"],
                  ["carbs", "Carb. g"],
                  ["fat", "Grassi g"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label} htmlFor={`t-${key}`}>
                  <Input
                    id={`t-${key}`}
                    value={plan.targets[key] ?? ""}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^\d]/g, "");
                      meta({ targets: { ...plan.targets, [key]: v ? Math.min(10000, Number(v)) : null } });
                    }}
                    inputMode="numeric"
                    className="px-2 text-center"
                    autoComplete="off"
                  />
                </Field>
              ))}
            </div>
          </div>
        ) : null}
        {(!showNotes || !showTargets) && (
          <div className="mt-3 flex flex-wrap gap-x-5">
            {!showNotes && (
              <button type="button" onClick={() => setShowNotes(true)} className="flex h-10 items-center gap-1.5 text-[14.5px] font-medium text-primary">
                <Plus className="size-4" /> Aggiungi note generali
              </button>
            )}
            {!showTargets && (
              <button type="button" onClick={() => setShowTargets(true)} className="flex h-10 items-center gap-1.5 text-[14.5px] font-medium text-primary">
                <Plus className="size-4" /> Obiettivo calorie (facoltativo)
              </button>
            )}
          </div>
        )}
      </section>

      {/* --------------------------------- days ---------------------------------- */}
      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[19px] font-bold tracking-tight">Pasti</h2>
          <Segmented<NutritionDayMode>
            size="sm"
            value={plan.dayMode}
            onValueChange={changeDayMode}
            options={[
              { value: "weekdays", label: "Settimana" },
              { value: "single", label: "Giornata tipo" },
            ]}
            aria-label="Organizzazione"
          />
        </div>

        {plan.dayMode === "weekdays" && (
          <div ref={dayRow} className="scrollbar-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" role="tablist" aria-label="Giorni">
            {days.map((d) => {
              const count = plan.meals.filter((m) => m.day === d).length;
              const active = d === day;
              return (
                <button
                  key={d}
                  data-active={active || undefined}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={WEEKDAY_LABELS[d]}
                  onClick={() => setActiveDay(d)}
                  className={cn(
                    "flex min-w-[58px] shrink-0 flex-col items-center rounded-2xl border px-2.5 py-1.5 transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50",
                  )}
                >
                  <span className="text-[14.5px] font-semibold">{nutritionDayShort(plan.dayMode, d)}</span>
                  <span className={cn("text-[11.5px] tabular", active ? "text-primary-foreground/80" : "text-muted-foreground")}>{count ? `${count} alim.` : "—"}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mb-3 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-[20px] font-bold">{nutritionDayName(plan.dayMode, day)}</h3>
            {showTotals && (
              <p className="text-[13.5px] text-muted-foreground tabular">
                {`${Math.round(summary.kcal)} kcal`}
                {plan.targets.kcal ? ` su ${plan.targets.kcal}` : ""}
                {` · P ${Math.round(summary.protein)} g · C ${Math.round(summary.carbs)} g · G ${Math.round(summary.fat)} g`}
                {summary.unknown > 0 && ` · ${summary.unknown} senza valori`}
              </p>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Opzioni per ${nutritionDayName(plan.dayMode, day)}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {plan.dayMode === "weekdays" && (
                <>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <Copy /> Copia giornata su…
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-52">
                      {days
                        .filter((d) => d !== day)
                        .map((d) => (
                          <DropdownMenuItem key={d} onSelect={() => copyDayTo([d])}>
                            {WEEKDAY_LABELS[d]}
                          </DropdownMenuItem>
                        ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuItem onSelect={() => copyDayTo(days.filter((d) => d !== day))}>
                    <CopyPlus /> Copia su tutti gli altri giorni
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onSelect={() => setMealDialog({ mode: "add" })} disabled={plan.slots.length >= MAX_MEAL_SLOTS}>
                <Plus /> Aggiungi pasto
              </DropdownMenuItem>
              <DropdownMenuItem destructive onSelect={clearCurrentDay}>
                <Eraser /> Svuota giornata
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-col gap-3">
          {plan.slots.map((slot, si) => {
            const entries = slotEntries(plan.meals, day, slot.id);
            const kcal = entries.reduce((s, m) => s + (m.kcal ?? 0), 0);
            return (
              <section key={slot.id} className="rounded-[22px] border bg-card shadow-card">
                <header className="flex items-center gap-2 py-2 pr-2 pl-4">
                  <h4 className="min-w-0 flex-1 truncate text-[16px] font-bold">{slot.label}</h4>
                  {kcal > 0 && <span className="text-[13px] text-muted-foreground tabular">{Math.round(kcal)} kcal</span>}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Opzioni per ${slot.label}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                      <DropdownMenuItem onSelect={() => setMealDialog({ mode: "rename", id: slot.id, label: slot.label })}>
                        <Pencil /> Rinomina
                      </DropdownMenuItem>
                      {plan.dayMode === "weekdays" && entries.length > 0 && (
                        <DropdownMenuSub>
                          <DropdownMenuSubTrigger>
                            <Copy /> Copia questo pasto su…
                          </DropdownMenuSubTrigger>
                          <DropdownMenuSubContent className="w-52">
                            {days
                              .filter((d) => d !== day)
                              .map((d) => (
                                <DropdownMenuItem
                                  key={d}
                                  onSelect={() => {
                                    update((p) => ops.copySlot(p, slot.id, day, [d]));
                                    toast.success(`${slot.label} copiato su ${WEEKDAY_LABELS[d]}`);
                                  }}
                                >
                                  {WEEKDAY_LABELS[d]}
                                </DropdownMenuItem>
                              ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onSelect={() => {
                                update((p) => ops.copySlot(p, slot.id, day, days.filter((d) => d !== day)));
                                toast.success(`${slot.label} copiato su tutti gli altri giorni`);
                              }}
                            >
                              <CopyPlus /> Tutti gli altri giorni
                            </DropdownMenuItem>
                          </DropdownMenuSubContent>
                        </DropdownMenuSub>
                      )}
                      <DropdownMenuItem onSelect={() => update((p) => ops.moveSlot(p, slot.id, -1))} disabled={si === 0}>
                        <ArrowUp /> Sposta su
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => update((p) => ops.moveSlot(p, slot.id, 1))} disabled={si === plan.slots.length - 1}>
                        <ArrowDown /> Sposta giù
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem destructive onSelect={() => removeMeal(slot.id, slot.label)} disabled={plan.slots.length <= 1}>
                        <Trash2 /> Rimuovi pasto
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </header>
                {entries.length > 0 && (
                  <ul className="divide-y border-t">
                    {entries.map((m, i) => (
                      <li key={m.id} className="flex items-center">
                        <button
                          type="button"
                          onClick={() => setTarget({ entry: m, day, slot: slot.id, slotLabel: slot.label })}
                          className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                          aria-label={`Modifica ${m.name}`}
                        >
                          <Thumb src={m.imageUrl} contain className="size-10 rounded-lg" sizes="40px" fallback={<UtensilsCrossed className="size-4" />} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] leading-snug font-semibold">{m.name}</span>
                            {m.alternatives && <span className="block truncate text-[13px] text-primary">Oppure: {m.alternatives}</span>}
                            {(m.notes || m.preparation) && (
                              <span className="flex items-center gap-1 truncate text-[13px] text-muted-foreground">
                                <NotebookPen className="size-3 shrink-0" /> {m.notes ?? "Preparazione"}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 text-right text-[14px] font-semibold tabular">
                            {formatAmount(m.amount, m.unit)}
                            {m.kcal !== null && <span className="block text-[12px] font-normal text-muted-foreground">{Math.round(m.kcal)} kcal</span>}
                          </span>
                        </button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="mx-1 shrink-0 text-muted-foreground" aria-label={`Opzioni per ${m.name}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onSelect={() => setTarget({ entry: m, day, slot: slot.id, slotLabel: slot.label })}>
                              <Pencil /> Modifica
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => update((p) => ops.duplicateEntry(p, m.id))}>
                              <Copy /> Duplica
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => update((p) => ops.moveEntry(p, m.id, -1))} disabled={i === 0}>
                              <ArrowUp /> Sposta su
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => update((p) => ops.moveEntry(p, m.id, 1))} disabled={i === entries.length - 1}>
                              <ArrowDown /> Sposta giù
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem destructive onSelect={() => removeEntryWithUndo(m)}>
                              <Trash2 /> Elimina
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </li>
                    ))}
                  </ul>
                )}
                <div className={cn("px-2 pb-2", entries.length && "border-t pt-2")}>
                  <button
                    type="button"
                    onClick={() => setTarget({ entry: null, day, slot: slot.id, slotLabel: slot.label })}
                    className="flex h-11 w-full items-center gap-2 rounded-xl px-2.5 text-[15px] font-semibold text-primary transition-colors hover:bg-pale"
                  >
                    <Plus className="size-[18px]" /> Aggiungi alimento
                  </button>
                </div>
              </section>
            );
          })}
        </div>

        {plan.slots.length < MAX_MEAL_SLOTS && (
          <button
            type="button"
            onClick={() => setMealDialog({ mode: "add" })}
            className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-pale/40 text-[16px] font-semibold text-forest transition-colors hover:border-primary hover:bg-pale"
          >
            <Plus className="size-5" /> Aggiungi pasto
          </button>
        )}
      </section>

      <FoodEntrySheet
        target={target}
        onClose={() => setTarget(null)}
        foods={foods}
        favorites={favorites}
        recents={recents}
        onSave={(entry) => update((p) => ops.upsertEntry(p, entry))}
        onDelete={(id) => {
          const entry = plan.meals.find((m) => m.id === id);
          if (entry) removeEntryWithUndo(entry);
        }}
        onToggleFavorite={toggleFavorite}
        onFoodCreated={(food) => setFoods((list) => [...list, food].sort((a, b) => a.name.localeCompare(b.name, "it")))}
      />

      {mealDialog && (
        <MealNameDialog
          title={mealDialog.mode === "add" ? "Aggiungi pasto" : "Rinomina pasto"}
          initial={mealDialog.mode === "rename" ? mealDialog.label : ""}
          suggestions={mealDialog.mode === "add" ? MEAL_SLOT_SUGGESTIONS.filter((s) => !plan.slots.some((x) => x.label.toLowerCase() === s.toLowerCase())) : []}
          onClose={() => setMealDialog(null)}
          onSubmit={(label) => {
            if (mealDialog.mode === "add") {
              const res = ops.addSlot(plan, label);
              if (res) setPlan(res.plan);
            } else update((p) => ops.renameSlot(p, mealDialog.id, label));
            setMealDialog(null);
          }}
        />
      )}
    </div>
  );
}

function MealNameDialog({ title, initial, suggestions, onClose, onSubmit }: { title: string; initial: string; suggestions: string[]; onClose: () => void; onSubmit: (label: string) => void }) {
  const [value, setValue] = React.useState(initial);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) onSubmit(value.trim());
          }}
        >
          <div className="flex flex-col gap-1.5 pr-8">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>Scegli un nome o scrivine uno tuo.</DialogDescription>
          </div>
          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => onSubmit(s)} className="h-10 rounded-full border px-3.5 text-[14px] font-medium transition-colors hover:border-primary hover:bg-pale">
                  {s}
                </button>
              ))}
            </div>
          )}
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="es. Pre-allenamento" maxLength={40} aria-label="Nome del pasto" autoComplete="off" />
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Annulla
            </Button>
            <Button type="submit" className="flex-1" disabled={!value.trim()}>
              {initial ? "Salva" : "Aggiungi"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
