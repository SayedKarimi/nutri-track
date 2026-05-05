"use client";

import { useSyncExternalStore } from "react";

type State = {
  goalMl: number; // daily goal
  byDate: Record<string, number>; // YYYY-MM-DD -> ml
  version: number;
};

const KEY = "nutri.hydration.v1";

const DEFAULT: State = {
  goalMl: 3000,
  byDate: {},
  version: 0,
};

function safeParse<T>(raw: string | null, fallback: T): T {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function load(): State {
  if (typeof window === "undefined") return DEFAULT;

  const data = safeParse<Partial<State>>(localStorage.getItem(KEY), {});
  return {
    goalMl: typeof data.goalMl === "number" && data.goalMl > 0 ? data.goalMl : DEFAULT.goalMl,
    byDate: data.byDate && typeof data.byDate === "object" ? (data.byDate as Record<string, number>) : {},
    version: typeof data.version === "number" ? data.version : 0,
  };
}

function save(s: State) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
}

let state: State = load();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function setState(next: State) {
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

// --- Actions ---
function setForDay(date: string, ml: number) {
  const v = Math.max(0, Math.round(Number(ml) || 0));
  setState({
    ...state,
    byDate: { ...state.byDate, [date]: v },
    version: state.version + 1,
  });
}

function addForDay(date: string, deltaMl: number) {
  const cur = Number(state.byDate[date] || 0);
  setForDay(date, cur + Number(deltaMl || 0));
}

function setGoalMl(goalMl: number) {
  const v = Math.max(100, Math.round(Number(goalMl) || DEFAULT.goalMl));
  setState({
    ...state,
    goalMl: v,
    version: state.version + 1,
  });
}

export type HydrationStore = {
  goalMl: number;
  version: number;

  get: (date: string) => number;
  set: (date: string, ml: number) => void;
  add: (date: string, deltaMl: number) => void;
  setGoal: (ml: number) => void;
};

export function useHydrationState(): HydrationStore {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    goalMl: snap.goalMl,
    version: snap.version,

    get(date: string) {
      return Number(snap.byDate[date] || 0);
    },
    set(date: string, ml: number) {
      setForDay(date, ml);
    },
    add(date: string, deltaMl: number) {
      addForDay(date, deltaMl);
    },
    setGoal(ml: number) {
      setGoalMl(ml);
    },
  };
}