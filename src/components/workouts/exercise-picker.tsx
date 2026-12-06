"use client";

import * as React from "react";
import { toast } from "sonner";
import { ArrowLeft, Check, Clock3, Dumbbell, Plus, Search, Star, X } from "lucide-react";
import type { Exercise } from "@/lib/domain/types";
import { EXERCISE_CATEGORIES, EXERCISE_CATEGORY_LABELS, type ExerciseCategory } from "@/lib/domain/constants";
import { saveExerciseAction } from "@/lib/actions/library";
import { uuid } from "@/lib/id";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/overlays";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/common/basics";
import { cn, matches } from "@/lib/utils";

type Filter = "all" | "favorites" | "recent" | ExerciseCategory;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exercises: Exercise[];
  favorites: Set<string>;
  recents: string[];
  usedIds: Set<string>;
  /** replacing an exercise: one pick closes the picker */
  replaceMode: boolean;
  onPick: (exercise: Exercise) => void;
  onToggleFavorite: (id: string) => void;
  onCreated: (exercise: Exercise) => void;
}

export function ExercisePicker(props: Props) {
  const desktop = useMediaQuery("(min-width: 768px)", false);
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent side={desktop ? "right" : "bottom"} className={cn("gap-0 p-0", !desktop && "h-[92dvh]")} hideClose>
        {props.open && <PickerBody {...props} />}
      </SheetContent>
    </Sheet>
  );
}

function PickerBody({ exercises, favorites, recents, usedIds, replaceMode, onPick, onToggleFavorite, onCreated, onOpenChange }: Props) {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");
  const [creating, setCreating] = React.useState<string | null>(null);
  const [added, setAdded] = React.useState(0);
  const [flash, setFlash] = React.useState<string | null>(null);

  const recentSet = React.useMemo(() => new Set(recents), [recents]);
  const list = React.useMemo(() => {
    const base =
      filter === "all"
        ? exercises
        : filter === "favorites"
          ? exercises.filter((e) => favorites.has(e.id))
          : filter === "recent"
            ? recents.map((id) => exercises.find((e) => e.id === id)).filter((e): e is Exercise => Boolean(e))
            : exercises.filter((e) => e.categories.includes(filter));
    return query ? base.filter((e) => matches(`${e.name} ${e.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" ")}`, query)) : base;
  }, [exercises, favorites, recents, filter, query]);
  const exact = query.trim() && exercises.some((e) => e.name.toLowerCase() === query.trim().toLowerCase());

  const pick = (e: Exercise) => {
    onPick(e);
    if (replaceMode) return;
    setAdded((n) => n + 1);
    setFlash(e.id);
    window.setTimeout(() => setFlash((f) => (f === e.id ? null : f)), 1000);
  };

  if (creating !== null) {
    return (
      <NewExerciseForm
        initialName={creating}
        initialCategory={filter !== "all" && filter !== "favorites" && filter !== "recent" ? filter : null}
        onBack={() => setCreating(null)}
        onSaved={(e) => {
          onCreated(e);
          setCreating(null);
          setQuery("");
          if (!replaceMode) {
            setAdded((n) => n + 1);
            setFlash(e.id);
          }
        }}
      />
    );
  }

  const chips: { value: Filter; label: React.ReactNode }[] = [
    { value: "all", label: "Tutti" },
    ...(favorites.size ? [{ value: "favorites" as const, label: <><Star className="size-3.5 fill-current" /> Preferiti</> }] : []),
    ...(recents.length ? [{ value: "recent" as const, label: <><Clock3 className="size-3.5" /> Recenti</> }] : []),
    ...EXERCISE_CATEGORIES.filter((c) => exercises.some((e) => e.categories.includes(c))).map((c) => ({ value: c, label: EXERCISE_CATEGORY_LABELS[c] })),
  ];

  return (
    <>
      <div className="flex flex-col gap-3 border-b px-4 pt-4 pb-3 md:px-5 md:pt-5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-[18px]">{replaceMode ? "Sostituisci esercizio" : "Aggiungi esercizi"}</SheetTitle>
            <SheetDescription className="sr-only">Cerca nella libreria o crea un nuovo esercizio.</SheetDescription>
          </div>
          <Button size="sm" variant={added ? "default" : "outline"} onClick={() => onOpenChange(false)}>
            {added ? `Fatto (${added})` : "Chiudi"}
          </Button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca un esercizio" className="rounded-2xl pr-10 pl-10" type="search" enterKeyHint="search" aria-label="Cerca un esercizio" />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground hover:bg-muted" aria-label="Cancella ricerca">
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 md:-mx-5 md:px-5" role="tablist" aria-label="Categorie">
          {chips.map((c) => (
            <button
              key={c.value}
              type="button"
              role="tab"
              aria-selected={filter === c.value}
              onClick={() => setFilter(c.value)}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
                filter === c.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-foreground hover:border-primary/50",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-2 py-2 md:px-3">
        {!exact && (
          <button
            type="button"
            onClick={() => setCreating(query.trim())}
            className="mb-1 flex w-full items-center gap-3 rounded-2xl border border-dashed border-primary/40 bg-pale/50 px-3 py-3 text-left transition-colors hover:bg-pale"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Plus className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-forest">+ Aggiungi nuovo esercizio</span>
              <span className="block truncate text-[13px] text-muted-foreground">{query.trim() ? `«${query.trim()}» · lo salvi nella tua libreria` : "Non lo trovi? Crealo in un attimo"}</span>
            </span>
          </button>
        )}
        {list.length === 0 ? (
          <p className="px-4 py-8 text-center text-[14.5px] text-muted-foreground">
            {filter === "favorites" ? "Nessun preferito: tocca la stella accanto a un esercizio." : query ? "Nessun esercizio trovato." : "Nessun esercizio in questa categoria."}
          </p>
        ) : (
          <ul className="flex flex-col">
            {list.map((e) => {
              const fav = favorites.has(e.id);
              const used = usedIds.has(e.id);
              return (
                <li key={e.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => pick(e)}
                    className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-muted/70 active:bg-muted", flash === e.id && "bg-pale")}
                  >
                    <Thumb src={e.imageUrls[0]} alt="" className="size-12 rounded-xl" sizes="48px" fallback={<Dumbbell className="size-5" />} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{e.name}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">
                        {e.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" · ")}
                        {e.isCustom && " · tuo"}
                        {recentSet.has(e.id) && filter !== "recent" && " · recente"}
                      </span>
                    </span>
                    {flash === e.id ? (
                      <span className="flex items-center gap-1 text-[13px] font-semibold text-primary">
                        <Check className="size-4" /> Aggiunto
                      </span>
                    ) : used && !replaceMode ? (
                      <span className="text-[12.5px] text-muted-foreground">già nel giorno</span>
                    ) : (
                      <Plus className="size-5 text-primary" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(e.id)}
                    className={cn("grid size-11 shrink-0 place-items-center rounded-xl transition-colors hover:bg-muted", fav ? "text-amber-500" : "text-muted-foreground/50")}
                    aria-label={fav ? `Togli ${e.name} dai preferiti` : `Aggiungi ${e.name} ai preferiti`}
                    aria-pressed={fav}
                  >
                    <Star className={cn("size-5", fav && "fill-current")} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

function NewExerciseForm({ initialName, initialCategory, onBack, onSaved }: { initialName: string; initialCategory: ExerciseCategory | null; onBack: () => void; onSaved: (e: Exercise) => void }) {
  const [name, setName] = React.useState(initialName);
  const [category, setCategory] = React.useState<ExerciseCategory | null>(initialCategory);
  const [description, setDescription] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Scrivi il nome dell'esercizio.");
    if (!category) return setError("Scegli una categoria.");
    startTransition(async () => {
      const res = await saveExerciseAction({ id: uuid(), name, category, description, instructions });
      if (!res.ok) return setError(res.error);
      toast.success(`«${res.data.name}» salvato nei tuoi esercizi`);
      onSaved(res.data);
    });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-3 md:px-4">
        <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Torna alla libreria">
          <ArrowLeft />
        </Button>
        <SheetTitle className="text-[18px]">Nuovo esercizio</SheetTitle>
        <SheetDescription className="sr-only">Crea un esercizio e salvalo nella tua libreria.</SheetDescription>
      </div>
      <div className="scrollbar-thin flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-5">
        <Field label="Nome" htmlFor="ex-name">
          <Input id="ex-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="es. Affondi bulgari" maxLength={100} autoComplete="off" />
        </Field>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-medium text-muted-foreground">Categoria</span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Categoria">
            {EXERCISE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={category === c}
                onClick={() => setCategory(c)}
                className={cn(
                  "h-10 rounded-full border px-3.5 text-[14px] font-medium transition-colors",
                  category === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50",
                )}
              >
                {EXERCISE_CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Descrizione" htmlFor="ex-desc" optional>
          <Input id="ex-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="es. Con manubri, piede dietro sulla panca" maxLength={500} />
        </Field>
        <Field label="Istruzioni" htmlFor="ex-steps" optional hint="Un passaggio per riga.">
          <Textarea id="ex-steps" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={4} maxLength={2000} />
        </Field>
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-[14px] text-destructive">
            {error}
          </p>
        )}
      </div>
      <div className="flex gap-2 border-t px-4 py-3 md:px-5">
        <Button type="button" variant="outline" className="flex-1" onClick={onBack}>
          Annulla
        </Button>
        <Button type="submit" className="flex-1" loading={pending}>
          Salva e aggiungi
        </Button>
      </div>
    </form>
  );
}
