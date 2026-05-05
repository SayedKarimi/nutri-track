import type { FoodItem } from "./food-store";

export type Macros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type LoggedFood = {
  id: string;
  date: string; // YYYY-MM-DD
  upc?: string;
  name: string;
  servingLabel: string;
  macros: Macros; // ✅ always defined
  servings: number;
  createdAt: number;
};

type LogState = {
  logs: LoggedFood[];
};

const KEY = "nutriTrack.nutritionLog.v1";

function fmtDate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayKey(): string {
  return fmtDate(new Date());
}

function safeParse(raw: string | null): LogState | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as LogState;
  } catch {
    return null;
  }
}

export function loadLogState(): LogState {
  if (typeof window === "undefined") return { logs: [] };
  const parsed = safeParse(localStorage.getItem(KEY));
  if (!parsed || !Array.isArray(parsed.logs)) return { logs: [] };
  return parsed;
}

export function saveLogState(state: LogState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function logFoodToday(food: FoodItem, servings = 1) {
  const state = loadLogState();
  const now = Date.now();

  const entry: LoggedFood = {
    id: globalThis.crypto?.randomUUID?.() ?? `${now}-${Math.random().toString(16).slice(2)}`,
    date: todayKey(),
    upc: food.upc,
    name: food.name,
    servingLabel: food.servingLabel ?? "1 serving",
    macros: {
      calories: food.macros?.calories ?? 0,
      protein: food.macros?.protein ?? 0,
      carbs: food.macros?.carbs ?? 0,
      fat: food.macros?.fat ?? 0,
      fiber: food.macros?.fiber ?? 0,
    },
    servings: Math.max(0.25, Math.min(50, servings)),
    createdAt: now,
  };

  state.logs.unshift(entry);
  saveLogState(state);
}

export function listTodayLogs() {
  const t = todayKey();
  return loadLogState().logs.filter((l) => l.date === t);
}

export function deleteLog(id: string) {
  const state = loadLogState();
  state.logs = state.logs.filter((l) => l.id !== id);
  saveLogState(state);
}

export function sumToday() {
  const logs = listTodayLogs();
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

  for (const l of logs) {
    totals.calories += l.macros.calories * l.servings;
    totals.protein += l.macros.protein * l.servings;
    totals.carbs += l.macros.carbs * l.servings;
    totals.fat += l.macros.fat * l.servings;
    totals.fiber += l.macros.fiber * l.servings;
  }

  return totals;
}