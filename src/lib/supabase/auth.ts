"use client";

import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Returns the current signed-in user's id (client-side).
 */
export async function getUserId(): Promise<string | null> {
  const supabase = supabaseBrowser();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

/**
 * Returns whether there is an active session (client-side).
 */
export async function hasSession(): Promise<boolean> {
  const supabase = supabaseBrowser();
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

/**
 * Signs out the current user (client-side).
 */
export async function signOut(): Promise<{ ok: true } | { ok: false; reason: string }> {
  const supabase = supabaseBrowser();
  const { error } = await supabase.auth.signOut();
  if (error) return { ok: false, reason: error.message };
  return { ok: true };
}