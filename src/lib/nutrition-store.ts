"use client";

import { useSyncExternalStore } from "react";

export type Meal = "Breakfast" | "Lunch" | "Dinner" | "Snacks";

export type Nutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type NutritionEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  meal: Meal;
  source: "quickadd" | "scan" | "manual";
  nutrients: Nutrients;
  brand?: string;
  upc?: string;
  note?: string;
  createdAt: number;
};

export type NutritionGoals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

type StoreState = {
  entries: NutritionEntry[];
  goals: NutritionGoals;
  version: number;
};

const KEY = "nutri.nutrition.v4";

const DEFAULT_GOALS: NutritionGoals = {
  calories: 2200,
  protein: 140,
  carbs: 260,
  fat: 70,
  fiber: 30,
};

function now() {
  return Date.now();
}

function rid() {
  return Math.random().toString(36).slice(2) + "_" + now().toString(36);
}

function safeParse<T>(raw: string | null, fallback: T): T {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function load(): StoreState {
  if (typeof window === "undefined") {
    return { entries: [], goals: DEFAULT_GOALS, version: 0 };
  }
  const data = safeParse<Partial<StoreState>>(localStorage.getItem(KEY), {});
  return {
    entries: Array.isArray(data.entries) ? (data.entries as NutritionEntry[]) : [],
    goals: { ...DEFAULT_GOALS, ...(data.goals || {}) },
    version: typeof data.version === "number" ? data.version : 0,
  };
}

function save(s: StoreState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
}

let state: StoreState = load();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function setState(next: StoreState) {
  state = next;
  save(state);
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot() {
  return state;
}

// ---- Actions ----
function addEntry(input: Omit<NutritionEntry, "id" | "createdAt">) {
  const entry: NutritionEntry = {
    ...input,
    id: rid(),
    createdAt: now(),
    nutrients: {
      calories: Number(input.nutrients.calories) || 0,
      protein: Number(input.nutrients.protein) || 0,
      carbs: Number(input.nutrients.carbs) || 0,
      fat: Number(input.nutrients.fat) || 0,
      fiber: Number(input.nutrients.fiber) || 0,
    },
  };

  setState({
    ...state,
    entries: [entry, ...state.entries],
    version: state.version + 1,
  });
}

function deleteEntry(id: string) {
  setState({
    ...state,
    entries: state.entries.filter((x) => x.id !== id),
    version: state.version + 1,
  });
}
function updateEntry(
  id: string,
  patch: Partial<Omit<NutritionEntry, "id" | "createdAt">>
) {
  setState({
    ...state,
    entries: state.entries.map((e) => {
      if (e.id !== id) return e;

      const nextNutrients = patch.nutrients
        ? {
            calories: Number(patch.nutrients.calories) || 0,
            protein: Number(patch.nutrients.protein) || 0,
            carbs: Number(patch.nutrients.carbs) || 0,
            fat: Number(patch.nutrients.fat) || 0,
            fiber: Number(patch.nutrients.fiber) || 0,
          }
        : e.nutrients;

      return {
        ...e,
        ...patch,
        nutrients: nextNutrients,
      };
    }),
    version: state.version + 1,
  });
}

function setGoals(patch: Partial<NutritionGoals>) {
  setState({
    ...state,
    goals: { ...state.goals, ...patch },
    version: state.version + 1,
  });
}

// ---- Helpers (derive from snapshot) ----
function totalsFor(entries: NutritionEntry[]): Nutrients {
  const t: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const e of entries) {
    t.calories += Number(e.nutrients.calories) || 0;
    t.protein += Number(e.nutrients.protein) || 0;
    t.carbs += Number(e.nutrients.carbs) || 0;
    t.fat += Number(e.nutrients.fat) || 0;
    t.fiber += Number(e.nutrients.fiber) || 0;
  }
  return t;
}

export type NutritionStore = {
  goals: NutritionGoals;
  updateEntry: typeof updateEntry;
  version: number;

  addEntry: typeof addEntry;
  deleteEntry: typeof deleteEntry;
  setGoals: typeof setGoals;

  entriesForDay: (date: string) => NutritionEntry[];
  totalsForDay: (date: string) => Nutrients;
};

export function useNutritionState(): NutritionStore {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    goals: snap.goals,
    version: snap.version,

    addEntry,
    deleteEntry,
    updateEntry,
    setGoals,

    entriesForDay(date: string) {
      return snap.entries.filter((e) => e.date === date);
    },

    totalsForDay(date: string) {
      return totalsFor(snap.entries.filter((e) => e.date === date));
    },
  };
}
