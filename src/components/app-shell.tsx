"use client";

import { useEffect } from "react";
import { syncToCloud } from "@/lib/supabase/snapshot-sync";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  ScanLine,
  BookOpen,
  Wallet,
  Settings,
  ListChecks,
  History,
} from "lucide-react";

import { supabaseBrowser } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: Home },
  { href: "/scan", label: "Scan", icon: ScanLine },
  { href: "/journal", label: "Journal", icon: BookOpen },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/tasks", label: "Tasks", icon: ListChecks },
  { href: "/history", label: "History", icon: History },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
useEffect(() => {
  const id = setInterval(() => {
    syncToCloud();
  }, 4000); // every 4 seconds

  return () => clearInterval(id);
}, []);
  // Auth gate:
  // - If not signed in: bounce to /login
  // - If signed in and on /login: bounce to /overview
  useEffect(() => {
    const supabase = supabaseBrowser();

    let isMounted = true;

    async function run() {
      const { data } = await supabase.auth.getSession();
      if (!isMounted) return;

      const hasSession = !!data.session;

      if (!hasSession && pathname !== "/login") {
        router.replace("/login");
        return;
      }

      if (hasSession && pathname === "/login") {
        router.replace("/overview");
        return;
      }
    }

    run();

    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      // Re-check on sign-in/out
      run();
    });

    return () => {
      isMounted = false;
      sub?.subscription?.unsubscribe();
    };
  }, [router, pathname]);

  // Don’t show nav on login page
  const showNav = pathname !== "/login";

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <main className={showNav ? "pb-20" : ""}>{children}</main>

      {showNav ? (
        <nav className="fixed bottom-0 left-0 right-0 border-t bg-background/90 backdrop-blur">
          <div className="mx-auto max-w-md px-2">
            <div className="grid grid-cols-7 gap-1 py-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/" && pathname?.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={[
                      "flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs",
                      active ? "text-foreground" : "text-muted-foreground",
                    ].join(" ")}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      ) : null}
    </div>
  );
}