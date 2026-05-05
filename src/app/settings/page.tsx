"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useGoals } from "@/lib/nutrition-settings";
import { setGoals, type NutritionGoals } from "@/lib/nutrition-goals";

function num(v: string) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export default function SettingsPage() {
  const router = useRouter();
  const supabase = supabaseBrowser();

  const goals = useGoals();
  const [form, setForm] = useState<NutritionGoals>(() => goals);
  const [msg, setMsg] = useState("");

  // Keep form synced if goals update (ex: pulled from cloud)
  useEffect(() => {
    setForm(goals);
  }, [goals]);

  function save() {
    setMsg("");
    setGoals({
      calories: num(String(form.calories ?? 0)),
      protein: num(String(form.protein ?? 0)),
      carbs: num(String(form.carbs ?? 0)),
      fat: num(String(form.fat ?? 0)),
      fiber: num(String(form.fiber ?? 0)),
    });
    setMsg("Saved goals ✅");
  }

  async function signOut() {
    setMsg("");
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <AppShell>
      <header className="space-y-1 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Goals + account</p>
      </header>

      <div className="space-y-4">
        <Card className="rounded-2xl p-4 space-y-4">
          <div className="text-base font-semibold">Nutrition goals</div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Calories</Label>
              <Input
                inputMode="numeric"
                value={String(form.calories ?? 0)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, calories: num(e.target.value) }))
                }
              />
            </div>

            <div className="space-y-1">
              <Label>Protein (g)</Label>
              <Input
                inputMode="numeric"
                value={String(form.protein ?? 0)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, protein: num(e.target.value) }))
                }
              />
            </div>

            <div className="space-y-1">
              <Label>Carbs (g)</Label>
              <Input
                inputMode="numeric"
                value={String(form.carbs ?? 0)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, carbs: num(e.target.value) }))
                }
              />
            </div>

            <div className="space-y-1">
              <Label>Fat (g)</Label>
              <Input
                inputMode="numeric"
                value={String(form.fat ?? 0)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fat: num(e.target.value) }))
                }
              />
            </div>

            <div className="space-y-1">
              <Label>Fiber (g)</Label>
              <Input
                inputMode="numeric"
                value={String(form.fiber ?? 0)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, fiber: num(e.target.value) }))
                }
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Button className="rounded-xl" onClick={save}>
              Save goals
            </Button>
          </div>

          {msg ? <div className="text-sm text-muted-foreground">{msg}</div> : null}
        </Card>

        <Card className="rounded-2xl p-4 space-y-3">
          <div className="text-base font-semibold">Account</div>
          <Button className="rounded-xl" variant="secondary" onClick={signOut}>
            Sign out
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}