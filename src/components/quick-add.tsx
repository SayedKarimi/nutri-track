"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateQuickAdd } from "@/components/create-quickadd";
import {
  deleteQuickAdd,
  updateQuickAdd,
  listQuickAddsByMealSorted,
  toggleQuickAddFavorite,
  type Meal,
  type QuickAddPreset,
  type QuickAddSort,
} from "@/lib/quick-add";
import { useNutritionState } from "@/lib/nutrition-store";
import { todayISO } from "@/lib/nutrition-types";
import { useToast } from "@/components/toast/toast";

const MEALS: Meal[] = ["Breakfast", "Lunch", "Dinner", "Snacks"];

function num(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function QuickAdd() {
  const toast = useToast();
  const nut = useNutritionState();
  const date = todayISO();

  // hydration-safe gate (prevents weird "refresh fixes it" issues)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [selectedMeal, setSelectedMeal] = useState<Meal>("Breakfast");
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [edit, setEdit] = useState<QuickAddPreset | null>(null);

  const [sort, setSort] = useState<QuickAddSort>("recent");
  const [favOnly, setFavOnly] = useState(false);

  // read presets after mount
  const presets = useMemo(() => {
    if (!mounted) return [];
    return listQuickAddsByMealSorted(selectedMeal, sort, favOnly);
  }, [mounted, selectedMeal, sort, favOnly, refreshKey]);

  const presetsCountLabel = !mounted ? "—" : `${presets.length} presets`;

  function addPreset(p: QuickAddPreset) {
    nut.addEntry({
      name: p.name,
      meal: selectedMeal,
      source: "quickadd",
      date,
      nutrients: {
        calories: p.calories,
        protein: p.protein,
        carbs: p.carbs,
        fat: p.fat,
        fiber: p.fiber,
      },
      note: "Quick add preset",
    });

    toast.show({ title: "Added", message: `${p.name} → ${selectedMeal}` });
  }

  function removePreset(id: string) {
    deleteQuickAdd(id);
    setRefreshKey((k) => k + 1);
    toast.show({ title: "Deleted", message: "Preset removed." });
  }

  function startEdit(p: QuickAddPreset) {
    setEdit({ ...p });
    setShowCreate(false);
  }

  function saveEdit() {
    if (!edit) return;
    if (!edit.name.trim()) return alert("Name is required.");
    if (num(edit.calories) <= 0) return alert("Calories must be > 0.");

    updateQuickAdd(edit.id, {
      name: edit.name.trim(),
      meal: edit.meal,
      calories: num(edit.calories),
      protein: num(edit.protein),
      carbs: num(edit.carbs),
      fat: num(edit.fat),
      fiber: num(edit.fiber),
    });

    const moved = edit.meal !== selectedMeal;

    setEdit(null);
    setRefreshKey((k) => k + 1);

    toast.show({ title: "Saved", message: moved ? "Updated + moved." : "Updated." });
  }

  return (
    <div className="space-y-4">
      {/* 1) Choose meal */}
      <Card className="rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Choose meal</div>
          <div className="text-xs text-muted-foreground">{presetsCountLabel}</div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {MEALS.map((m) => (
            <Button
              key={m}
              type="button"
              variant={selectedMeal === m ? "default" : "secondary"}
              className="rounded-xl"
              onClick={() => {
                setSelectedMeal(m);
                setEdit(null);
              }}
            >
              {m}
            </Button>
          ))}
        </div>
      </Card>

      {/* 2) Presets list */}
      <Card className="rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-medium">{selectedMeal} presets</div>

          <Button
            type="button"
            className="rounded-xl"
            variant={showCreate ? "secondary" : "default"}
            onClick={() => {
              setShowCreate((s) => !s);
              setEdit(null);
            }}
          >
            {showCreate ? "Close" : "Create preset"}
          </Button>
        </div>

        {/* Sort + Favorites row */}
        <div className="flex items-center gap-2">
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={sort}
            onChange={(e) => setSort(e.target.value as QuickAddSort)}
          >
            <option value="recent">Recent</option>
            <option value="calories_asc">Calories ↑</option>
            <option value="calories_desc">Calories ↓</option>
            <option value="protein_asc">Protein ↑</option>
            <option value="protein_desc">Protein ↓</option>
          </select>

          <Button
            type="button"
            variant={favOnly ? "default" : "secondary"}
            className="rounded-xl"
            onClick={() => setFavOnly((x) => !x)}
          >
            Favorites
          </Button>
        </div>

        {!mounted ? (
          <div className="text-sm text-muted-foreground">Loading…</div>
        ) : presets.length === 0 ? (
          <div className="text-sm text-muted-foreground">No presets for {selectedMeal}.</div>
        ) : (
          <div className="space-y-2">
            {presets.map((p) => (
              <div key={p.id} className="rounded-xl border p-3">
                <button type="button" onClick={() => addPreset(p)} className="w-full text-left">
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {p.calories} kcal • P {p.protein} • C {p.carbs} • F {p.fat} • Fi {p.fiber}
                  </div>
                </button>

                <div className="mt-2 flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="rounded-xl"
                    onClick={() => {
                      toggleQuickAddFavorite(p.id);
                      setRefreshKey((k) => k + 1);
                    }}
                    title="Favorite"
                  >
                    {p.favorite ? "★" : "☆"}
                  </Button>

                  <Button type="button" variant="secondary" className="rounded-xl" onClick={() => startEdit(p)}>
                    Edit
                  </Button>

                  <Button type="button" variant="secondary" className="rounded-xl" onClick={() => removePreset(p.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 3) Create preset */}
      {showCreate ? (
        <CreateQuickAdd
          onCreated={() => {
            setRefreshKey((k) => k + 1);
            setShowCreate(false);
          }}
        />
      ) : null}

      {/* Edit preset panel */}
      {edit ? (
        <Card className="rounded-2xl p-4 space-y-3">
          <div className="text-sm font-medium">Edit preset</div>

          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          </div>

          <div className="space-y-1">
            <Label>Meal category</Label>
            <div className="grid grid-cols-4 gap-2">
              {MEALS.map((m) => (
                <Button
                  key={m}
                  type="button"
                  variant={edit.meal === m ? "default" : "secondary"}
                  className="rounded-xl"
                  onClick={() => setEdit({ ...edit, meal: m })}
                >
                  {m}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumField label="Calories" value={edit.calories} onChange={(v) => setEdit({ ...edit, calories: v })} />
            <NumField label="Fiber (g)" value={edit.fiber} onChange={(v) => setEdit({ ...edit, fiber: v })} />
            <NumField label="Protein (g)" value={edit.protein} onChange={(v) => setEdit({ ...edit, protein: v })} />
            <NumField label="Carbs (g)" value={edit.carbs} onChange={(v) => setEdit({ ...edit, carbs: v })} />
            <NumField label="Fat (g)" value={edit.fat} onChange={(v) => setEdit({ ...edit, fat: v })} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="rounded-xl w-full" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button type="button" className="rounded-xl w-full" onClick={saveEdit}>
              Save changes
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function NumField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input value={String(value)} onChange={(e) => onChange(num(e.target.value))} inputMode="decimal" />
    </div>
  );
}