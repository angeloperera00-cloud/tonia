"use client";

import * as React from "react";
import { toast } from "sonner";
import { ArrowLeft, ChevronDown, Clock3, PenLine, Plus, Search, Star, Trash2, UtensilsCrossed, X } from "lucide-react";
import type { Food, MealEntry, Nutrients } from "@/lib/domain/types";
import { FOOD_CATEGORIES, FOOD_CATEGORY_LABELS, MEAL_UNITS, type FoodCategory, type MealUnit } from "@/lib/domain/constants";
import { isWeightUnit, nutrientsFor } from "@/lib/domain/nutrition";
import { saveFoodAction } from "@/lib/actions/library";
import { uuid } from "@/lib/id";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/overlays";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/menus";
import { Button } from "@/components/ui/button";
import { Thumb } from "@/components/common/basics";
import { cn, matches, parseDecimal } from "@/lib/utils";

export interface EntryTarget {
  /** existing entry to edit, or a new one for day/slot */
  entry: MealEntry | null;
  day: number;
  slot: string;
  slotLabel: string;
}

interface Props {
  target: EntryTarget | null;
  onClose: () => void;
  foods: Food[];
  favorites: Set<string>;
  recents: string[];
  onSave: (entry: MealEntry) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onFoodCreated: (food: Food) => void;
}

export function FoodEntrySheet(props: Props) {
  const desktop = useMediaQuery("(min-width: 768px)", false);
  return (
    <Sheet open={props.target !== null} onOpenChange={(o) => !o && props.onClose()}>
      <SheetContent side={desktop ? "right" : "bottom"} className={cn("gap-0 p-0", !desktop && "h-[92dvh]")} hideClose>
        {props.target && <Body key={props.target.entry?.id ?? `${props.target.day}-${props.target.slot}`} {...props} target={props.target} />}
      </SheetContent>
    </Sheet>
  );
}

type Step = { name: "search" } | { name: "details"; draft: MealEntry; food: Food | null } | { name: "new-food"; initialName: string };

const blank = (t: EntryTarget, name = ""): MealEntry => ({
  id: uuid(),
  day: t.day,
  slot: t.slot,
  position: 0,
  foodId: null,
  name,
  imageUrl: null,
  amount: null,
  unit: "g",
  alternatives: null,
  notes: null,
  preparation: null,
  kcal: null,
  protein: null,
  carbs: null,
  fat: null,
});

function fromFood(t: EntryTarget, food: Food): MealEntry {
  const n = nutrientsFor(food, food.servingSize, food.unit);
  return { ...blank(t, food.name), foodId: food.id, imageUrl: food.imageUrl, amount: food.servingSize, unit: food.unit, ...(n ?? {}) };
}

function Body({ target, onClose, foods, favorites, recents, onSave, onDelete, onToggleFavorite, onFoodCreated }: Props & { target: EntryTarget }) {
  const foodOf = (id: string | null) => (id ? (foods.find((f) => f.id === id) ?? null) : null);
  const [step, setStep] = React.useState<Step>(() => (target.entry ? { name: "details", draft: target.entry, food: foodOf(target.entry.foodId) } : { name: "search" }));

  if (step.name === "search")
    return (
      <SearchStep
        title={`Aggiungi a ${target.slotLabel}`}
        foods={foods}
        favorites={favorites}
        recents={recents}
        onClose={onClose}
        onToggleFavorite={onToggleFavorite}
        onPick={(food) => setStep({ name: "details", draft: fromFood(target, food), food })}
        onFreeText={(text) => setStep({ name: "details", draft: { ...blank(target, text), unit: null }, food: null })}
        onNewFood={(text) => setStep({ name: "new-food", initialName: text })}
      />
    );

  if (step.name === "new-food")
    return (
      <NewFoodStep
        initialName={step.initialName}
        onBack={() => setStep({ name: "search" })}
        onSaved={(food) => {
          onFoodCreated(food);
          setStep({ name: "details", draft: fromFood(target, food), food });
        }}
      />
    );

  return (
    <DetailsStep
      key={step.draft.id + (step.food?.id ?? "")}
      initial={step.draft}
      food={step.food}
      isNew={!target.entry}
      slotLabel={target.slotLabel}
      onBack={target.entry ? null : () => setStep({ name: "search" })}
      onClose={onClose}
      onSave={(entry) => {
        onSave(entry);
        onClose();
      }}
      onDelete={
        target.entry
          ? () => {
              onDelete(target.entry!.id);
              onClose();
            }
          : null
      }
    />
  );
}

/* ----------------------------------- search ----------------------------------- */
function SearchStep({
  title,
  foods,
  favorites,
  recents,
  onClose,
  onToggleFavorite,
  onPick,
  onFreeText,
  onNewFood,
}: {
  title: string;
  foods: Food[];
  favorites: Set<string>;
  recents: string[];
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onPick: (food: Food) => void;
  onFreeText: (text: string) => void;
  onNewFood: (text: string) => void;
}) {
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<"all" | "favorites" | "recent">(favorites.size ? "favorites" : recents.length ? "recent" : "all");
  const q = query.trim();
  const list = React.useMemo(() => {
    const base = q
      ? foods
      : filter === "favorites"
        ? foods.filter((f) => favorites.has(f.id))
        : filter === "recent"
          ? recents.map((id) => foods.find((f) => f.id === id)).filter((f): f is Food => Boolean(f))
          : foods;
    return q ? base.filter((f) => matches(`${f.name} ${FOOD_CATEGORY_LABELS[f.category]}`, q)) : base;
  }, [foods, favorites, recents, filter, q]);
  const exact = q && foods.some((f) => f.name.toLowerCase() === q.toLowerCase());

  return (
    <>
      <div className="flex flex-col gap-3 border-b px-4 pt-4 pb-3 md:px-5 md:pt-5">
        <div className="flex items-center gap-2">
          <SheetTitle className="min-w-0 flex-1 truncate text-[18px]">{title}</SheetTitle>
          <SheetDescription className="sr-only">Cerca un alimento, scrivilo a mano o creane uno nuovo.</SheetDescription>
          <Button size="sm" variant="outline" onClick={onClose}>
            Chiudi
          </Button>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q) {
                e.preventDefault();
                onFreeText(q);
              }
            }}
            placeholder="Cerca o scrivi un alimento"
            className="rounded-2xl pr-10 pl-10"
            enterKeyHint="done"
            aria-label="Cerca o scrivi un alimento"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground hover:bg-muted" aria-label="Cancella">
              <X className="size-4" />
            </button>
          )}
        </div>
        {!q && (
          <div className="flex gap-1.5" role="tablist" aria-label="Mostra">
            {(
              [
                ["favorites", <><Star className="size-3.5 fill-current" /> Preferiti</>],
                ["recent", <><Clock3 className="size-3.5" /> Recenti</>],
                ["all", "Tutti"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                onClick={() => setFilter(value)}
                className={cn("flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-medium transition-colors", filter === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50")}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-2 py-2 md:px-3">
        {q && (
          <div className="mb-1 flex flex-col gap-1">
            <button type="button" onClick={() => onFreeText(q)} className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-pale/60 px-3 py-3 text-left transition-colors hover:bg-pale">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <PenLine className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold text-forest">Usa «{q}»</span>
                <span className="block text-[13px] text-muted-foreground">Testo libero, es. «Verdure a scelta»</span>
              </span>
            </button>
            {!exact && (
              <button type="button" onClick={() => onNewFood(q)} className="flex items-center gap-3 rounded-2xl border border-dashed px-3 py-3 text-left transition-colors hover:bg-muted/60">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-forest">
                  <Plus className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">+ Aggiungi nuovo alimento</span>
                  <span className="block truncate text-[13px] text-muted-foreground">Salva «{q}» nei tuoi alimenti per riusarlo</span>
                </span>
              </button>
            )}
          </div>
        )}
        {!q && (
          <button type="button" onClick={() => onNewFood("")} className="mb-1 flex w-full items-center gap-3 rounded-2xl border border-dashed px-3 py-3 text-left transition-colors hover:bg-muted/60">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-forest">
              <Plus className="size-5" />
            </span>
            <span className="text-[15px] font-semibold">+ Aggiungi nuovo alimento</span>
          </button>
        )}
        {list.length === 0 ? (
          <p className="px-4 py-6 text-center text-[14.5px] text-muted-foreground">
            {q ? "Nessun alimento in libreria: usa il testo libero qui sopra." : filter === "favorites" ? "Nessun preferito: tocca la stella accanto a un alimento." : filter === "recent" ? "Gli alimenti che usi compariranno qui." : "Nessun alimento."}
          </p>
        ) : (
          <ul className="flex flex-col">
            {list.map((f) => {
              const fav = favorites.has(f.id);
              return (
                <li key={f.id} className="flex items-center gap-1">
                  <button type="button" onClick={() => onPick(f)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-muted/70 active:bg-muted">
                    <Thumb src={f.imageUrl} alt="" contain className="size-11 rounded-xl" sizes="44px" fallback={<UtensilsCrossed className="size-5" />} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{f.name}</span>
                      <span className="block truncate text-[13px] text-muted-foreground">
                        {f.servingLabel ? `${f.servingLabel} · ` : ""}
                        {`${f.servingSize} ${f.unit}`}
                        {f.isCustom && " · tuo"}
                      </span>
                    </span>
                    <Plus className="size-5 text-primary" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(f.id)}
                    className={cn("grid size-11 shrink-0 place-items-center rounded-xl transition-colors hover:bg-muted", fav ? "text-amber-500" : "text-muted-foreground/50")}
                    aria-label={fav ? `Togli ${f.name} dai preferiti` : `Aggiungi ${f.name} ai preferiti`}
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

/* ----------------------------------- details ---------------------------------- */
const numText = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));

function DetailsStep({
  initial,
  food,
  isNew,
  slotLabel,
  onBack,
  onClose,
  onSave,
  onDelete,
}: {
  initial: MealEntry;
  food: Food | null;
  isNew: boolean;
  slotLabel: string;
  onBack: (() => void) | null;
  onClose: () => void;
  onSave: (entry: MealEntry) => void;
  onDelete: (() => void) | null;
}) {
  const [name, setName] = React.useState(initial.name);
  const [amount, setAmount] = React.useState(numText(initial.amount));
  const [unit, setUnit] = React.useState<MealUnit | "none">(initial.unit ?? "none");
  const [alternatives, setAlternatives] = React.useState(initial.alternatives ?? "");
  const [notes, setNotes] = React.useState(initial.notes ?? "");
  const [preparation, setPreparation] = React.useState(initial.preparation ?? "");
  const [showPrep, setShowPrep] = React.useState(Boolean(initial.preparation));
  const hasManualValues = initial.kcal !== null && !(food?.per100 && isWeightUnit(initial.unit));
  const [showNutrition, setShowNutrition] = React.useState(hasManualValues);
  const [manual, setManual] = React.useState({ kcal: numText(initial.kcal), protein: numText(initial.protein), carbs: numText(initial.carbs), fat: numText(initial.fat) });
  const [touchedManual, setTouchedManual] = React.useState(hasManualValues);
  const [error, setError] = React.useState<string | null>(null);

  const parsedAmount = amount.trim() ? parseDecimal(amount) : null;
  const realUnit = unit === "none" ? null : unit;
  const computed: Nutrients | null = nutrientsFor(food ?? undefined, parsedAmount, realUnit);
  const nutritionFromLibrary = computed !== null && !touchedManual;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Scrivi l'alimento.");
    if (amount.trim() && (parsedAmount === null || Number.isNaN(parsedAmount) || parsedAmount < 0)) return setError("Quantità non valida.");
    const values = nutritionFromLibrary
      ? computed
      : (() => {
          const n = (s: string) => (s.trim() ? parseDecimal(s) : null);
          const v = { kcal: n(manual.kcal), protein: n(manual.protein), carbs: n(manual.carbs), fat: n(manual.fat) };
          return Object.values(v).some((x) => x !== null && (Number.isNaN(x) || x < 0)) ? "invalid" : v;
        })();
    if (values === "invalid") return setError("Valori nutrizionali non validi.");
    onSave({
      ...initial,
      name: name.trim(),
      // a renamed library food becomes free text (keeps its picture only if the name is unchanged)
      foodId: food && name.trim() === food.name ? food.id : null,
      imageUrl: food && name.trim() === food.name ? food.imageUrl : null,
      amount: realUnit === "q.b." ? null : parsedAmount,
      unit: realUnit,
      alternatives: alternatives.trim() || null,
      notes: notes.trim() || null,
      preparation: preparation.trim() || null,
      kcal: values?.kcal ?? null,
      protein: values?.protein ?? null,
      carbs: values?.carbs ?? null,
      fat: values?.fat ?? null,
    });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-3 md:px-4">
        {onBack && (
          <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Torna alla ricerca">
            <ArrowLeft />
          </Button>
        )}
        <div className="min-w-0 flex-1 pl-1">
          <SheetTitle className="truncate text-[18px]">{isNew ? `Aggiungi a ${slotLabel}` : "Modifica alimento"}</SheetTitle>
          <SheetDescription className={isNew ? "sr-only" : "truncate"}>{slotLabel}</SheetDescription>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Annulla
        </Button>
      </div>

      <div className="scrollbar-thin flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-5">
        <div className="flex items-end gap-3">
          {food?.imageUrl && name.trim() === food.name && <Thumb src={food.imageUrl} contain className="mb-0.5 size-11 rounded-xl" sizes="44px" />}
          <Field label="Alimento" htmlFor="entry-name" className="flex-1">
            <Input id="entry-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="es. Pasta con verdure" maxLength={160} autoComplete="off" />
          </Field>
        </div>
        <div className="grid grid-cols-[1fr_1.2fr] gap-3">
          <Field label="Quantità" htmlFor="entry-amount" optional>
            <Input id="entry-amount" value={unit === "q.b." ? "" : amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder={unit === "q.b." ? "—" : "es. 80"} disabled={unit === "q.b."} autoComplete="off" />
          </Field>
          <Field label="Unità di misura" htmlFor="entry-unit">
            <Select
              id="entry-unit"
              value={unit}
              onValueChange={(v) => setUnit(v)}
              options={[...MEAL_UNITS.map((u) => ({ value: u as MealUnit | "none", label: u })), { value: "none", label: "nessuna" }]}
            />
          </Field>
        </div>
        <Field label="Alternative" htmlFor="entry-alt" optional hint="Si legge come «Oppure: …» nella scheda.">
          <Input id="entry-alt" value={alternatives} onChange={(e) => setAlternatives(e.target.value)} placeholder="es. Riso basmati 70 g, farro 70 g" maxLength={500} autoComplete="off" />
        </Field>
        <Field label="Note" htmlFor="entry-notes" optional>
          <Input id="entry-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="es. Condire con un filo d'olio" maxLength={500} autoComplete="off" />
        </Field>
        {showPrep ? (
          <Field label="Preparazione" htmlFor="entry-prep" optional>
            <Textarea id="entry-prep" value={preparation} onChange={(e) => setPreparation(e.target.value)} rows={3} maxLength={1000} placeholder="Come prepararlo…" />
          </Field>
        ) : (
          <button type="button" onClick={() => setShowPrep(true)} className="flex h-10 items-center gap-1.5 self-start text-[14.5px] font-medium text-primary">
            <Plus className="size-4" /> Aggiungi preparazione
          </button>
        )}

        <div className="rounded-2xl border">
          <button type="button" onClick={() => setShowNutrition((v) => !v)} className="flex w-full items-center gap-2 px-4 py-3 text-left" aria-expanded={showNutrition}>
            <span className="flex-1 text-[14.5px] font-medium">
              Valori nutrizionali <span className="font-normal text-muted-foreground">(facoltativi)</span>
            </span>
            {nutritionFromLibrary && computed && <span className="text-[13px] text-muted-foreground tabular">{Math.round(computed.kcal)} kcal</span>}
            <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", showNutrition && "rotate-180")} />
          </button>
          {showNutrition && (
            <div className="flex flex-col gap-3 border-t px-4 py-3">
              {nutritionFromLibrary && computed ? (
                <>
                  <p className="text-[13.5px] text-muted-foreground">Calcolati dalla libreria per questa quantità (valori indicativi).</p>
                  <dl className="grid grid-cols-4 gap-2 text-center">
                    {(
                      [
                        ["kcal", computed.kcal],
                        ["Proteine", computed.protein],
                        ["Carboidrati", computed.carbs],
                        ["Grassi", computed.fat],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-tile px-1 py-2">
                        <dt className="text-[11.5px] text-muted-foreground">{label}</dt>
                        <dd className="text-[15px] font-semibold tabular">{Math.round(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  <button type="button" onClick={() => setTouchedManual(true)} className="self-start text-[13.5px] font-medium text-primary">
                    Inserisci valori a mano
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[13.5px] text-muted-foreground">Lascia vuoto se non ti servono: il piano funziona anche senza calorie.</p>
                  <div className="grid grid-cols-4 gap-2">
                    {(
                      [
                        ["kcal", "kcal"],
                        ["protein", "Prot. g"],
                        ["carbs", "Carb. g"],
                        ["fat", "Grassi g"],
                      ] as const
                    ).map(([key, label]) => (
                      <Field key={key} label={label} htmlFor={`n-${key}`}>
                        <Input
                          id={`n-${key}`}
                          value={manual[key]}
                          onChange={(e) => {
                            setTouchedManual(true);
                            setManual((m) => ({ ...m, [key]: e.target.value }));
                          }}
                          inputMode="decimal"
                          className="px-2 text-center"
                          autoComplete="off"
                        />
                      </Field>
                    ))}
                  </div>
                  {computed && (
                    <button
                      type="button"
                      onClick={() => {
                        setTouchedManual(false);
                        setManual({ kcal: "", protein: "", carbs: "", fat: "" });
                      }}
                      className="self-start text-[13.5px] font-medium text-primary"
                    >
                      Usa i valori della libreria
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-[14px] text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex gap-2 border-t px-4 py-3 md:px-5">
        {onDelete && (
          <Button type="button" variant="destructive-ghost" size="icon" onClick={onDelete} aria-label="Elimina alimento">
            <Trash2 />
          </Button>
        )}
        <Button type="submit" className="flex-1" size="lg">
          {isNew ? "Aggiungi" : "Salva"}
        </Button>
      </div>
    </form>
  );
}

/* ---------------------------------- new food ---------------------------------- */
function NewFoodStep({ initialName, onBack, onSaved }: { initialName: string; onBack: () => void; onSaved: (food: Food) => void }) {
  const [name, setName] = React.useState(initialName);
  const [category, setCategory] = React.useState<FoodCategory>("other");
  const [unit, setUnit] = React.useState<"g" | "ml">("g");
  const [serving, setServing] = React.useState("100");
  const [notes, setNotes] = React.useState("");
  const [showValues, setShowValues] = React.useState(false);
  const [values, setValues] = React.useState({ kcal: "", protein: "", carbs: "", fat: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const servingSize = parseDecimal(serving);
    if (name.trim().length < 2) return setError("Scrivi il nome dell'alimento.");
    if (servingSize === null || Number.isNaN(servingSize) || servingSize <= 0) return setError("Porzione non valida.");
    const filled = Object.values(values).some((v) => v.trim());
    const n = (s: string) => parseDecimal(s) ?? 0;
    const per100 = filled ? { kcal: n(values.kcal), protein: n(values.protein), carbs: n(values.carbs), fat: n(values.fat) } : null;
    if (per100 && Object.values(per100).some((v) => Number.isNaN(v))) return setError("Valori nutrizionali non validi.");
    startTransition(async () => {
      const res = await saveFoodAction({ id: uuid(), name, category, unit, servingSize, notes, per100 });
      if (!res.ok) return setError(res.error);
      toast.success(`«${res.data.name}» salvato nei tuoi alimenti`);
      onSaved(res.data);
    });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-3 md:px-4">
        <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Torna alla ricerca">
          <ArrowLeft />
        </Button>
        <SheetTitle className="text-[18px]">Nuovo alimento</SheetTitle>
        <SheetDescription className="sr-only">Salva un alimento, un piatto o una ricetta nella tua libreria.</SheetDescription>
      </div>
      <div className="scrollbar-thin flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:px-5">
        <Field label="Nome" htmlFor="food-name" hint="Un alimento, un piatto o una ricetta: es. «Pollo con contorno».">
          <Input id="food-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" />
        </Field>
        <Field label="Categoria" htmlFor="food-cat">
          <Select id="food-cat" value={category} onValueChange={(v) => setCategory(v)} options={FOOD_CATEGORIES.map((c) => ({ value: c, label: FOOD_CATEGORY_LABELS[c] }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Porzione abituale" htmlFor="food-serving">
            <Input id="food-serving" value={serving} onChange={(e) => setServing(e.target.value)} inputMode="decimal" autoComplete="off" />
          </Field>
          <Field label="Unità" htmlFor="food-unit">
            <Select
              id="food-unit"
              value={unit}
              onValueChange={(v) => setUnit(v)}
              options={[
                { value: "g", label: "grammi (g)" },
                { value: "ml", label: "millilitri (ml)" },
              ]}
            />
          </Field>
        </div>
        <Field label="Note" htmlFor="food-notes" optional>
          <Input id="food-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} autoComplete="off" />
        </Field>
        {showValues ? (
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
                <Field key={key} label={label} htmlFor={`f-${key}`}>
                  <Input id={`f-${key}`} value={values[key]} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} inputMode="decimal" className="px-2 text-center" autoComplete="off" />
                </Field>
              ))}
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setShowValues(true)} className="flex h-10 items-center gap-1.5 self-start text-[14.5px] font-medium text-primary">
            <Plus className="size-4" /> Aggiungi valori nutrizionali (facoltativo)
          </button>
        )}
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
          Salva e usa
        </Button>
      </div>
    </form>
  );
}
