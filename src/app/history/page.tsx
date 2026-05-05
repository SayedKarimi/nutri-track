"use client";

import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { useNutritionState } from "@/lib/nutrition-store";
import { todayISO } from "@/lib/nutrition-types";
import { useEffect, useMemo, useState } from "react";

function fmt(n: number) {
  if (!Number.isFinite(n)) return "0";
  return Math.round(n).toString();
}

function isoDaysBack(fromISO: string, daysBack: number) {
  const d = new Date(fromISO + "T00:00:00");
  d.setDate(d.getDate() - daysBack);
  return d.toISOString().slice(0, 10);
}

function weekdayLabel(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short" });
}

export default function HistoryPage() {
  const nut = useNutritionState();

  // hydration-safe
  const [mounted, setMounted] = useState(false);
  const [today, setToday] = useState("");
  useEffect(() => {
    setMounted(true);
    setToday(todayISO());
  }, []);

  const days = useMemo(() => {
    if (!mounted || !today) return [];
    // last 14 days incl today
    const arr: string[] = [];
    for (let i = 0; i < 14; i++) arr.push(isoDaysBack(today, i));
    return arr;
  }, [mounted, today]);

  const rows = useMemo(() => {
    if (!mounted) return [];
    return days.map((d) => {
      const t = nut.totalsForDay(d);
      return {
        date: d,
        weekday: weekdayLabel(d),
        calories: t.calories ?? 0,
        protein: t.protein ?? 0,
        carbs: t.carbs ?? 0,
        fat: t.fat ?? 0,
        fiber: t.fiber ?? 0,
        entries: nut.entriesForDay(d),
      };
    });
  }, [mounted, days, nut.version]);

  const weeklyAvg = useMemo(() => {
    if (!mounted) return null;
    const last7 = rows.slice(0, 7);
    if (last7.length === 0) return null;
    const sum = last7.reduce(
      (acc, r) => {
        acc.calories += r.calories;
        acc.protein += r.protein;
        acc.carbs += r.carbs;
        acc.fat += r.fat;
        acc.fiber += r.fiber;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
    return {
      calories: sum.calories / last7.length,
      protein: sum.protein / last7.length,
      carbs: sum.carbs / last7.length,
      fat: sum.fat / last7.length,
      fiber: sum.fiber / last7.length,
    };
  }, [mounted, rows]);

  const [openDay, setOpenDay] = useState<string | null>(null);

  if (!mounted) return null;

  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="text-sm text-muted-foreground">
          Daily totals + weekly averages
        </p>
      </header>

      {weeklyAvg ? (
        <Card className="rounded-2xl p-4 mb-4">
          <div className="text-sm font-medium">Weekly averages (last 7 days)</div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border px-3 py-2">
              <div className="text-[11px] text-muted-foreground">Calories</div>
              <div className="font-medium">{fmt(weeklyAvg.calories)}</div>
            </div>
            <div className="rounded-xl border px-3 py-2">
              <div className="text-[11px] text-muted-foreground">Protein (g)</div>
              <div className="font-medium">{fmt(weeklyAvg.protein)}</div>
            </div>
            <div className="rounded-xl border px-3 py-2">
              <div className="text-[11px] text-muted-foreground">Carbs (g)</div>
              <div className="font-medium">{fmt(weeklyAvg.carbs)}</div>
            </div>
            <div className="rounded-xl border px-3 py-2">
              <div className="text-[11px] text-muted-foreground">Fat (g)</div>
              <div className="font-medium">{fmt(weeklyAvg.fat)}</div>
            </div>
          </div>
        </Card>
      ) : null}

      <Card className="rounded-2xl p-4">
        <div className="text-sm font-medium mb-3">Last 14 days</div>

        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.date} className="rounded-xl border">
              <button
                type="button"
                className="w-full px-3 py-2 flex items-center justify-between"
                onClick={() => setOpenDay((cur) => (cur === r.date ? null : r.date))}
              >
                <div className="text-left">
                  <div className="text-sm font-medium">
                    {r.weekday} • {r.date}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {fmt(r.calories)} kcal • {fmt(r.protein)}g protein
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {openDay === r.date ? "Hide" : "View"}
                </div>
              </button>

              {openDay === r.date ? (
                <div className="px-3 pb-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div className="rounded-xl border px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Carbs</div>
                      <div className="font-medium">{fmt(r.carbs)}g</div>
                    </div>
                    <div className="rounded-xl border px-3 py-2">
                      <div className="text-[11px] text-muted-foreground">Fat</div>
                      <div className="font-medium">{fmt(r.fat)}g</div>
                    </div>
                  </div>

                  {r.entries.length === 0 ? (
                    <div className="text-sm text-muted-foreground">Nothing logged.</div>
                  ) : (
                    <div className="space-y-2">
                      {r.entries.map((e) => (
                        <div key={e.id} className="rounded-xl border px-3 py-2 flex justify-between">
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">{e.name}</div>
                            <div className="text-[11px] text-muted-foreground">{e.meal}</div>
                          </div>
                          <div className="text-right text-[12px]">
                            <div className="font-medium">{fmt(e.nutrients?.calories ?? 0)} kcal</div>
                            <div className="text-muted-foreground">{fmt(e.nutrients?.protein ?? 0)}g protein</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}