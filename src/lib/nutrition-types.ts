export type NutrientKey =
  | "calories"
  | "protein"
  | "carbs"
  | "fat"
  | "fiber"
  // vitamins
  | "vitA"
  | "vitC"
  | "vitD"
  | "vitE"
  | "vitK"
  | "b1"
  | "b2"
  | "b3"
  | "b5"
  | "b6"
  | "b12"
  | "folate"
  // minerals
  | "iron"
  | "calcium"
  | "magnesium"
  | "potassium"
  | "zinc";

export type NutrientAmount = Partial<Record<NutrientKey, number>>;

export type FoodEntry = {
  id: string;
  name: string;
  meal?: "Breakfast" | "Lunch" | "Dinner" | "Snacks";
  source?: "quickadd" | "scan" | "manual";
  createdAt: number; // ms
  date: string; // YYYY-MM-DD local
  // nutrition amounts for THIS entry (already multiplied by serving qty)
  nutrients: NutrientAmount;
  // optional meta
  brand?: string;
  upc?: string;
  note?: string;
};

export type DailyGoals = NutrientAmount;

export const DEFAULT_GOALS: DailyGoals = {
  calories: 2200,
  protein: 140,
  carbs: 250,
  fat: 70,
  fiber: 30,

  // default tracked micros (feel free to change later)
  vitA: 900, // mcg RAE
  vitC: 90,  // mg
  vitD: 20,  // mcg
  b12: 2.4,  // mcg
  folate: 400, // mcg
  iron: 8,   // mg
  calcium: 1000, // mg
  potassium: 3400, // mg
  magnesium: 420, // mg
  zinc: 11,  // mg
};

export const DEFAULT_TRACKED: NutrientKey[] = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "vitA",
  "vitC",
  "vitD",
  "b12",
  "folate",
  "iron",
  "calcium",
  "potassium",
  "magnesium",
  "zinc",
];

export function todayISO(d = new Date()) {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${da}`;
}

export function fmt(n?: number) {
  if (n == null || Number.isNaN(n)) return "0";
  return Math.round(n * 10) / 10;
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now().toString(16)}`;
}
