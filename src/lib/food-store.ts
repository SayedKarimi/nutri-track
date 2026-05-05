"use client";

export type FoodMacros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type FoodItem = {
  id: string;
  upc?: string;
  name: string;
  brand?: string;
  servingLabel?: string;
  macros?: Partial<FoodMacros>;
  favorite?: boolean;
  createdAt: number;
  updatedAt: number;
};

const KEY = "nutri.foods.v2";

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

function readAll(): FoodItem[] {
  if (typeof window === "undefined") return [];
  return safeParse<FoodItem[]>(localStorage.getItem(KEY), []);
}

function writeAll(items: FoodItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(items));
}

export function normalizeUpc(raw: string) {
  const s = (raw || "").replace(/\D/g, "");
  if (!s) return "";
  // keep last 14 max, but typical UPC/EAN are 8/12/13/14
  if (s.length > 14) return s.slice(-14);
  return s;
}

export function listFoods(): FoodItem[] {
  return readAll().slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export type FoodSort = "recent" | "calories_asc" | "calories_desc" | "protein_asc" | "protein_desc";

export function listFoodsSorted(sort: FoodSort, favoritesOnly: boolean): FoodItem[] {
  let items = listFoods();
  if (favoritesOnly) items = items.filter((x) => !!x.favorite);

  const getCals = (x: FoodItem) => Number(x.macros?.calories ?? 0) || 0;
  const getP = (x: FoodItem) => Number(x.macros?.protein ?? 0) || 0;

  if (sort === "calories_asc") items = items.slice().sort((a, b) => getCals(a) - getCals(b));
  else if (sort === "calories_desc") items = items.slice().sort((a, b) => getCals(b) - getCals(a));
  else if (sort === "protein_asc") items = items.slice().sort((a, b) => getP(a) - getP(b));
  else if (sort === "protein_desc") items = items.slice().sort((a, b) => getP(b) - getP(a));
  else items = items.slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  // favorites first as a polish (still respects chosen sort among same group)
  items = items.slice().sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));

  return items;
}

export function findFoodByUpc(upc: string): FoodItem | null {
  const code = normalizeUpc(upc);
  if (!code) return null;
  const all = readAll();
  return all.find((x) => normalizeUpc(x.upc || "") === code) ?? null;
}

export function upsertFood(input: Omit<FoodItem, "id" | "createdAt" | "updatedAt"> & { id?: string }) {
  const items = readAll();
  const t = now();

  const upc = input.upc ? normalizeUpc(input.upc) : undefined;

  // primary key = UPC when present
  let idx = -1;
  if (upc) idx = items.findIndex((x) => normalizeUpc(x.upc || "") === upc);

  if (idx >= 0) {
    items[idx] = {
      ...items[idx],
      ...input,
      upc,
      updatedAt: t,
      // keep favorite if not explicitly provided
      favorite: typeof input.favorite === "boolean" ? input.favorite : items[idx].favorite,
    };
    writeAll(items);
    return items[idx].id;
  }

  const item: FoodItem = {
    id: input.id ?? rid(),
    upc,
    name: input.name,
    brand: input.brand,
    servingLabel: input.servingLabel,
    macros: input.macros,
    favorite: !!input.favorite,
    createdAt: t,
    updatedAt: t,
  };

  items.unshift(item);
  writeAll(items);
  return item.id;
}

export function deleteFoodByUpc(upc: string) {
  const code = normalizeUpc(upc);
  if (!code) return;
  const items = readAll().filter((x) => normalizeUpc(x.upc || "") !== code);
  writeAll(items);
}

export function toggleFoodFavoriteByUpc(upc: string) {
  const code = normalizeUpc(upc);
  if (!code) return;
  const items = readAll();
  const idx = items.findIndex((x) => normalizeUpc(x.upc || "") === code);
  if (idx < 0) return;

  items[idx] = {
    ...items[idx],
    favorite: !items[idx].favorite,
    updatedAt: now(),
  };

  writeAll(items);
}