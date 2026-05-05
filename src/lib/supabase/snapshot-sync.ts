"use client";

import { supabaseBrowser } from "@/lib/supabase/client";

type Snapshot = Record<string, string>;

function shouldSkipKey(k: string) {
  // Do NOT sync Supabase auth/session keys
  if (k.startsWith("sb-")) return true;
  if (k.toLowerCase().includes("supabase")) return true;
  return false;
}

export function buildLocalSnapshot(): Snapshot {
  const out: Snapshot = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (shouldSkipKey(k)) continue;

    const v = localStorage.getItem(k);
    if (v === null) continue;
    out[k] = v;
  }
  return out;
}

export function applySnapshotToLocal(snapshot: Snapshot) {
  // Overwrite keys included in snapshot
  Object.entries(snapshot).forEach(([k, v]) => {
    if (shouldSkipKey(k)) return;
    localStorage.setItem(k, v);
  });
}

export async function syncToCloud(): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    const supabase = supabaseBrowser();
    const { data: userData, error: uErr } = await supabase.auth.getUser();
    if (uErr) return { ok: false, reason: uErr.message };
    if (!userData.user) return { ok: false, reason: "Not signed in." };

    const snapshot = buildLocalSnapshot();

    const { error } = await supabase
      .from("user_snapshots")
      .upsert(
        {
          user_id: userData.user.id,
          snapshot,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (error) return { ok: false, reason: error.message };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, reason: e?.message ?? String(e) };
  }
}

export async function syncFromCloud(): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    const supabase = supabaseBrowser();
    const { data: userData, error: uErr } = await supabase.auth.getUser();
    if (uErr) return { ok: false, reason: uErr.message };
    if (!userData.user) return { ok: false, reason: "Not signed in." };

    const { data, error } = await supabase
      .from("user_snapshots")
      .select("snapshot")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    if (error) return { ok: false, reason: error.message };
    if (!data?.snapshot) return { ok: true };

    applySnapshotToLocal(data.snapshot as Record<string, string>);
    return { ok: true };
  } catch (e: any) {
    return { ok: false, reason: e?.message ?? String(e) };
  }
}