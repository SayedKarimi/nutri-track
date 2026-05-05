"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { createQuickAdd, type Meal } from "@/lib/quick-add";

function num(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const MEALS: Meal[] = ["Breakfast", "Lunch", "Dinner", "Snacks"];

export function CreateQuickAdd({
  onCreated,
}: {
  onCreated?: () => void;
}) {
  const [name, setName] = useState("");
  const [meal, setMeal] = useState<Meal>("Snacks");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");

  function submit() {
    if (!name.trim()) return alert("Give the preset a name.");
    const cals = num(calories);
    if (cals <= 0) return alert("Calories must be > 0.");

    createQuickAdd({
      name: name.trim(),
      meal,
      calories: cals,
      protein: num(protein),
      carbs: num(carbs),
      fat: num(fat),
      fiber: num(fiber),
    });

    setName("");
    setMeal("Snacks");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setFiber("");

    onCreated?.();
  }

  return (
    <Card className="rounded-2xl p-4 space-y-3">
      <div className="text-sm font-medium">Create preset</div>

      <div className="space-y-1">
        <Label>Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Protein shake" />
      </div>

      <div className="space-y-1">
        <Label>Meal category</Label>
        <div className="grid grid-cols-4 gap-2">
          {MEALS.map((m) => (
            <Button
              key={m}
              type="button"
              variant={meal === m ? "default" : "secondary"}
              className="rounded-xl"
              onClick={() => setMeal(m)}
            >
              {m}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label>Calories</Label>
          <Input value={calories} onChange={(e) => setCalories(e.target.value)} inputMode="decimal" placeholder="250" />
        </div>
        <div className="space-y-1">
          <Label>Fiber (g)</Label>
          <Input value={fiber} onChange={(e) => setFiber(e.target.value)} inputMode="decimal" placeholder="3" />
        </div>
        <div className="space-y-1">
          <Label>Protein (g)</Label>
          <Input value={protein} onChange={(e) => setProtein(e.target.value)} inputMode="decimal" placeholder="30" />
        </div>
        <div className="space-y-1">
          <Label>Carbs (g)</Label>
          <Input value={carbs} onChange={(e) => setCarbs(e.target.value)} inputMode="decimal" placeholder="10" />
        </div>
        <div className="space-y-1">
          <Label>Fat (g)</Label>
          <Input value={fat} onChange={(e) => setFat(e.target.value)} inputMode="decimal" placeholder="6" />
        </div>
      </div>

      <Button className="rounded-xl w-full" onClick={submit}>
        Save preset
      </Button>
    </Card>
  );
}
