"use client";

import { supabaseBrowser } from "@/lib/supabase/client";

type AnyObj = Record<string, any>;
type SyncOk = { ok: true };
type SyncFail = { ok: false; reason: string };
type SyncResult = SyncOk | SyncFail;

const SNAPSHOT_TABLE = "user_snapshots";

/**
 * We only sync app data. Never sync Supabase auth/session keys.
 */
function isBlockedKey(key: string) {
  return (
    key.startsWith("sb-") || // supabase auth storage keys
    key === "supabase.auth.token" ||
    key === "supabase.auth.refreshToken"
  );
}

function readLocalSnapshot(): AnyObj {
  const out: AnyObj = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (isBlockedKey(k)) continue;
    out[k] = localStorage.getItem(k);
  }
  return out;
}

function wipeLocalAppData() {
  const toRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (isBlockedKey(k)) continue;
    toRemove.push(k);
  }
  toRemove.forEach((k) => localStorage.removeItem(k));
}

function writeLocalSnapshot(snapshot: AnyObj) {
  wipeLocalAppData();
  for (const [k, v] of Object.entries(snapshot)) {
    if (isBlockedKey(k)) continue;
    if (typeof v === "string") localStorage.setItem(k, v);
  }
}

async function requireUserId(): Promise<{ userId: string } | { error: string }> {
  const supabase = supabaseBrowser();
  const { data, error } = await supabase.auth.getUser();
  if (error) return { error: error.message };
  if (!data.user?.id) return { error: "Not signed in." };
  return { userId: data.user.id };
}

/**
 * Push THIS browser's local app state to the cloud snapshot for THIS user.
 */
export async function pushLocalToCloud(): Promise<SyncResult> {
  const supabase = supabaseBrowser();

  const who = await requireUserId();
  if ("error" in who) return { ok: false, reason: who.error };

  const payload = readLocalSnapshot();

  const { error } = await supabase.from(SNAPSHOT_TABLE).upsert({
    user_id: who.userId,
    data: payload,
    updated_at: new Date().toISOString(),
  });

  if (error) return { ok: false, reason: error.message };
  return { ok: true };
}

/**
 * Pull THIS user's cloud snapshot into THIS browser's localStorage.
 * (This is what makes private tab / new device show the same data.)
 */
export async function pullFromCloudToLocal(): Promise<SyncResult> {
  const supabase = supabaseBrowser();

  const who = await requireUserId();
  if ("error" in who) return { ok: false, reason: who.error };

  const { data, error } = await supabase
    .from(SNAPSHOT_TABLE)
    .select("data")
    .eq("user_id", who.userId)
    .maybeSingle();

  if (error) return { ok: false, reason: error.message };

  const snapshot = (data?.data ?? {}) as AnyObj;
  writeLocalSnapshot(snapshot);

  return { ok: true };
}

let pushTimer: any = null;

/**
 * Debounced push (call this after local changes)
 */
export function schedulePushLocalToCloud(delayMs = 1500) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushLocalToCloud().catch(() => {});
  }, delayMs);
}

/**
 * Use this on sign-out so the next user on this device doesn't inherit local data.
 */
export function wipeLocalForSignOut() {
  wipeLocalAppData();
}