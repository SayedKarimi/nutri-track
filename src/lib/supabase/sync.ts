"use client";

import { supabaseBrowser } from "@/lib/supabase/client";

type AnyObj = Record<string, any>;

function safeParse(raw: string | null): AnyObj {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? (v as AnyObj) : {};
  } catch {
    return {};
  }
}

export function readLocalSnapshot(keys: string[]): AnyObj {
  if (typeof window === "undefined") return {};
  const out: AnyObj = {};
  for (const k of keys) out[k] = safeParse(localStorage.getItem(k));
  return out;
}

export function writeLocalSnapshot(snapshot: AnyObj) {
  if (typeof window === "undefined") return;
  for (const [k, v] of Object.entries(snapshot)) {
    localStorage.setItem(k, JSON.stringify(v));
  }
}

/**
 * Pull cloud -> localStorage (requires table: public.user_data with columns user_id uuid pk, data jsonb)
 */
export async function syncFromCloud(): Promise<{ ok: true } | { ok: false; reason: string }> {
  const supabase = supabaseBrowser();

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr) return { ok: false, reason: userErr.message };
  const userId = userData.user?.id;
  if (!userId) return { ok: false, reason: "Not signed in." };

  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) return { ok: false, reason: error.message };

  if (data?.data && typeof data.data === "object") {
    writeLocalSnapshot(data.data as AnyObj);
  }

  return { ok: true };
}

/**
 * Push localStorage -> cloud (upserts into public.user_data)
 */
export async function syncToCloud(keys: string[]): Promise<{ ok: true } | { ok: false; reason: string }> {
  const supabase = supabaseBrowser();

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr) return { ok: false, reason: userErr.message };
  const userId = userData.user?.id;
  if (!userId) return { ok: false, reason: "Not signed in." };

  const payload = readLocalSnapshot(keys);

  const { error } = await supabase
    .from("user_data")
    .upsert({ user_id: userId, data: payload }, { onConflict: "user_id" });

  if (error) return { ok: false, reason: error.message };

  return { ok: true };
}