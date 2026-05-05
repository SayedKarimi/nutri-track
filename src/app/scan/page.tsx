"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createQuickAdd } from "@/lib/quick-add";
import { Label } from "@/components/ui/label";
import {
  findFoodByUpc,
  normalizeUpc,
  upsertFood,
  listFoods,
  deleteFoodByUpc,
  type FoodItem,
} from "@/lib/food-store";
import { useNutritionState } from "@/lib/nutrition-store";
import { todayISO } from "@/lib/nutrition-types";
import { useToast } from "@/components/toast/use-toast";
import { offLookupUpc, offSearchText } from "@/lib/openfoodfacts";

type ScanStatus =
  | { state: "idle" }
  | { state: "starting" }
  | { state: "running" }
  | { state: "error"; message: string };

type ConfirmDraft = {
  upc?: string;
  name: string;
  brand?: string;
  servingLabel: string;
  meal: "Breakfast" | "Lunch" | "Dinner" | "Snacks";
  servings: number; // multiplier
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

const MEALS: ConfirmDraft["meal"][] = ["Breakfast", "Lunch", "Dinner", "Snacks"];

function num(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export default function ScanPage() {
  // hydration-safe (prevents random “works after refresh” issues)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const toast = useToast();
  // Save local foods -> Quick Adds
  const [qaPickForUpc, setQaPickForUpc] = useState<string | null>(null);
  const [qaMeal, setQaMeal] = useState<ConfirmDraft["meal"]>("Snacks");

  function saveFoodAsQuickAdd(food: FoodItem, meal: ConfirmDraft["meal"]) {
    createQuickAdd({
      name: food.name,
      meal,
      calories: num(food.macros?.calories),
      protein: num(food.macros?.protein),
      carbs: num(food.macros?.carbs),
      fat: num(food.macros?.fat),
      fiber: num(food.macros?.fiber),
    });

    toast.show({ title: "Saved", message: `Quick Add preset → ${meal}` });
    setQaPickForUpc(null);
  }
  const nut = useNutritionState();
  const date = todayISO();

  // Camera scanner refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [status, setStatus] = useState<ScanStatus>({ state: "idle" });
  const [lastCode, setLastCode] = useState<string>("");
  const [manualUpc, setManualUpc] = useState<string>("");

  const [foundFood, setFoundFood] = useState<FoodItem | null>(null);
  const [unknownUpc, setUnknownUpc] = useState<string>("");

  // Remote (Open Food Facts) match
  const [remoteFood, setRemoteFood] = useState<FoodItem | null>(null);
  const [remoteErr, setRemoteErr] = useState<string>("");

  // Create food form (only when unknown)
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [servingLabel, setServingLabel] = useState("1 serving");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");

  // confirmation
  const [confirm, setConfirm] = useState<ConfirmDraft | null>(null);

  // “My foods” (local) quick list
  const library = useMemo(() => listFoods().slice(0, 12), [foundFood, lastCode, mounted]);

  // Open Food Facts text search
  const [q, setQ] = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<FoodItem[]>([]);
  const [searchErr, setSearchErr] = useState("");

  // Local food edit
  const [editFood, setEditFood] = useState<FoodItem | null>(null);

  useEffect(() => {
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
    }
    streamRef.current = null;

    setStatus({ state: "idle" });
  }

  async function startCamera() {
    try {
      setStatus({ state: "starting" });

      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus({ state: "error", message: "Camera not supported in this browser." });
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const BarcodeDetectorCtor = (window as any).BarcodeDetector as
        | undefined
        | (new (opts: { formats: string[] }) => {
            detect: (video: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          });

      if (!BarcodeDetectorCtor) {
        setStatus({
          state: "error",
          message: "BarcodeDetector not available here. Manual UPC entry still works.",
        });
        return;
      }

      const detector = new BarcodeDetectorCtor({
        formats: ["ean_13", "ean_8", "upc_a", "upc_e"],
      });

      setStatus({ state: "running" });

      const loop = async () => {
        try {
          if (!videoRef.current) return;
          const codes = await detector.detect(videoRef.current);
          if (codes && codes[0]?.rawValue) {
            const code = normalizeUpc(codes[0].rawValue);
            if (code && code !== lastCode) {
              setLastCode(code);
              handleUpc(code);
              try {
                navigator.vibrate?.(20);
              } catch {}
            }
          }
        } catch {}
        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
    } catch (e: any) {
      setStatus({ state: "error", message: e?.message ?? "Failed to start camera." });
    }
  }

  async function handleUpc(upc: string) {
    const code = normalizeUpc(upc);
    if (!code) return;

    setConfirm(null);
    setRemoteFood(null);
    setRemoteErr("");

    // 1) Local library first
    const local = findFoodByUpc(code);
    if (local) {
      setFoundFood(local);
      setUnknownUpc("");
      setManualUpc(code);
      setConfirm(foodToDraft(local));
      return;
    }

    // 2) Try Open Food Facts
    setFoundFood(null);
    setUnknownUpc(code);
    setManualUpc(code);

    try {
      const off = await offLookupUpc(code);
      if (off) {
        setRemoteFood(off);
        // Optional: jump straight to confirm (but still let you Save first)
        setConfirm(foodToDraft(off));
      } else {
        setRemoteErr("Not found in database. You can create it once and it’ll save forever.");
        resetCreateForm();
      }
    } catch (e: any) {
      setRemoteErr(e?.message ?? "Database lookup failed.");
      resetCreateForm();
    }
  }

  function resetCreateForm() {
    setName("");
    setBrand("");
    setServingLabel("1 serving");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setFiber("");
  }

  function manualLookup() {
    const code = normalizeUpc(manualUpc);
    if (!code) return;
    handleUpc(code);
  }

  function foodToDraft(food: FoodItem): ConfirmDraft {
    return {
      upc: food.upc,
      name: food.name,
      brand: food.brand,
      servingLabel: food.servingLabel || "1 serving",
      meal: "Snacks",
      servings: 1,
      calories: num(food.macros?.calories),
      protein: num(food.macros?.protein),
      carbs: num(food.macros?.carbs),
      fat: num(food.macros?.fat),
      fiber: num(food.macros?.fiber),
    };
  }

  function saveFoodToMyLibrary(item: FoodItem) {
    const code = item.upc ? normalizeUpc(item.upc) : "";
    upsertFood({
      upc: code || undefined,
      name: item.name,
      brand: item.brand,
      servingLabel: item.servingLabel || "1 serving",
      macros: {
        calories: num(item.macros?.calories),
        protein: num(item.macros?.protein),
        carbs: num(item.macros?.carbs),
        fat: num(item.macros?.fat),
        fiber: num(item.macros?.fiber),
      },
    });
    toast.show({ title: "Saved", message: "Added to My Foods for future scans." });
  }

  function createFoodAndConfirm() {
    const code = normalizeUpc(unknownUpc || manualUpc);
    if (!code) return alert("No UPC code to save.");

    const cals = num(calories);
    const p = num(protein);
    const cb = num(carbs);
    const f = num(fat);
    const fi = num(fiber);

    if (!name.trim()) return alert("Enter a food name.");
    if (!Number.isFinite(cals) || cals <= 0) return alert("Calories must be > 0.");

    upsertFood({
      upc: code,
      name: name.trim(),
      brand: brand.trim() || undefined,
      servingLabel: servingLabel.trim() || "1 serving",
      macros: { calories: cals, protein: p, carbs: cb, fat: f, fiber: fi },
    });

    const saved = findFoodByUpc(code);
    if (!saved) return;

    setFoundFood(saved);
    setUnknownUpc("");
    setManualUpc(code);

    setConfirm(foodToDraft(saved));
    toast.show({ title: "Saved", message: "Saved to My Foods." });
  }

  function confirmAdd() {
    if (!confirm) return;

    const mult = Math.max(0.25, Math.min(50, num(confirm.servings)));
    const nutrients = {
      calories: confirm.calories * mult,
      protein: confirm.protein * mult,
      carbs: confirm.carbs * mult,
      fat: confirm.fat * mult,
      fiber: confirm.fiber * mult,
    };

    nut.addEntry({
      name: confirm.name,
      meal: confirm.meal,
      source: confirm.upc ? "scan" : "manual",
      date,
      nutrients,
      brand: confirm.brand,
      upc: confirm.upc,
      note: `${mult} × ${confirm.servingLabel}`,
    });

    setConfirm(null);
    toast.show({ title: "Added", message: `${confirm.name} → ${confirm.meal}` });
    try {
      navigator.vibrate?.(15);
    } catch {}
  }

  async function doSearch() {
    setSearchErr("");
    setSearchResults([]);
    const query = q.trim();
    if (!query) return;

    setSearchLoading(true);
    try {
      const res = await offSearchText(query);
      setSearchResults(res);
      if (res.length === 0) setSearchErr("No results. Try another search.");
    } catch (e: any) {
      setSearchErr(e?.message ?? "Search failed.");
    } finally {
      setSearchLoading(false);
    }
  }

  function startEditLocal(f: FoodItem) {
    setEditFood({ ...f, macros: { ...f.macros } });
  }

    function saveEditLocal() {
    if (!editFood) return;
    if (!editFood.name?.trim()) return alert("Name required.");

    const upc = editFood.upc ? normalizeUpc(editFood.upc) : "";
    if (!upc) return alert("This item has no UPC, so it can’t be edited reliably yet.");

    upsertFood({
      upc,
      name: editFood.name.trim(),
      brand: editFood.brand?.trim() || undefined,
      servingLabel: editFood.servingLabel?.trim() || "1 serving",
      macros: {
        calories: num(editFood.macros?.calories),
        protein: num(editFood.macros?.protein),
        carbs: num(editFood.macros?.carbs),
        fat: num(editFood.macros?.fat),
        fiber: num(editFood.macros?.fiber),
      },
    });

    toast.show({ title: "Updated", message: "My Foods item updated." });
    setEditFood(null);
  }
    
 function removeLocal(upc: string) {
  const code = normalizeUpc(upc);
  if (!code) return;

  deleteFoodByUpc(code);
  toast.show({ title: "Deleted", message: "Removed from My Foods." });

  if (editFood?.upc === upc) setEditFood(null);
}

  if (!mounted) return null;

  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Scan</h1>
        <p className="text-sm text-muted-foreground">
          Scan / enter UPC → database + My Foods → confirm → add to today
        </p>
      </header>

      {/* Camera */}
      <Card className="rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-medium">Camera scanner</div>
          {status.state === "running" ? (
            <Button variant="secondary" className="rounded-xl" onClick={stopCamera}>
              Stop
            </Button>
          ) : (
            <Button className="rounded-xl" onClick={startCamera}>
              Start
            </Button>
          )}
        </div>

        <div className="rounded-2xl border overflow-hidden">
          <video ref={videoRef} className="w-full aspect-video bg-black" playsInline muted />
        </div>

        {status.state === "error" ? (
          <div className="text-xs text-destructive">{status.message}</div>
        ) : (
          <div className="text-xs text-muted-foreground">
            Tip: barcode scanning works best on your phone browser.
          </div>
        )}

        <div className="text-xs">
          <span className="text-muted-foreground">Last code:</span>{" "}
          <span className="font-medium">{lastCode || "—"}</span>
        </div>
      </Card>

      {/* Manual */}
      <Card className="rounded-2xl p-4 mt-4 space-y-3">
        <div className="text-sm font-medium">Manual UPC</div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Input value={manualUpc} onChange={(e) => setManualUpc(e.target.value)} placeholder="Type UPC / EAN…" />
          <Button className="rounded-xl" onClick={manualLookup}>
            Find
          </Button>
        </div>
      </Card>

      {/* CONFIRM */}
      {confirm ? (
        <Card className="rounded-2xl p-4 mt-4 space-y-4">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">Confirm</div>
            <div className="text-[11px] text-muted-foreground">
              {confirm.upc ? `UPC ${confirm.upc}` : "Manual"} • {confirm.servingLabel}
            </div>
          </div>

          {remoteFood && confirm.upc ? (
            <Button variant="secondary" className="rounded-xl" onClick={() => saveFoodToMyLibrary(remoteFood)}>
              Save to My Foods
            </Button>
          ) : null}

          <div className="space-y-1">
            <Label>Food name</Label>
            <Input value={confirm.name} onChange={(e) => setConfirm({ ...confirm, name: e.target.value })} />
          </div>

          <div className="space-y-1">
            <Label>Meal</Label>
            <div className="grid grid-cols-4 gap-2">
              {MEALS.map((m) => (
                <Button
                  key={m}
                  type="button"
                  variant={confirm.meal === m ? "default" : "secondary"}
                  className="rounded-xl"
                  onClick={() => setConfirm({ ...confirm, meal: m })}
                >
                  {m}
                </Button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Servings</Label>
              <Input
                value={String(confirm.servings)}
                onChange={(e) => setConfirm({ ...confirm, servings: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>

            <div className="space-y-1">
              <Label>Serving label</Label>
              <Input
                value={confirm.servingLabel}
                onChange={(e) => setConfirm({ ...confirm, servingLabel: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Calories</Label>
              <Input
                value={String(confirm.calories)}
                onChange={(e) => setConfirm({ ...confirm, calories: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Fiber (g)</Label>
              <Input
                value={String(confirm.fiber)}
                onChange={(e) => setConfirm({ ...confirm, fiber: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Protein (g)</Label>
              <Input
                value={String(confirm.protein)}
                onChange={(e) => setConfirm({ ...confirm, protein: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Carbs (g)</Label>
              <Input
                value={String(confirm.carbs)}
                onChange={(e) => setConfirm({ ...confirm, carbs: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Fat (g)</Label>
              <Input
                value={String(confirm.fat)}
                onChange={(e) => setConfirm({ ...confirm, fat: num(e.target.value) })}
                inputMode="decimal"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="rounded-xl w-full" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button type="button" className="rounded-xl w-full" onClick={confirmAdd}>
              Add to Today
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Unknown -> if DB failed, create */}
      {!confirm && unknownUpc ? (
        <Card className="rounded-2xl p-4 mt-4 space-y-3">
          <div className="space-y-0.5">
            <div className="text-sm font-medium">If not found — create once</div>
            <div className="text-[11px] text-muted-foreground">UPC {unknownUpc}</div>
          </div>

          {remoteErr ? <div className="text-xs text-muted-foreground">{remoteErr}</div> : null}

          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Salted cashews" />
          </div>

          <div className="space-y-1">
            <Label>Brand (optional)</Label>
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g., Kirkland" />
          </div>

          <div className="space-y-1">
            <Label>Serving label</Label>
            <Input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} placeholder="1 serving (40g)" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Calories</Label>
              <Input value={calories} onChange={(e) => setCalories(e.target.value)} inputMode="decimal" placeholder="160" />
            </div>
            <div className="space-y-1">
              <Label>Fiber (g)</Label>
              <Input value={fiber} onChange={(e) => setFiber(e.target.value)} inputMode="decimal" placeholder="2" />
            </div>
            <div className="space-y-1">
              <Label>Protein (g)</Label>
              <Input value={protein} onChange={(e) => setProtein(e.target.value)} inputMode="decimal" placeholder="5" />
            </div>
            <div className="space-y-1">
              <Label>Carbs (g)</Label>
              <Input value={carbs} onChange={(e) => setCarbs(e.target.value)} inputMode="decimal" placeholder="8" />
            </div>
            <div className="space-y-1">
              <Label>Fat (g)</Label>
              <Input value={fat} onChange={(e) => setFat(e.target.value)} inputMode="decimal" placeholder="13" />
            </div>
          </div>

          <Button className="rounded-xl w-full" onClick={createFoodAndConfirm}>
            Save + Continue
          </Button>
        </Card>
      ) : null}

      {/* Database search by name (Open Food Facts) */}
      <Card className="rounded-2xl p-4 mt-4 space-y-3">
        <div className="text-sm font-medium">Search database (name)</div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='e.g., "cheerios"' />
          <Button className="rounded-xl" onClick={doSearch} disabled={searchLoading}>
            Search
          </Button>
        </div>

        {searchErr ? <div className="text-xs text-destructive">{searchErr}</div> : null}
        {searchLoading ? <div className="text-sm text-muted-foreground">Loading…</div> : null}

        {searchResults.length ? (
          <div className="space-y-2">
            {searchResults.map((r) => (
              <div key={r.id} className="rounded-xl border p-3">
                <div className="text-sm font-medium">{r.name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {r.brand ? `${r.brand} • ` : ""}
                  {r.upc ? `UPC ${r.upc} • ` : ""}
                  {r.servingLabel}
                </div>
                <div className="mt-2 text-[12px] text-muted-foreground">
                  {num(r.macros?.calories)} kcal • P {num(r.macros?.protein)} • C {num(r.macros?.carbs)} • F {num(r.macros?.fat)} • Fi {num(r.macros?.fiber)}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button className="rounded-xl" variant="secondary" onClick={() => setConfirm(foodToDraft(r))}>
                    Confirm
                  </Button>
                  <Button className="rounded-xl" onClick={() => saveFoodToMyLibrary(r)}>
                    Save
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Card>

      {/* My Foods (local) */}
      <Card className="rounded-2xl p-4 mt-4 space-y-3">
        <div className="text-sm font-medium">My Foods (local)</div>

        {library.length === 0 ? (
          <div className="text-sm text-muted-foreground">No saved foods yet.</div>
        ) : (
          <div className="space-y-2">
            {library.map((f) => (
              <div key={f.id} className="rounded-xl border p-3">
                <button
                  onClick={() => setConfirm(foodToDraft(f))}
                  className="w-full text-left"
                  type="button"
                >
                  <div className="text-sm font-medium">{f.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {f.upc ? `UPC ${f.upc} • ` : ""}
                    {num(f.macros?.calories)} kcal • {f.servingLabel}
                  </div>
                </button>
<Button
  type="button"
  variant="secondary"
  className="rounded-xl"
  onClick={() => {
    setQaPickForUpc(f.upc ?? null);
    setQaMeal("Snacks");
  }}
>
  Quick Add
</Button>
{qaPickForUpc && f.upc === qaPickForUpc ? (
  <div className="mt-3 rounded-xl border p-3 space-y-3">
    <div className="text-sm font-medium">Save as Quick Add</div>

    <div className="grid grid-cols-4 gap-2">
      {MEALS.map((m) => (
        <Button
          key={m}
          type="button"
          variant={qaMeal === m ? "default" : "secondary"}
          className="rounded-xl"
          onClick={() => setQaMeal(m)}
        >
          {m}
        </Button>
      ))}
    </div>

    <div className="grid grid-cols-2 gap-2">
      <Button
        type="button"
        variant="secondary"
        className="rounded-xl w-full"
        onClick={() => setQaPickForUpc(null)}
      >
        Cancel
      </Button>

      <Button
        type="button"
        className="rounded-xl w-full"
        onClick={() => saveFoodAsQuickAdd(f, qaMeal)}
      >
        Save preset
      </Button>
    </div>
  </div>
) : null}
                <div className="mt-2 flex gap-2">
                  <Button type="button" variant="secondary" className="rounded-xl" onClick={() => startEditLocal(f)}>
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="rounded-xl"
                    onClick={() => {
if (f.upc) removeLocal(f.upc);                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Edit local food */}
      {editFood ? (
        <Card className="rounded-2xl p-4 mt-4 space-y-3">
          <div className="text-sm font-medium">Edit My Food</div>

          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={editFood.name} onChange={(e) => setEditFood({ ...editFood, name: e.target.value })} />
          </div>

          <div className="space-y-1">
            <Label>Brand</Label>
            <Input value={editFood.brand || ""} onChange={(e) => setEditFood({ ...editFood, brand: e.target.value })} />
          </div>

          <div className="space-y-1">
            <Label>Serving label</Label>
            <Input
              value={editFood.servingLabel || ""}
              onChange={(e) => setEditFood({ ...editFood, servingLabel: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Calories</Label>
              <Input
                value={String(num(editFood.macros?.calories))}
                onChange={(e) => setEditFood({ ...editFood, macros: { ...editFood.macros, calories: num(e.target.value) } })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Fiber</Label>
              <Input
                value={String(num(editFood.macros?.fiber))}
                onChange={(e) => setEditFood({ ...editFood, macros: { ...editFood.macros, fiber: num(e.target.value) } })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Protein</Label>
              <Input
                value={String(num(editFood.macros?.protein))}
                onChange={(e) => setEditFood({ ...editFood, macros: { ...editFood.macros, protein: num(e.target.value) } })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Carbs</Label>
              <Input
                value={String(num(editFood.macros?.carbs))}
                onChange={(e) => setEditFood({ ...editFood, macros: { ...editFood.macros, carbs: num(e.target.value) } })}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-1">
              <Label>Fat</Label>
              <Input
                value={String(num(editFood.macros?.fat))}
                onChange={(e) => setEditFood({ ...editFood, macros: { ...editFood.macros, fat: num(e.target.value) } })}
                inputMode="decimal"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" className="rounded-xl w-full" onClick={() => setEditFood(null)}>
              Cancel
            </Button>
            <Button type="button" className="rounded-xl w-full" onClick={saveEditLocal}>
              Save
            </Button>
          </div>
        </Card>
      ) : null}
    </AppShell>
  );
}
