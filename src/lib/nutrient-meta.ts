import { NutrientKey } from "./nutrition-types";

export const NUTRIENT_META: Record<
  NutrientKey,
  { label: string; unit: string; group: "macros" | "vitamins" | "minerals" }
> = {
  calories: { label: "Calories", unit: "kcal", group: "macros" },
  protein: { label: "Protein", unit: "g", group: "macros" },
  carbs: { label: "Carbs", unit: "g", group: "macros" },
  fat: { label: "Fat", unit: "g", group: "macros" },
  fiber: { label: "Fiber", unit: "g", group: "macros" },

  vitA: { label: "Vitamin A", unit: "mcg", group: "vitamins" },
  vitC: { label: "Vitamin C", unit: "mg", group: "vitamins" },
  vitD: { label: "Vitamin D", unit: "mcg", group: "vitamins" },
  vitE: { label: "Vitamin E", unit: "mg", group: "vitamins" },
  vitK: { label: "Vitamin K", unit: "mcg", group: "vitamins" },

  b1: { label: "B1 (Thiamin)", unit: "mg", group: "vitamins" },
  b2: { label: "B2 (Riboflavin)", unit: "mg", group: "vitamins" },
  b3: { label: "B3 (Niacin)", unit: "mg", group: "vitamins" },
  b5: { label: "B5 (Pantothenic)", unit: "mg", group: "vitamins" },
  b6: { label: "B6", unit: "mg", group: "vitamins" },
  b12: { label: "B12", unit: "mcg", group: "vitamins" },
  folate: { label: "Folate", unit: "mcg", group: "vitamins" },

  iron: { label: "Iron", unit: "mg", group: "minerals" },
  calcium: { label: "Calcium", unit: "mg", group: "minerals" },
  magnesium: { label: "Magnesium", unit: "mg", group: "minerals" },
  potassium: { label: "Potassium", unit: "mg", group: "minerals" },
  zinc: { label: "Zinc", unit: "mg", group: "minerals" },
};
