"use client";

import * as React from "react";
import type { Settings, WorkoutDay, WorkoutExercise, WorkoutPlan } from "@/lib/domain/types";
import type { DayMode } from "@/lib/domain/constants";
import { MAX_DAYS, WEEKDAY_LABELS } from "@/lib/domain/constants";
import { emptyDay, normalizeSupersets, sortDays } from "@/lib/domain/workout";
import type { WorkoutPlanInput } from "@/lib/domain/schemas";
import { uuid } from "@/lib/id";
import { moveItem } from "@/lib/utils";

export type Defaults = Pick<Settings, "defaultSets" | "defaultReps" | "defaultRestSeconds">;

interface State {
  plan: WorkoutPlan;
  activeDay: number;
}

type MetaPatch = Partial<Pick<WorkoutPlan, "name" | "clientName" | "goal" | "duration" | "notes">>;
type DayPatch = Partial<Pick<WorkoutDay, "title" | "notes">>;
type ExercisePatch = Partial<Omit<WorkoutExercise, "id">>;

export type WorkoutAction =
  | { type: "meta"; patch: MetaPatch }
  | { type: "day-mode"; mode: DayMode }
  | { type: "select-day"; weekday: number }
  | { type: "add-day"; weekday?: number }
  | { type: "remove-day"; weekday: number }
  | { type: "copy-day"; from: number; to: number | "new" }
  | { type: "update-day"; patch: DayPatch }
  | { type: "add-exercise"; exerciseId: string; defaults: Defaults; newId: string }
  | { type: "update-exercise"; id: string; patch: ExercisePatch }
  | { type: "remove-exercise"; id: string }
  | { type: "restore-exercise"; exercise: WorkoutExercise; index: number; weekday: number }
  | { type: "duplicate-exercise"; id: string }
  | { type: "move-exercise"; from: number; to: number }
  | { type: "link-next"; id: string }
  | { type: "unlink"; id: string };

/** What counts as "changed" (anything Tonia edits). */
export function workoutSnapshot(plan: WorkoutPlan) {
  return JSON.stringify([plan.name, plan.clientName, plan.goal, plan.duration, plan.notes, plan.dayMode, sortDays(plan.days)]);
}

const firstFree = (days: WorkoutDay[]) => [0, 1, 2, 3, 4, 5, 6].find((w) => !days.some((d) => d.weekday === w));

function withDay(state: State, fn: (day: WorkoutDay) => WorkoutDay): State {
  return { ...state, plan: { ...state.plan, days: state.plan.days.map((d) => (d.weekday === state.activeDay ? fn(d) : d)) } };
}

function withExercises(state: State, fn: (list: WorkoutExercise[]) => WorkoutExercise[]): State {
  return withDay(state, (d) => ({ ...d, exercises: normalizeSupersets(fn(d.exercises)) }));
}

/** Copies exercises with fresh ids (supersets keep their grouping). */
function cloneExercises(list: WorkoutExercise[]) {
  const supersets = new Map<string, string>();
  return list.map((e) => {
    if (e.supersetId && !supersets.has(e.supersetId)) supersets.set(e.supersetId, uuid());
    return { ...e, id: uuid(), supersetId: e.supersetId ? supersets.get(e.supersetId)! : null };
  });
}

function reducer(state: State, action: WorkoutAction): State {
  const { plan } = state;
  switch (action.type) {
    case "meta":
      return { ...state, plan: { ...plan, ...action.patch } };
    case "day-mode": {
      if (action.mode === plan.dayMode) return state;
      const days = sortDays(plan.days).map((d, i) => {
        if (action.mode === "custom") return { ...d, title: d.title?.trim() || `Giorno ${i + 1}` };
        // back to weekdays: generic "Giorno N" names are dropped, real names stay as subtitles
        return { ...d, title: d.title && /^Giorno \d+$/.test(d.title.trim()) ? null : d.title };
      });
      return { ...state, plan: { ...plan, dayMode: action.mode, days } };
    }
    case "select-day":
      return { ...state, activeDay: action.weekday };
    case "add-day": {
      if (plan.days.length >= MAX_DAYS) return state;
      const weekday = action.weekday ?? firstFree(plan.days);
      if (weekday === undefined) return state;
      if (plan.days.some((d) => d.weekday === weekday)) return { ...state, activeDay: weekday };
      const title = plan.dayMode === "custom" ? `Giorno ${plan.days.length + 1}` : null;
      return { ...state, activeDay: weekday, plan: { ...plan, days: sortDays([...plan.days, emptyDay(weekday, title)]) } };
    }
    case "remove-day": {
      const days = plan.days.filter((d) => d.weekday !== action.weekday);
      return { activeDay: sortDays(days)[0]?.weekday ?? 0, plan: { ...plan, days } };
    }
    case "copy-day": {
      const source = plan.days.find((d) => d.weekday === action.from);
      if (!source) return state;
      const to = action.to === "new" ? firstFree(plan.days) : action.to;
      if (to === undefined) return state;
      const existing = plan.days.find((d) => d.weekday === to);
      const title =
        plan.dayMode === "custom" ? (existing?.title ?? `${source.title?.trim() || "Giorno"} (copia)`) : (existing?.title ?? source.title);
      const copy: WorkoutDay = { ...source, id: existing?.id ?? uuid(), weekday: to, title, exercises: cloneExercises(source.exercises) };
      return { activeDay: to, plan: { ...plan, days: sortDays([...plan.days.filter((d) => d.weekday !== to), copy]) } };
    }
    case "update-day":
      return withDay(state, (d) => ({ ...d, ...action.patch }));
    case "add-exercise": {
      let next = state;
      if (!plan.days.some((d) => d.weekday === state.activeDay)) next = reducer(state, { type: "add-day", weekday: state.activeDay });
      const ex: WorkoutExercise = {
        id: action.newId,
        exerciseId: action.exerciseId,
        sets: action.defaults.defaultSets,
        reps: action.defaults.defaultReps,
        restSeconds: action.defaults.defaultRestSeconds,
        weight: null,
        notes: null,
        supersetId: null,
      };
      return withExercises(next, (list) => [...list, ex]);
    }
    case "update-exercise":
      return withExercises(state, (list) => list.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)));
    case "remove-exercise":
      return withExercises(state, (list) => list.filter((e) => e.id !== action.id));
    case "restore-exercise": {
      const restored = withExercises({ ...state, activeDay: action.weekday }, (list) => {
        const copy = list.slice();
        copy.splice(Math.min(action.index, copy.length), 0, action.exercise);
        return copy;
      });
      return { ...restored, activeDay: action.weekday };
    }
    case "duplicate-exercise":
      return withExercises(state, (list) => {
        const i = list.findIndex((e) => e.id === action.id);
        if (i < 0) return list;
        const copy = list.slice();
        copy.splice(i + 1, 0, { ...list[i], id: uuid(), supersetId: null });
        return copy;
      });
    case "move-exercise":
      return withExercises(state, (list) => moveItem(list, action.from, action.to));
    case "link-next":
      return withExercises(state, (list) => {
        const i = list.findIndex((e) => e.id === action.id);
        if (i < 0 || i === list.length - 1) return list;
        const group = list[i].supersetId ?? list[i + 1].supersetId ?? uuid();
        const nextGroup = list[i + 1].supersetId;
        return list.map((e, k) => (k === i || k === i + 1 || (nextGroup && e.supersetId === nextGroup) ? { ...e, supersetId: group } : e));
      });
    case "unlink":
      return withExercises(state, (list) => list.map((e) => (e.id === action.id ? { ...e, supersetId: null } : e)));
  }
}

export function useWorkoutEditor(initial: WorkoutPlan) {
  const [state, dispatch] = React.useReducer(reducer, undefined, () => ({ plan: initial, activeDay: sortDays(initial.days)[0]?.weekday ?? 0 }));
  const day = state.plan.days.find((d) => d.weekday === state.activeDay) ?? null;
  return { state, dispatch, day };
}

/** Plan → payload for the server (also used for exports). */
export function toWorkoutInput(plan: WorkoutPlan): WorkoutPlanInput {
  return {
    id: plan.id,
    name: plan.name.trim() || "Scheda senza nome",
    clientName: plan.clientName?.trim() || null,
    goal: plan.goal?.trim() || null,
    duration: plan.duration?.trim() || null,
    notes: plan.notes?.trim() || null,
    dayMode: plan.dayMode,
    isTemplate: plan.isTemplate,
    days: sortDays(plan.days).map((d) => ({
      id: d.id,
      weekday: d.weekday,
      title: d.title?.trim() || null,
      notes: d.notes?.trim() || null,
      exercises: d.exercises.map((e) => ({
        id: e.id,
        exerciseId: e.exerciseId,
        sets: e.sets,
        reps: e.reps.trim(),
        restSeconds: e.restSeconds,
        weight: e.weight?.trim() || null,
        notes: e.notes?.trim() || null,
        supersetId: e.supersetId,
      })),
    })),
  };
}

export const weekdayName = (weekday: number) => WEEKDAY_LABELS[weekday];
