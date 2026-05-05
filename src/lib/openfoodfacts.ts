"use client";

import { normalizeUpc, type FoodItem } from "@/lib/food-store";

type OffProduct = any;

function num(x: any) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function pickKcal(p: OffProduct) {
  const n = p?.nutriments || {};
  const kcal =
    n["energy-kcal_serving"] ??
    n["energy-kcal_100g"] ??
    n["energy-kcal"] ??
    null;

  if (kcal != null) return num(kcal);

  const kj =
    n["energy-kj_serving"] ??
    n["energy-kj_100g"] ??
    n["energy-kj"] ??
    n["energy"] ??
    null;

  if (kj != null) return Math.round(num(kj) / 4.184);
  return 0;
}

function offToFoodItem(product: OffProduct, upcHint?: string): FoodItem {
  const n = product?.nutriments || {};
  const upc = normalizeUpc(upcHint || product?.code || product?._id || "") || "";

  const name =
    product?.product_name ||
    product?.product_name_en ||
    product?.generic_name ||
    "Unknown item";

  const brand =
    (typeof product?.brands === "string" && product.brands.split(",")[0]?.trim()) ||
    undefined;

  const servingLabel =
    product?.serving_size ||
    product?.quantity ||
    "1 serving";

  return {
    id: `off_${upc || Math.random().toString(36).slice(2)}`,
    upc: upc || undefined,
    name: String(name).trim(),
    brand,
    servingLabel,
    macros: {
      calories: pickKcal(product),
      protein: num(n["proteins_serving"] ?? n["proteins_100g"]),
      carbs: num(n["carbohydrates_serving"] ?? n["carbohydrates_100g"]),
      fat: num(n["fat_serving"] ?? n["fat_100g"]),
      fiber: num(n["fiber_serving"] ?? n["fiber_100g"]),
    },
  } as any;
}

export async function offLookupUpc(upcRaw: string): Promise<FoodItem | null> {
  const upc = normalizeUpc(upcRaw);
  if (!upc) return null;

  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(upc)}.json`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return null;

  const json = await res.json();
  if (!json || json.status !== 1 || !json.product) return null;

  return offToFoodItem(json.product, upc);
}

export async function offSearchText(q: string): Promise<FoodItem[]> {
  const query = q.trim();
  if (!query) return [];

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=20`;

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return [];

  const json = await res.json();
  const products: OffProduct[] = Array.isArray(json?.products) ? json.products : [];

  return products.map((p) => offToFoodItem(p, p?.code));
}
