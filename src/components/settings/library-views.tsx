"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Dumbbell, MoreHorizontal, Pencil, Plus, Search, Star, Trash2, UtensilsCrossed } from "lucide-react";
import type { Exercise, Food } from "@/lib/domain/types";
import { EXERCISE_CATEGORIES, EXERCISE_CATEGORY_LABELS, FOOD_CATEGORIES, FOOD_CATEGORY_LABELS, type ExerciseCategory, type FoodCategory } from "@/lib/domain/constants";
import { deleteExerciseAction, deleteFoodAction, saveExerciseAction, saveFoodAction, toggleFavoriteAction } from "@/lib/actions/library";
import { uuid } from "@/lib/id";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/overlays";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Select } from "@/components/ui/menus";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/common/basics";
import { useConfirm } from "@/components/common/confirm";
import { cn, matches, parseDecimal } from "@/lib/utils";

/* ---------------------------------- shared ---------------------------------- */
function LibraryHeader({ title, onCreate, createLabel }: { title: string; onCreate: () => void; createLabel: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      <Button asChild variant="ghost" size="icon" className="-ml-2">
        <Link href="/impostazioni" aria-label="Torna alle impostazioni">
          <ArrowLeft />
        </Link>
      </Button>
      <h1 className="min-w-0 flex-1 text-[26px] font-bold tracking-tight md:text-[30px]">{title}</h1>
      <Button onClick={onCreate}>
        <Plus /> {createLabel}
      </Button>
    </div>
  );
}

function useFavorites(initial: string[], kind: "exercise" | "food") {
  const [favorites, setFavorites] = React.useState(() => new Set(initial));
  const toggle = async (id: string) => {
    const on = !favorites.has(id);
    setFavorites((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
    const res = await toggleFavoriteAction(kind, id);
    if (!res.ok) toast.error(res.error);
  };
  return { favorites, toggle };
}

function FavoriteButton({ on, name, onToggle }: { on: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn("grid size-11 shrink-0 place-items-center rounded-xl transition-colors hover:bg-muted", on ? "text-amber-500" : "text-muted-foreground/50")}
      aria-label={on ? `Togli ${name} dai preferiti` : `Aggiungi ${name} ai preferiti`}
      aria-pressed={on}
    >
      <Star className={cn("size-5", on && "fill-current")} />
    </button>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="rounded-2xl pl-10" type="search" aria-label={placeholder} />
    </div>
  );
}

/* --------------------------------- exercises -------------------------------- */
export function ExerciseLibrary({ exercises: initial, favorites: initialFavorites }: { exercises: Exercise[]; favorites: string[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [exercises, setExercises] = React.useState(initial);
  const { favorites, toggle } = useFavorites(initialFavorites, "exercise");
  const mine = exercises.filter((e) => e.isCustom);
  const [tab, setTab] = React.useState<"mine" | "all">(mine.length ? "mine" : "all");
  const [query, setQuery] = React.useState("");
  const [editing, setEditing] = React.useState<Exercise | "new" | null>(null);
  const list = (tab === "mine" ? mine : exercises).filter((e) => !query || matches(`${e.name} ${e.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" ")}`, query));

  const remove = async (e: Exercise) => {
    if (!(await confirm({ title: `Eliminare «${e.name}»?`, description: "Verrà tolto dalla tua libreria.", confirmLabel: "Elimina", destructive: true }))) return;
    const res = await deleteExerciseAction(e.id);
    if (!res.ok) return void toast.error(res.error);
    setExercises((l) => l.filter((x) => x.id !== e.id));
    toast.success("Esercizio eliminato");
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <LibraryHeader title="I miei esercizi" onCreate={() => setEditing("new")} createLabel="Nuovo" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented
          value={tab}
          onValueChange={setTab}
          options={[
            { value: "mine", label: `Creati da me (${mine.length})` },
            { value: "all", label: `Tutti (${exercises.length})` },
          ]}
          aria-label="Mostra"
        />
        <SearchBox value={query} onChange={setQuery} placeholder="Cerca un esercizio" />
      </div>
      {list.length === 0 ? (
        <div className="rounded-[24px] border border-dashed bg-card/60 px-6 py-10 text-center">
          <p className="text-[16px] font-semibold">{tab === "mine" && !query ? "Non hai ancora creato esercizi." : "Nessun esercizio trovato."}</p>
          <Button className="mt-4" onClick={() => setEditing("new")}>
            <Plus /> Nuovo esercizio
          </Button>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-[22px] border bg-card shadow-card">
          {list.map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-2 pr-1.5 pl-3">
              <button type="button" disabled={!e.isCustom} onClick={() => setEditing(e)} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default">
                <Thumb src={e.imageUrls[0]} className="size-12 rounded-xl" sizes="48px" fallback={<Dumbbell className="size-5" />} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{e.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {e.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" · ")}
                    {e.isCustom ? " · tuo" : " · predefinito"}
                  </span>
                </span>
              </button>
              <FavoriteButton on={favorites.has(e.id)} name={e.name} onToggle={() => toggle(e.id)} />
              {e.isCustom && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Opzioni per ${e.name}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setEditing(e)}>
                      <Pencil /> Modifica
                    </DropdownMenuItem>
                    <DropdownMenuItem destructive onSelect={() => remove(e)}>
                      <Trash2 /> Elimina
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
      )}
      <ExerciseSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setExercises((l) => [...l.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, "it")));
          setTab("mine");
          setEditing(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function ExerciseSheet({ editing, onClose, onSaved }: { editing: Exercise | "new" | null; onClose: () => void; onSaved: (e: Exercise) => void }) {
  const desktop = useMediaQuery("(min-width: 768px)", false);
  return (
    <Sheet open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={desktop ? "right" : "bottom"} className="gap-0 p-0">
        {editing !== null && <ExerciseForm key={editing === "new" ? "new" : editing.id} exercise={editing === "new" ? null : editing} onClose={onClose} onSaved={onSaved} />}
      </SheetContent>
    </Sheet>
  );
}

function ExerciseForm({ exercise, onClose, onSaved }: { exercise: Exercise | null; onClose: () => void; onSaved: (e: Exercise) => void }) {
  const [name, setName] = React.useState(exercise?.name ?? "");
  const [category, setCategory] = React.useState<ExerciseCategory | null>(exercise?.categories[0] ?? null);
  const [description, setDescription] = React.useState(exercise?.description ?? "");
  const [instructions, setInstructions] = React.useState(exercise?.instructions.join("\n") ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!category) return setError("Scegli una categoria.");
    startTransition(async () => {
      const res = await saveExerciseAction({ id: exercise?.id ?? uuid(), name, category, description, instructions });
      if (!res.ok) return setError(res.error);
      toast.success(exercise ? "Esercizio aggiornato" : "Esercizio creato");
      onSaved(res.data);
    });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{exercise ? "Modifica esercizio" : "Nuovo esercizio"}</SheetTitle>
        <SheetDescription>Lo trovi poi nella libreria quando crei una scheda.</SheetDescription>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-4">
        <Field label="Nome" htmlFor="lib-ex-name">
          <Input id="lib-ex-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" />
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
                className={cn("h-10 rounded-full border px-3.5 text-[14px] font-medium transition-colors", category === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50")}
              >
                {EXERCISE_CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>
        </div>
        <Field label="Descrizione" htmlFor="lib-ex-desc" optional>
          <Input id="lib-ex-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
        <Field label="Istruzioni" htmlFor="lib-ex-steps" optional hint="Un passaggio per riga.">
          <Textarea id="lib-ex-steps" value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={5} maxLength={2000} />
        </Field>
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-[14px] text-destructive">
            {error}
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" loading={pending}>
          Salva
        </Button>
      </SheetFooter>
    </form>
  );
}

/* ----------------------------------- foods ---------------------------------- */
export function FoodLibrary({ foods: initial, favorites: initialFavorites }: { foods: Food[]; favorites: string[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [foods, setFoods] = React.useState(initial);
  const { favorites, toggle } = useFavorites(initialFavorites, "food");
  const mine = foods.filter((f) => f.isCustom);
  const [tab, setTab] = React.useState<"mine" | "all">(mine.length ? "mine" : "all");
  const [query, setQuery] = React.useState("");
  const [editing, setEditing] = React.useState<Food | "new" | null>(null);
  const list = (tab === "mine" ? mine : foods).filter((f) => !query || matches(`${f.name} ${FOOD_CATEGORY_LABELS[f.category]}`, query));

  const remove = async (f: Food) => {
    if (!(await confirm({ title: `Eliminare «${f.name}»?`, description: "I piani che lo usano non cambiano.", confirmLabel: "Elimina", destructive: true }))) return;
    const res = await deleteFoodAction(f.id);
    if (!res.ok) return void toast.error(res.error);
    setFoods((l) => l.filter((x) => x.id !== f.id));
    toast.success("Alimento eliminato");
    router.refresh();
  };

  return (
    <div className="mx-auto w-full max-w-[760px]">
      <LibraryHeader title="I miei alimenti" onCreate={() => setEditing("new")} createLabel="Nuovo" />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented
          value={tab}
          onValueChange={setTab}
          options={[
            { value: "mine", label: `Creati da me (${mine.length})` },
            { value: "all", label: `Tutti (${foods.length})` },
          ]}
          aria-label="Mostra"
        />
        <SearchBox value={query} onChange={setQuery} placeholder="Cerca un alimento" />
      </div>
      {list.length === 0 ? (
        <div className="rounded-[24px] border border-dashed bg-card/60 px-6 py-10 text-center">
          <p className="text-[16px] font-semibold">{tab === "mine" && !query ? "Non hai ancora creato alimenti." : "Nessun alimento trovato."}</p>
          <Button className="mt-4" onClick={() => setEditing("new")}>
            <Plus /> Nuovo alimento
          </Button>
        </div>
      ) : (
        <ul className="divide-y overflow-hidden rounded-[22px] border bg-card shadow-card">
          {list.map((f) => (
            <li key={f.id} className="flex items-center gap-2 py-2 pr-1.5 pl-3">
              <button type="button" disabled={!f.isCustom} onClick={() => setEditing(f)} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default">
                <Thumb src={f.imageUrl} contain className="size-12 rounded-xl" sizes="48px" fallback={<UtensilsCrossed className="size-5" />} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{f.name}</span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {FOOD_CATEGORY_LABELS[f.category]}
                    {f.per100 ? ` · ${Math.round(f.per100.kcal)} kcal/100 ${f.unit}` : ""}
                    {f.isCustom ? " · tuo" : ""}
                  </span>
                </span>
              </button>
              <FavoriteButton on={favorites.has(f.id)} name={f.name} onToggle={() => toggle(f.id)} />
              {f.isCustom && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" aria-label={`Opzioni per ${f.name}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setEditing(f)}>
                      <Pencil /> Modifica
                    </DropdownMenuItem>
                    <DropdownMenuItem destructive onSelect={() => remove(f)}>
                      <Trash2 /> Elimina
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          ))}
        </ul>
      )}
      <FoodSheet
        editing={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setFoods((l) => [...l.filter((x) => x.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, "it")));
          setTab("mine");
          setEditing(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function FoodSheet({ editing, onClose, onSaved }: { editing: Food | "new" | null; onClose: () => void; onSaved: (f: Food) => void }) {
  const desktop = useMediaQuery("(min-width: 768px)", false);
  return (
    <Sheet open={editing !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side={desktop ? "right" : "bottom"} className="gap-0 p-0">
        {editing !== null && <FoodForm key={editing === "new" ? "new" : editing.id} food={editing === "new" ? null : editing} onClose={onClose} onSaved={onSaved} />}
      </SheetContent>
    </Sheet>
  );
}

const num = (v: number | undefined) => (v === undefined ? "" : String(v).replace(".", ","));

function FoodForm({ food, onClose, onSaved }: { food: Food | null; onClose: () => void; onSaved: (f: Food) => void }) {
  const [name, setName] = React.useState(food?.name ?? "");
  const [category, setCategory] = React.useState<FoodCategory>(food?.category ?? "other");
  const [unit, setUnit] = React.useState<"g" | "ml">(food?.unit ?? "g");
  const [serving, setServing] = React.useState(num(food?.servingSize ?? 100));
  const [notes, setNotes] = React.useState(food?.notes ?? "");
  const [values, setValues] = React.useState({ kcal: num(food?.per100?.kcal), protein: num(food?.per100?.protein), carbs: num(food?.per100?.carbs), fat: num(food?.per100?.fat) });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const servingSize = parseDecimal(serving);
    if (servingSize === null || Number.isNaN(servingSize) || servingSize <= 0) return setError("Porzione non valida.");
    const filled = Object.values(values).some((v) => v.trim());
    const n = (s: string) => parseDecimal(s) ?? 0;
    const per100 = filled ? { kcal: n(values.kcal), protein: n(values.protein), carbs: n(values.carbs), fat: n(values.fat) } : null;
    if (per100 && Object.values(per100).some((v) => Number.isNaN(v))) return setError("Valori nutrizionali non validi.");
    startTransition(async () => {
      const res = await saveFoodAction({ id: food?.id ?? uuid(), name, category, unit, servingSize, notes, per100 });
      if (!res.ok) return setError(res.error);
      toast.success(food ? "Alimento aggiornato" : "Alimento creato");
      onSaved(res.data);
    });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{food ? "Modifica alimento" : "Nuovo alimento"}</SheetTitle>
        <SheetDescription>Alimento, piatto o ricetta: lo ritrovi quando crei un piano.</SheetDescription>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-4">
        <Field label="Nome" htmlFor="lib-food-name">
          <Input id="lib-food-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" />
        </Field>
        <Field label="Categoria" htmlFor="lib-food-cat">
          <Select id="lib-food-cat" value={category} onValueChange={(v) => setCategory(v)} options={FOOD_CATEGORIES.map((c) => ({ value: c, label: FOOD_CATEGORY_LABELS[c] }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Porzione abituale" htmlFor="lib-food-serving">
            <Input id="lib-food-serving" value={serving} onChange={(e) => setServing(e.target.value)} inputMode="decimal" />
          </Field>
          <Field label="Unità" htmlFor="lib-food-unit">
            <Select
              id="lib-food-unit"
              value={unit}
              onValueChange={(v) => setUnit(v)}
              options={[
                { value: "g", label: "grammi (g)" },
                { value: "ml", label: "millilitri (ml)" },
              ]}
            />
          </Field>
        </div>
        <Field label="Note" htmlFor="lib-food-notes" optional>
          <Input id="lib-food-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-[13.5px] font-medium text-muted-foreground">Valori per 100 {unit} (facoltativi)</span>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                ["kcal", "kcal"],
                ["protein", "Prot. g"],
                ["carbs", "Carb. g"],
                ["fat", "Grassi g"],
              ] as const
            ).map(([key, label]) => (
              <Field key={key} label={label} htmlFor={`lib-f-${key}`}>
                <Input id={`lib-f-${key}`} value={values[key]} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} inputMode="decimal" className="px-2 text-center" />
              </Field>
            ))}
          </div>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-[14px] text-destructive">
            {error}
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Annulla
        </Button>
        <Button type="submit" loading={pending}>
          Salva
        </Button>
      </SheetFooter>
    </form>
  );
}
