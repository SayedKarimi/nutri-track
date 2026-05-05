import { QuickAddPreset } from "@/lib/quick-add";

export type MealType = "breakfast" | "lunch" | "dinner" | "snacks";

export type FoodLogItem = {
  id: string;
  name: string;
  meal: MealType;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  createdAt: number;
};

export type DayTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export const defaultGoals: DayTotals = {
  calories: 2200,
  protein: 140,
  carbs: 250,
  fat: 70,
  fiber: 30,
};

export function presetToLogItem(
  preset: QuickAddPreset,
  meal: MealType = "snacks"
): FoodLogItem {
  return {
    id: crypto.randomUUID(),
    name: preset.name,
    meal,
    calories: preset.calories,
    protein: preset.protein ?? 0,
    carbs: preset.carbs ?? 0,
    fat: preset.fat ?? 0,
    fiber: preset.fiber ?? 0,
    createdAt: Date.now(),
  };
}

export function computeTotals(items: FoodLogItem[]): DayTotals {
  return items.reduce(
    (acc, it) => {
      acc.calories += it.calories;
      acc.protein += it.protein;
      acc.carbs += it.carbs;
      acc.fat += it.fat;
      acc.fiber += it.fiber;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

export function pct(current: number, goal: number) {
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((current / goal) * 100)));
}
