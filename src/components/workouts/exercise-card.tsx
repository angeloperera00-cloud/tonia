"use client";

import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, Copy, Dumbbell, GripVertical, Link2, Link2Off, MoreHorizontal, NotebookPen, Repeat, Trash2 } from "lucide-react";
import type { Exercise, WorkoutExercise } from "@/lib/domain/types";
import { EXERCISE_CATEGORY_LABELS } from "@/lib/domain/constants";
import type { SupersetInfo } from "@/lib/domain/workout";
import { formatRest, parseRest, isValidReps } from "@/lib/domain/workout";
import { TileInput } from "@/components/editor/shared";
import { Thumb } from "@/components/common/basics";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menus";
import { cn } from "@/lib/utils";

interface Props {
  item: WorkoutExercise;
  exercise: Exercise | undefined;
  index: number;
  total: number;
  superset: SupersetInfo | undefined;
  highlighted: boolean;
  onChange: (patch: Partial<WorkoutExercise>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMove: (to: number) => void;
  onLinkNext: () => void;
  onUnlink: () => void;
  onReplace: () => void;
}

export function ExerciseCard({ item, exercise, index, total, superset, highlighted, onChange, onRemove, onDuplicate, onMove, onLinkNext, onUnlink, onReplace }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const name = exercise?.name ?? "Esercizio non più in libreria";
  const categories = exercise ? exercise.categories.map((c) => EXERCISE_CATEGORY_LABELS[c]).join(" · ") : "";

  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn("relative", isDragging && "z-20")} data-exercise-id={item.id}>
      {superset && !superset.isLast && <span className="absolute top-full left-[40px] z-0 h-3 w-0.5 bg-primary/40 md:left-[50px]" aria-hidden />}
      <article
        className={cn(
          "relative flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-card transition-[box-shadow,border-color,background-color] duration-200 md:p-4",
          isDragging && "border-primary/40 shadow-pop",
          highlighted && "border-primary/50 bg-pale/60",
          superset && "border-l-[3px] border-l-primary",
        )}
        aria-label={`${index + 1}. ${name}`}
      >
        <div className="flex items-center gap-3">
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="-ml-1 hidden w-5 shrink-0 cursor-grab touch-none items-center justify-center self-stretch rounded-md text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 active:cursor-grabbing md:flex"
            aria-label={`Trascina per riordinare ${name}`}
          >
            <GripVertical className="size-4" />
          </button>
          <Thumb src={exercise?.imageUrls[0]} alt={name} className="size-[60px] rounded-xl md:size-[68px]" sizes="68px" fallback={<Dumbbell className="size-6" />} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-[12.5px] font-bold text-muted-foreground tabular">{superset ? `${superset.label}${superset.index}` : `${index + 1}.`}</span>
              <h3 className="text-[15.5px] leading-snug font-semibold">{name}</h3>
            </div>
            {categories && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{categories}</p>}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mr-1 shrink-0 self-start text-muted-foreground" aria-label={`Opzioni per ${name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60">
              <DropdownMenuItem onSelect={() => onMove(index - 1)} disabled={index === 0}>
                <ArrowUp /> Sposta su
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => onMove(index + 1)} disabled={index === total - 1}>
                <ArrowDown /> Sposta giù
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onDuplicate}>
                <Copy /> Duplica
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={onReplace}>
                <Repeat /> Sostituisci esercizio
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {superset ? (
                <DropdownMenuItem onSelect={onUnlink}>
                  <Link2Off /> Togli dalla superserie
                </DropdownMenuItem>
              ) : null}
              {index < total - 1 && !(superset && !superset.isLast) && (
                <DropdownMenuItem onSelect={onLinkNext}>
                  <Link2 /> Superserie con il successivo
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={onRemove}>
                <Trash2 /> Elimina
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="grid grid-cols-4 gap-1.5 md:gap-2">
          <TileInput
            label="Serie"
            display={String(item.sets)}
            raw={String(item.sets)}
            inputMode="numeric"
            onCommit={(raw) => {
              const n = Number(raw.trim());
              if (!Number.isInteger(n) || n < 1 || n > 20) return false;
              onChange({ sets: n });
              return true;
            }}
            onStep={(d) => onChange({ sets: Math.min(20, Math.max(1, item.sets + d)) })}
            aria-label={`Serie di ${name}`}
          />
          <TileInput
            label="Ripetizioni"
            display={item.reps}
            raw={item.reps}
            onCommit={(raw) => {
              if (!isValidReps(raw)) return false;
              onChange({ reps: raw.trim() });
              return true;
            }}
            onStep={(d) => {
              const n = Number(item.reps);
              if (Number.isInteger(n)) onChange({ reps: String(Math.min(100, Math.max(1, n + d))) });
            }}
            aria-label={`Ripetizioni di ${name}`}
          />
          <TileInput
            label="Peso"
            display={item.weight ?? ""}
            raw={item.weight ?? ""}
            placeholder="—"
            muted={!item.weight}
            onCommit={(raw) => {
              const v = raw.trim();
              if (v.length > 30) return false;
              onChange({ weight: v ? (/^\d+([.,]\d+)?$/.test(v) ? `${v} kg` : v) : null });
              return true;
            }}
            aria-label={`Peso di ${name} (es. 12 kg)`}
          />
          <TileInput
            label="Recupero"
            display={formatRest(item.restSeconds)}
            raw={String(item.restSeconds)}
            inputMode="numeric"
            onCommit={(raw) => {
              const s = parseRest(raw);
              if (s === null) return false;
              onChange({ restSeconds: s });
              return true;
            }}
            onStep={(d) => onChange({ restSeconds: Math.min(900, Math.max(0, item.restSeconds + d * 15)) })}
            aria-label={`Recupero di ${name} in secondi`}
          />
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-transparent px-1 transition-colors focus-within:border-primary/40 focus-within:bg-card hover:border-input">
          <NotebookPen className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <input
            defaultValue={item.notes ?? ""}
            key={item.notes ?? ""}
            maxLength={500}
            placeholder="Nota per il cliente (facoltativa)"
            aria-label={`Note per ${name}`}
            enterKeyHint="done"
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v !== (item.notes ?? "")) onChange({ notes: v || null });
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="h-10 w-full min-w-0 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground/70 md:h-9 md:text-[14px]"
          />
        </label>
      </article>
    </div>
  );
}
