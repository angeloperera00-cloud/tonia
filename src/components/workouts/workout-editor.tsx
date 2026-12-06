"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { CalendarDays, Copy, LayoutTemplate, MoreHorizontal, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import type { Exercise, WorkoutPlan } from "@/lib/domain/types";
import { MAX_DAYS, WEEKDAY_LABELS, WEEKDAY_SHORT, type DayMode } from "@/lib/domain/constants";
import { dayName, dayShortName, sortDays, supersetInfo } from "@/lib/domain/workout";
import { saveWorkoutAction } from "@/lib/actions/workouts";
import { toggleFavoriteAction } from "@/lib/actions/library";
import { uuid } from "@/lib/id";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/misc";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/menus";
import { useConfirm } from "@/components/common/confirm";
import { useAutosave } from "@/components/editor/autosave";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { ExerciseCard } from "./exercise-card";
import { ExercisePicker } from "./exercise-picker";
import { toWorkoutInput, useWorkoutEditor, workoutSnapshot, type Defaults } from "./use-workout-editor";

const GOALS = ["Dimagrimento", "Tonificazione", "Massa muscolare", "Forza", "Resistenza", "Ricomposizione corporea", "Postura", "Mobilità e benessere"];
const DURATIONS = ["4 settimane", "6 settimane", "8 settimane", "10 settimane", "12 settimane"];

interface Props {
  initialPlan: WorkoutPlan;
  isNew: boolean;
  exercises: Exercise[];
  favorites: string[];
  recents: string[];
  defaults: Defaults;
  templates: { id: string; name: string }[];
}

export function WorkoutEditor({ initialPlan, isNew: initiallyNew, exercises: initialExercises, favorites: initialFavorites, recents, defaults, templates }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const { state, dispatch, day } = useWorkoutEditor(initialPlan);
  const { plan, activeDay } = state;
  const [isNew, setIsNew] = React.useState(initiallyNew);
  const [exercises, setExercises] = React.useState(initialExercises);
  const [favorites, setFavorites] = React.useState(() => new Set(initialFavorites));
  const [picker, setPicker] = React.useState<{ open: boolean; replace: string | null }>({ open: false, replace: null });
  const [highlight, setHighlight] = React.useState<string | null>(null);
  const [showNotes, setShowNotes] = React.useState(Boolean(plan.notes));
  const [showDayNotes, setShowDayNotes] = React.useState(false);
  const [deleted, setDeleted] = React.useState(false);

  const byId = React.useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const days = React.useMemo(() => sortDays(plan.days), [plan.days]);
  const items = React.useMemo(() => day?.exercises ?? [], [day]);
  const supersets = React.useMemo(() => supersetInfo(items), [items]);
  const usedIds = React.useMemo(() => new Set(items.map((e) => e.exerciseId)), [items]);
  const meaningful = Boolean(plan.name.trim() || plan.clientName?.trim() || plan.days.length);

  /* ---------------------------------- saving ---------------------------------- */
  const latestPlan = React.useRef(plan);
  React.useEffect(() => {
    latestPlan.current = plan;
  });
  const { status, flush } = useAutosave({
    snapshot: workoutSnapshot(plan),
    enabled: !deleted && (!isNew || meaningful),
    save: async () => {
      const res = await saveWorkoutAction(toWorkoutInput(latestPlan.current));
      if (!res.ok) {
        toast.error(res.error);
        return false;
      }
      if (isNew) {
        setIsNew(false);
        window.history.replaceState(null, "", `/allenamenti/${latestPlan.current.id}`);
      }
      return true;
    },
  });

  const getBody = React.useCallback(() => toWorkoutInput(latestPlan.current), []);

  React.useEffect(() => {
    if (!highlight) return;
    document.querySelector(`[data-exercise-id="${highlight}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const timer = window.setTimeout(() => setHighlight(null), 1400);
    return () => window.clearTimeout(timer);
  }, [highlight]);

  /* --------------------------------- exercises -------------------------------- */
  const pickExercise = (e: Exercise) => {
    if (picker.replace) {
      dispatch({ type: "update-exercise", id: picker.replace, patch: { exerciseId: e.id } });
      setHighlight(picker.replace);
      setPicker({ open: false, replace: null });
      toast.success(`Sostituito con ${e.name}`);
      return;
    }
    const newId = uuid();
    dispatch({ type: "add-exercise", exerciseId: e.id, defaults, newId });
    setHighlight(newId);
  };

  const removeExercise = (id: string) => {
    const index = items.findIndex((e) => e.id === id);
    const removed = items[index];
    if (!removed) return;
    dispatch({ type: "remove-exercise", id });
    toast(`${byId.get(removed.exerciseId)?.name ?? "Esercizio"} rimosso`, {
      action: { label: "Annulla", onClick: () => dispatch({ type: "restore-exercise", exercise: removed, index, weekday: activeDay }) },
    });
  };

  const toggleFavorite = async (id: string) => {
    const on = !favorites.has(id);
    setFavorites((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
    const res = await toggleFavoriteAction("exercise", id);
    if (!res.ok) toast.error(res.error);
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    dispatch({ type: "move-exercise", from: items.findIndex((e) => e.id === active.id), to: items.findIndex((e) => e.id === over.id) });
  };

  /* ----------------------------------- days ----------------------------------- */
  const freeWeekdays = [0, 1, 2, 3, 4, 5, 6].filter((w) => !plan.days.some((d) => d.weekday === w));
  const activeIndex = days.findIndex((d) => d.weekday === activeDay);
  const activeName = day ? dayName(plan.dayMode, day, activeIndex) : "";

  const removeDay = async () => {
    if (!day) return;
    if (day.exercises.length && !(await confirm({ title: `Eliminare ${activeName}?`, description: "Verranno tolti anche i suoi esercizi.", confirmLabel: "Elimina giorno", destructive: true }))) return;
    dispatch({ type: "remove-day", weekday: day.weekday });
  };

  const addDayButton =
    plan.days.length >= MAX_DAYS ? null : plan.dayMode === "custom" ? (
      <Button variant="outline" className="shrink-0 rounded-full" onClick={() => dispatch({ type: "add-day" })}>
        <Plus /> Giorno
      </Button>
    ) : (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="shrink-0 rounded-full">
            <Plus /> Giorno
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          {freeWeekdays.map((w) => (
            <DropdownMenuItem key={w} onSelect={() => dispatch({ type: "add-day", weekday: w })}>
              <CalendarDays /> {WEEKDAY_LABELS[w]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <EditorToolbar
        kind="workout"
        id={plan.id}
        name={plan.name}
        isTemplate={plan.isTemplate}
        status={status}
        isNew={isNew}
        flush={flush}
        getBody={getBody}
        onDeleted={() => setDeleted(true)}
        blocked={isNew && !meaningful ? "Scrivi un nome o aggiungi un giorno: poi la scheda si salva da sola." : null}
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
                <DropdownMenuItem key={tpl.id} onSelect={() => router.replace(`/allenamenti/nuova?modello=${tpl.id}`)}>
                  <LayoutTemplate /> {tpl.name || "Senza nome"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {plan.isTemplate && <p className="mb-4 rounded-2xl bg-muted px-4 py-3 text-[14px] text-muted-foreground">Stai modificando un modello. Per usarlo con un cliente: menu ⋯ → «Usa questo modello».</p>}

      {/* ------------------------------- details ------------------------------- */}
      <section className="rounded-[24px] border bg-card p-4 shadow-card md:p-6">
        <Field label="Nome della scheda" htmlFor="plan-name">
          <Input
            id="plan-name"
            value={plan.name}
            onChange={(e) => dispatch({ type: "meta", patch: { name: e.target.value } })}
            placeholder="es. Tonificazione total body"
            maxLength={120}
            className="h-12 text-[17px] font-semibold md:h-12 md:text-[17px]"
            autoComplete="off"
            enterKeyHint="next"
          />
        </Field>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Cliente" htmlFor="plan-client" optional>
            <Input id="plan-client" value={plan.clientName ?? ""} onChange={(e) => dispatch({ type: "meta", patch: { clientName: e.target.value } })} placeholder="Nome del cliente" maxLength={120} autoComplete="off" />
          </Field>
          <Field label="Obiettivo" htmlFor="plan-goal" optional>
            <Input id="plan-goal" list="goal-options" value={plan.goal ?? ""} onChange={(e) => dispatch({ type: "meta", patch: { goal: e.target.value } })} placeholder="es. Tonificazione" maxLength={200} autoComplete="off" />
            <datalist id="goal-options">
              {GOALS.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Durata" htmlFor="plan-duration" optional>
            <Input id="plan-duration" list="duration-options" value={plan.duration ?? ""} onChange={(e) => dispatch({ type: "meta", patch: { duration: e.target.value } })} placeholder="es. 8 settimane" maxLength={60} autoComplete="off" />
            <datalist id="duration-options">
              {DURATIONS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
        </div>
        {showNotes ? (
          <Field label="Note" htmlFor="plan-notes" optional className="mt-4">
            <Textarea id="plan-notes" value={plan.notes ?? ""} onChange={(e) => dispatch({ type: "meta", patch: { notes: e.target.value } })} rows={3} maxLength={3000} placeholder="Indicazioni generali: riscaldamento, frequenza, consigli…" />
          </Field>
        ) : (
          <button type="button" onClick={() => setShowNotes(true)} className="mt-3 flex h-10 items-center gap-1.5 text-[14.5px] font-medium text-primary">
            <Plus className="size-4" /> Aggiungi note generali
          </button>
        )}
      </section>

      {/* -------------------------------- days -------------------------------- */}
      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[19px] font-bold tracking-tight">Giorni di allenamento</h2>
          <Segmented<DayMode>
            size="sm"
            value={plan.dayMode}
            onValueChange={(mode) => dispatch({ type: "day-mode", mode })}
            options={[
              { value: "weekdays", label: "Lun – Dom" },
              { value: "custom", label: "Giorno 1, 2, 3…" },
            ]}
            aria-label="Come chiamare i giorni"
          />
        </div>

        {days.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-border-strong bg-card/60 px-4 py-6 text-center">
            <p className="text-[16px] font-semibold">{plan.dayMode === "weekdays" ? "In quali giorni ci si allena?" : "Aggiungi il primo giorno"}</p>
            <p className="mt-1 text-[14px] text-muted-foreground">{plan.dayMode === "weekdays" ? "Tocca un giorno per iniziare. Puoi aggiungerne altri dopo." : "Lo potrai rinominare, es. «Allenamento A»."}</p>
            {plan.dayMode === "weekdays" ? (
              <div className="mx-auto mt-4 grid max-w-md grid-cols-4 gap-2 sm:grid-cols-7">
                {WEEKDAY_SHORT.map((w, i) => (
                  <button key={w} type="button" onClick={() => dispatch({ type: "add-day", weekday: i })} className="h-12 rounded-2xl border bg-card text-[15px] font-semibold transition-colors hover:border-primary hover:bg-pale">
                    {w}
                  </button>
                ))}
              </div>
            ) : (
              <Button className="mt-4" onClick={() => dispatch({ type: "add-day" })}>
                <Plus /> Giorno 1
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" role="tablist" aria-label="Giorni">
              {days.map((d, i) => {
                const active = d.weekday === activeDay;
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => dispatch({ type: "select-day", weekday: d.weekday })}
                    className={cn(
                      "flex h-11 max-w-[180px] shrink-0 items-center gap-2 rounded-full border px-4 text-[15px] font-semibold transition-colors",
                      active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50",
                    )}
                  >
                    <span className="truncate">{dayShortName(plan.dayMode, d, i)}</span>
                    <span className={cn("rounded-full px-1.5 text-[12px] tabular", active ? "bg-white/20" : "bg-muted text-muted-foreground")}>{d.exercises.length}</span>
                  </button>
                );
              })}
              {addDayButton}
            </div>

            {day && (
              <div className="mt-4">
                <div className="mb-3 flex items-center gap-2">
                  {plan.dayMode === "custom" ? (
                    <div className="relative min-w-0 flex-1">
                      <Pencil className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={day.title ?? ""}
                        onChange={(e) => dispatch({ type: "update-day", patch: { title: e.target.value } })}
                        placeholder={`Giorno ${activeIndex + 1}`}
                        maxLength={60}
                        className="h-11 border-transparent bg-transparent pr-9 pl-1 text-[20px] font-bold shadow-none hover:border-input focus-visible:bg-card md:text-[20px]"
                        aria-label="Nome del giorno"
                      />
                    </div>
                  ) : (
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-[20px] font-bold">{WEEKDAY_LABELS[day.weekday]}</h3>
                      <Input
                        value={day.title ?? ""}
                        onChange={(e) => dispatch({ type: "update-day", patch: { title: e.target.value } })}
                        placeholder="Titolo, es. Gambe e glutei"
                        maxLength={60}
                        className="h-10 max-w-[260px] flex-1 border-dashed md:h-9"
                        aria-label={`Titolo di ${WEEKDAY_LABELS[day.weekday]} (facoltativo)`}
                      />
                    </div>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label={`Opzioni per ${activeName}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <Copy /> Copia giorno su…
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="w-52">
                          {plan.dayMode === "custom"
                            ? plan.days.length < MAX_DAYS && (
                                <DropdownMenuItem onSelect={() => dispatch({ type: "copy-day", from: day.weekday, to: "new" })}>
                                  <Plus /> Nuovo giorno
                                </DropdownMenuItem>
                              )
                            : freeWeekdays.map((w) => (
                                <DropdownMenuItem key={w} onSelect={() => dispatch({ type: "copy-day", from: day.weekday, to: w })}>
                                  <Plus /> {WEEKDAY_LABELS[w]}
                                </DropdownMenuItem>
                              ))}
                          {days.some((d) => d.weekday !== day.weekday) && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuLabel>Sostituisci</DropdownMenuLabel>
                            </>
                          )}
                          {days
                            .filter((d) => d.weekday !== day.weekday)
                            .map((d) => (
                              <DropdownMenuItem key={d.id} onSelect={() => dispatch({ type: "copy-day", from: day.weekday, to: d.weekday })}>
                                <Copy /> {dayName(plan.dayMode, d, days.indexOf(d))}
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuItem onSelect={() => setShowDayNotes(true)}>
                        <NotebookPen /> Note del giorno
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem destructive onSelect={removeDay}>
                        <Trash2 /> Elimina giorno
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {(showDayNotes || day.notes) && (
                  <Textarea
                    value={day.notes ?? ""}
                    onChange={(e) => dispatch({ type: "update-day", patch: { notes: e.target.value } })}
                    rows={2}
                    maxLength={1000}
                    placeholder={`Note per ${activeName}: riscaldamento, defaticamento…`}
                    className="mb-3"
                    aria-label={`Note di ${activeName}`}
                  />
                )}

                <DndContext id="workout-exercises" sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={onDragEnd}>
                  <SortableContext items={items.map((e) => e.id)} strategy={verticalListSortingStrategy}>
                    <div className="flex flex-col gap-3">
                      {items.map((item, i) => (
                        <ExerciseCard
                          key={item.id}
                          item={item}
                          exercise={byId.get(item.exerciseId)}
                          index={i}
                          total={items.length}
                          superset={supersets.get(item.id)}
                          highlighted={highlight === item.id}
                          onChange={(patch) => dispatch({ type: "update-exercise", id: item.id, patch })}
                          onRemove={() => removeExercise(item.id)}
                          onDuplicate={() => dispatch({ type: "duplicate-exercise", id: item.id })}
                          onMove={(to) => dispatch({ type: "move-exercise", from: i, to })}
                          onLinkNext={() => dispatch({ type: "link-next", id: item.id })}
                          onUnlink={() => dispatch({ type: "unlink", id: item.id })}
                          onReplace={() => setPicker({ open: true, replace: item.id })}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>

                <button
                  type="button"
                  onClick={() => setPicker({ open: true, replace: null })}
                  className={cn(
                    "flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/35 bg-pale/40 text-[16px] font-semibold text-forest transition-colors hover:border-primary hover:bg-pale",
                    items.length ? "mt-3 h-14" : "h-24",
                  )}
                >
                  <Plus className="size-5" /> {items.length ? "Aggiungi esercizio" : `Aggiungi il primo esercizio a ${activeName}`}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <ExercisePicker
        open={picker.open}
        onOpenChange={(open) => setPicker((p) => ({ open, replace: open ? p.replace : null }))}
        exercises={exercises}
        favorites={favorites}
        recents={recents}
        usedIds={usedIds}
        replaceMode={picker.replace !== null}
        onPick={pickExercise}
        onToggleFavorite={toggleFavorite}
        onCreated={(e) => {
          setExercises((list) => [...list, e].sort((a, b) => a.name.localeCompare(b.name, "it")));
          pickExercise(e);
        }}
      />
    </div>
  );
}
