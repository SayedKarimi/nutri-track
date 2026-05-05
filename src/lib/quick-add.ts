"use client";

export type Meal = "Breakfast" | "Lunch" | "Dinner" | "Snacks";

export type QuickAddPreset = {
  id: string;
  name: string;
  meal: Meal;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  favorite?: boolean;
  createdAt: number;
  updatedAt: number;
};

const KEY = "nutri.quickadds.v2";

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

function readAll(): QuickAddPreset[] {
  if (typeof window === "undefined") return [];
  return safeParse<QuickAddPreset[]>(localStorage.getItem(KEY), []);
}

function writeAll(items: QuickAddPreset[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(items));
}

export type QuickAddSort = "recent" | "calories_asc" | "calories_desc" | "protein_asc" | "protein_desc";

export function listQuickAdds(): QuickAddPreset[] {
  const items = readAll();
  return items.slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export function listQuickAddsByMeal(meal: Meal): QuickAddPreset[] {
  return listQuickAdds().filter((p) => p.meal === meal);
}

export function listQuickAddsByMealSorted(meal: Meal, sort: QuickAddSort, favoritesOnly: boolean): QuickAddPreset[] {
  let items = listQuickAddsByMeal(meal);

  if (favoritesOnly) items = items.filter((x) => !!x.favorite);

  const byNum = (a: number, b: number) => (Number.isFinite(a) ? a : 0) - (Number.isFinite(b) ? b : 0);

  if (sort === "calories_asc") items = items.slice().sort((a, b) => byNum(a.calories, b.calories));
  else if (sort === "calories_desc") items = items.slice().sort((a, b) => byNum(b.calories, a.calories));
  else if (sort === "protein_asc") items = items.slice().sort((a, b) => byNum(a.protein, b.protein));
  else if (sort === "protein_desc") items = items.slice().sort((a, b) => byNum(b.protein, a.protein));
  else items = items.slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  return items;
}

export function createQuickAdd(input: {
  name: string;
  meal: Meal;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  favorite?: boolean;
}): QuickAddPreset {
  const items = readAll();
  const t = now();

  const preset: QuickAddPreset = {
    id: rid(),
    name: input.name.trim(),
    meal: input.meal,
    calories: Number(input.calories) || 0,
    protein: Number(input.protein) || 0,
    carbs: Number(input.carbs) || 0,
    fat: Number(input.fat) || 0,
    fiber: Number(input.fiber) || 0,
    favorite: !!input.favorite,
    createdAt: t,
    updatedAt: t,
  };

  items.push(preset);
  writeAll(items);
  return preset;
}

export function deleteQuickAdd(id: string) {
  const items = readAll();
  writeAll(items.filter((x) => x.id !== id));
}

export function updateQuickAdd(id: string, patch: Partial<Omit<QuickAddPreset, "id" | "createdAt">>) {
  const items = readAll();
  const idx = items.findIndex((x) => x.id === id);
  if (idx < 0) return;

  items[idx] = {
    ...items[idx],
    ...patch,
    updatedAt: now(),
  };

  writeAll(items);
}

export function toggleQuickAddFavorite(id: string) {
  const items = readAll();
  const idx = items.findIndex((x) => x.id === id);
  if (idx < 0) return;

  items[idx] = {
    ...items[idx],
    favorite: !items[idx].favorite,
    updatedAt: now(),
  };

  writeAll(items);
}

// Seed a few examples (only if empty)
(function seed() {
  if (typeof window === "undefined") return;
  const items = readAll();
  if (items.length > 0) return;

  createQuickAdd({
    name: "Protein shake",
    meal: "Breakfast",
    calories: 250,
    protein: 30,
    carbs: 10,
    fat: 6,
    fiber: 3,
    favorite: true,
  });

  createQuickAdd({
    name: "Chicken + rice bowl",
    meal: "Lunch",
    calories: 600,
    protein: 45,
    carbs: 70,
    fat: 12,
    fiber: 6,
  });

  createQuickAdd({
    name: "Greek yogurt",
    meal: "Snacks",
    calories: 150,
    protein: 15,
    carbs: 10,
    fat: 4,
    fiber: 0,
    favorite: true,
  });
})();