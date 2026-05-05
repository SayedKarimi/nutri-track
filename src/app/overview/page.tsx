"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { QuickAdd } from "@/components/quick-add";
import { useNutritionState } from "@/lib/nutrition-store";
import { useHydrationState } from "@/lib/hydration-store";
import { todayISO } from "@/lib/nutrition-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Meal = "Breakfast" | "Lunch" | "Dinner" | "Snacks";
const MEALS: Meal[] = ["Breakfast", "Lunch", "Dinner", "Snacks"];

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function fmt(n: number) {
  if (!Number.isFinite(n)) return "0";
  return Math.round(n).toString();
}

function pct(value: number, goal: number) {
  if (!goal || goal <= 0) return 0;
  return clamp((value / goal) * 100, 0, 100);
}

function Bar({ percent }: { percent: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-secondary/60 overflow-hidden">
      <div
        className="h-full rounded-full bg-foreground/90"
        style={{ width: `${clamp(percent, 0, 100)}%` }}
      />
    </div>
  );
}

export default function OverviewPage() {
  // ✅ hydration-safe mount gate
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const nut = useNutritionState();
const hyd = useHydrationState();

const date = todayISO();

const waterToday = hyd.get(date);
const waterGoal = hyd.goalMl ?? 3000;

  const totals = nut.totalsForDay(date);
  const entries = nut.entriesForDay(date);
  const goals = nut.goals;

  const cGoal = goals.calories ?? 2200;
  const pGoal = goals.protein ?? 140;
  const cbGoal = goals.carbs ?? 250;
  const fGoal = goals.fat ?? 70;
  const fiGoal = goals.fiber ?? 30;

  // ----------------------------
  // Steps (localStorage-backed)
  // ----------------------------
  const stepsKey = useMemo(() => `nutritrack_steps_today_${date}`, [date]);
  const goalKey = "nutritrack_steps_goal";

  const [stepsToday, setStepsToday] = useState(0);
  const [stepsGoal, setStepsGoal] = useState(8000);
  
  useEffect(() => {
    try {
      const s = Number(localStorage.getItem(stepsKey) ?? "0");
      const g = Number(localStorage.getItem(goalKey) ?? "8000");
      setStepsToday(Number.isFinite(s) ? s : 0);
      setStepsGoal(Number.isFinite(g) ? g : 8000);
    } catch {}
  }, [stepsKey]);

  function updateStepsToday(v: number) {
    const n = Math.max(0, Math.round(v));
    setStepsToday(n);
    try {
      localStorage.setItem(stepsKey, String(n));
    } catch {}
  }

  function updateStepsGoal(v: number) {
    const n = Math.max(1, Math.round(v));
    setStepsGoal(n);
    try {
      localStorage.setItem(goalKey, String(n));
    } catch {}
  }
  // ----------------------------
  // Logged today: Edit/Delete
  // (No updateEntry needed; we replace by delete+add)
  // ----------------------------
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftMeal, setDraftMeal] = useState<Meal>("Breakfast");
  const [draftCalories, setDraftCalories] = useState("0");
  const [draftProtein, setDraftProtein] = useState("0");

  // Keep original nutrients so we don’t zero out carbs/fat/fiber
  const [origCarbs, setOrigCarbs] = useState(0);
  const [origFat, setOrigFat] = useState(0);
  const [origFiber, setOrigFiber] = useState(0);

  // Keep original metadata
  const [origSource, setOrigSource] = useState<"quickadd" | "scan" | "manual">(
    "manual"
  );
  const [origBrand, setOrigBrand] = useState<string | undefined>(undefined);
  const [origUpc, setOrigUpc] = useState<string | undefined>(undefined);
  const [origNote, setOrigNote] = useState<string | undefined>(undefined);

  function startEdit(e: any) {
    setEditingId(e.id);
    setDraftName(e.name ?? "");
    setDraftMeal((e.meal ?? "Breakfast") as Meal);
    setDraftCalories(String(e.nutrients?.calories ?? 0));
    setDraftProtein(String(e.nutrients?.protein ?? 0));

    setOrigCarbs(Number(e.nutrients?.carbs ?? 0));
    setOrigFat(Number(e.nutrients?.fat ?? 0));
    setOrigFiber(Number(e.nutrients?.fiber ?? 0));

    setOrigSource(e.source ?? "manual");
    setOrigBrand(e.brand);
    setOrigUpc(e.upc);
    setOrigNote(e.note);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function saveEdit(id: string) {
    const name = draftName.trim() || "Untitled";
    const calories = Number(draftCalories) || 0;
    const protein = Number(draftProtein) || 0;

    // Replace the entry: delete old, add updated (new id is fine)
    nut.deleteEntry(id);
    nut.addEntry({
      id: undefined as any, // ignored by store (store generates id)
      createdAt: undefined as any, // ignored by store
      name,
      meal: draftMeal,
      source: origSource,
      date,
      nutrients: {
        calories,
        protein,
        carbs: origCarbs,
        fat: origFat,
        fiber: origFiber,
      },
      brand: origBrand,
      upc: origUpc,
      note: origNote,
    } as any);

    setEditingId(null);
  }

  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
        <p className="text-sm text-muted-foreground">
          Quick glance at your nutrition
        </p>
      </header>

      {/* Calories */}
      <Card className="rounded-2xl p-4">
        <div className="flex items-center justify-between text-sm">
          <div className="font-medium">Calories</div>
          <div className="text-muted-foreground">
            {mounted ? fmt(totals.calories) : "—"} / {fmt(cGoal)}
          </div>
        </div>
        <div className="mt-2">
          <Bar percent={pct(mounted ? totals.calories : 0, cGoal)} />
        </div>
      </Card>

      {/* Protein + Fiber */}
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="font-medium">Protein</div>
            <div className="text-muted-foreground">
              {mounted ? fmt(totals.protein) : "—"}g / {fmt(pGoal)}g
            </div>
          </div>
          <div className="mt-2">
            <Bar percent={pct(mounted ? totals.protein : 0, pGoal)} />
          </div>
        </Card>

        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="font-medium">Fiber</div>
            <div className="text-muted-foreground">
              {mounted ? fmt(totals.fiber) : "—"}g / {fmt(fiGoal)}g
            </div>
          </div>
          <div className="mt-2">
            <Bar percent={pct(mounted ? totals.fiber : 0, fiGoal)} />
          </div>
        </Card>
      </div>

      {/* Carbs + Fat */}
      <div className="grid grid-cols-2 gap-3 mt-3">
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="font-medium">Carbs</div>
            <div className="text-muted-foreground">
              {mounted ? fmt(totals.carbs) : "—"}g / {fmt(cbGoal)}g
            </div>
          </div>
          <div className="mt-2">
            <Bar percent={pct(mounted ? totals.carbs : 0, cbGoal)} />
          </div>
        </Card>

        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-sm">
            <div className="font-medium">Fat</div>
            <div className="text-muted-foreground">
              {mounted ? fmt(totals.fat) : "—"}g / {fmt(fGoal)}g
            </div>
          </div>
          <div className="mt-2">
            <Bar percent={pct(mounted ? totals.fat : 0, fGoal)} />
          </div>
        </Card>
      </div>

      {/* Quick add */}
      <div className="mt-4">
        <QuickAdd />
      </div>

      {/* Logged today */}
      <Card className="rounded-2xl p-4 mt-4">
        <div className="text-sm font-medium mb-3">Logged today</div>

        {!mounted ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : entries.length === 0 ? (
          <div className="text-sm text-muted-foreground">Nothing logged yet.</div>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => {
              const kcal = e.nutrients?.calories ?? 0;
              const p = e.nutrients?.protein ?? 0;

              return (
                <div key={e.id} className="space-y-2">
                  <div className="flex items-center justify-between rounded-xl border px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{e.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {e.meal}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right text-[12px]">
                        <div className="font-medium">{fmt(kcal)} kcal</div>
                        <div className="text-muted-foreground">
                          {fmt(p)}g protein
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="rounded-xl"
                          onClick={() => startEdit(e)}
                        >
                          Edit
                        </Button>

                        <Button
                          type="button"
                          variant="secondary"
                          className="rounded-xl"
                          onClick={() => {
                            if (confirm(`Delete "${e.name}"?`)) {
                              nut.deleteEntry(e.id);
                              if (editingId === e.id) setEditingId(null);
                            }
                          }}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>

                  {editingId === e.id ? (
                    <div className="rounded-xl border p-3 space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label>Name</Label>
                          <Input
                            value={draftName}
                            onChange={(ev) => setDraftName(ev.target.value)}
                          />
                        </div>

                        <div className="space-y-1">
                          <Label>Meal</Label>
                          <select
                            className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                            value={draftMeal}
                            onChange={(ev) => setDraftMeal(ev.target.value as Meal)}
                          >
                            {MEALS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <Label>Calories</Label>
                          <Input
                            inputMode="numeric"
                            value={draftCalories}
                            onChange={(ev) => setDraftCalories(ev.target.value)}
                          />
                        </div>

                        <div className="space-y-1">
                          <Label>Protein (g)</Label>
                          <Input
                            inputMode="numeric"
                            value={draftProtein}
                            onChange={(ev) => setDraftProtein(ev.target.value)}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          className="rounded-xl w-full"
                          onClick={cancelEdit}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          className="rounded-xl w-full"
                          onClick={() => saveEdit(e.id)}
                        >
                          Save
                        </Button>
                      </div>

                      <div className="text-[11px] text-muted-foreground">
                        Note: saving replaces the entry (new id).
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {/* Hydration */}
      <Card className="rounded-2xl p-4 mt-4">
        <div className="flex items-center justify-between text-sm">
          <div className="font-medium">Hydration</div>
          <div className="text-muted-foreground">
            {mounted ? fmt(waterToday) : "—"} / {fmt(waterGoal)} ml
          </div>
        </div>

        <div className="mt-2">
          <Bar percent={pct(mounted ? waterToday : 0, waterGoal)} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Today (ml)</div>
            <input
              type="number"
              className="w-full rounded-xl border px-3 py-2 bg-background"
              value={waterToday}
              onChange={(e) => hyd.set(date, Number(e.target.value))}
            />
          </div>

          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Goal (ml)</div>
            <input
              type="number"
              className="w-full rounded-xl border px-3 py-2 bg-background"
              value={waterGoal}
              onChange={(e) => hyd.setGoal(Number(e.target.value))}
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Button type="button" variant="secondary" className="rounded-xl" onClick={() => hyd.add(date, 250)}>
            +250
          </Button>
          <Button type="button" variant="secondary" className="rounded-xl" onClick={() => hyd.add(date, 500)}>
            +500
          </Button>
          <Button type="button" variant="secondary" className="rounded-xl" onClick={() => hyd.add(date, 1000)}>
            +1000
          </Button>
        </div>
      </Card>
      {/* Steps */}
      <Card className="rounded-2xl p-4 mt-4">
        <div className="flex items-center justify-between text-sm">
          <div className="font-medium">Steps</div>
          <div className="text-muted-foreground">
            {mounted ? fmt(stepsToday) : "—"} / {fmt(stepsGoal)}
          </div>
        </div>

        <div className="mt-2">
          <Bar percent={pct(mounted ? stepsToday : 0, stepsGoal)} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Today</div>
            <input
              type="number"
              className="w-full rounded-xl border px-3 py-2 bg-background"
              value={stepsToday}
              onChange={(e) => updateStepsToday(Number(e.target.value))}
            />
          </div>

          <div>
            <div className="text-[11px] text-muted-foreground mb-1">Goal</div>
            <input
              type="number"
              className="w-full rounded-xl border px-3 py-2 bg-background"
              value={stepsGoal}
              onChange={(e) => updateStepsGoal(Number(e.target.value))}
            />
          </div>
        </div>
      </Card>
    </AppShell>
  );
}