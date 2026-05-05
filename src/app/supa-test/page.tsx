"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function SupaTestPage() {
  const supabase = supabaseBrowser();

  const [msg, setMsg] = useState<string>("");
  const [email, setEmail] = useState<string | null>(null);

  async function refresh() {
    setMsg("Loading...");
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      setMsg(`Error: ${error.message}`);
      setEmail(null);
      return;
    }
    setEmail(data.user?.email ?? null);
    setMsg(data.user ? "Logged in ✅" : "Not logged in ❌");
  }

  async function signOut() {
    setMsg("Signing out...");
    await supabase.auth.signOut();
    await refresh();
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <Card className="rounded-2xl p-4 space-y-3">
        <div className="text-lg font-semibold">Supabase Test</div>

        <div className="text-sm text-muted-foreground">{msg}</div>
        <div className="text-sm">
          email: <span className="font-medium">{email ?? "—"}</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button className="rounded-xl" onClick={refresh}>
            Refresh
          </Button>
          <Button className="rounded-xl" variant="secondary" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </Card>
    </div>
  );
}