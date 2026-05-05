"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { syncFromCloud, syncToCloud } from "@/lib/supabase/snapshot-sync";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function normalizeUsername(u: string) {
  return u.trim().toLowerCase();
}

function usernameToEmail(username: string) {
  // valid domain so Supabase won't reject it
  return `${normalizeUsername(username)}@nutritrack.com`;
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = supabaseBrowser();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // If already logged in: pull from cloud then go overview
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        await syncFromCloud();
        router.replace("/overview");
      }
    })();
  }, [router]);

  async function signUp() {
    setLoading(true);
    setMsg("");

    try {
      const u = normalizeUsername(username);
      if (!u) return setMsg("Username is required.");
      if (u.includes(" ")) return setMsg("Username cannot contain spaces.");
      if (!password) return setMsg("Password is required.");

      const email = usernameToEmail(u);

      const { error } = await supabase.auth.signUp({ email, password });
      if (error) return setMsg(error.message);

      setMsg("Account created. Now press Sign in.");
    } catch (e: any) {
      setMsg(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  async function signIn() {
    setLoading(true);
    setMsg("");

    try {
      const u = normalizeUsername(username);
      if (!u) return setMsg("Username is required.");
      if (!password) return setMsg("Password is required.");

      const email = usernameToEmail(u);

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return setMsg(error.message);

      // Pull cloud -> local so private tabs/devices get your food
      const pull = await syncFromCloud();
      if (!pull.ok) return setMsg(`Sync error: ${pull.reason}`);

      // Also push immediately to ensure cloud exists for new accounts
      await syncToCloud();

      router.replace("/overview");
    } catch (e: any) {
      setMsg(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <Card className="rounded-2xl p-4 space-y-4">
        <div className="text-lg font-semibold">Login</div>

        <div className="space-y-1">
          <Label>Username</Label>
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="sly"
            autoCapitalize="none"
            autoCorrect="off"
          />
        </div>

        <div className="space-y-1">
          <Label>Password</Label>
          <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button className="rounded-xl" onClick={signIn} disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
          <Button className="rounded-xl" variant="secondary" onClick={signUp} disabled={loading}>
            Sign up
          </Button>
        </div>

        {msg ? <div className="text-sm text-muted-foreground">{msg}</div> : null}
      </Card>
    </div>
  );
}