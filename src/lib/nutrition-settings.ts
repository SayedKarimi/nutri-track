export type NutritionGoals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  waterOz: number; // hydration goal for later
};

const KEY = "nutriTrack.nutritionGoals.v1";

export function defaultGoals(): NutritionGoals {
  return {
    calories: 2200,
    protein: 140,
    carbs: 250,
    fat: 70,
    fiber: 30,
    waterOz: 100,
  };
}

export function loadGoals(): NutritionGoals {
  if (typeof window === "undefined") return defaultGoals();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultGoals();
    const parsed = JSON.parse(raw) as Partial<NutritionGoals>;
    const d = defaultGoals();
    return {
      calories: num(parsed.calories, d.calories),
      protein: num(parsed.protein, d.protein),
      carbs: num(parsed.carbs, d.carbs),
      fat: num(parsed.fat, d.fat),
      fiber: num(parsed.fiber, d.fiber),
      waterOz: num(parsed.waterOz, d.waterOz),
    };
  } catch {
    return defaultGoals();
  }
}

export function saveGoals(goals: NutritionGoals) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(goals));
}

function num(v: any, fallback: number) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
