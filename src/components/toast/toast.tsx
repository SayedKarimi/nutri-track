"use client";

import React, { createContext, useContext, useMemo, useState } from "react";

type ToastItem = {
  id: string;
  title?: string;
  message?: string;
  variant?: "default" | "success" | "destructive";
  timeoutMs?: number;
};

export type ToastShowArgs = Omit<ToastItem, "id">;

export type ToastContextValue = {
  show: (args: ToastShowArgs) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const api = useMemo<ToastContextValue>(() => {
    return {
      show: (args) => {
        const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const item: ToastItem = {
          id,
          variant: "default",
          timeoutMs: 2600,
          ...args,
        };

        setToasts((prev) => [item, ...prev].slice(0, 4));

        const ms = item.timeoutMs ?? 2600;
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, ms);
      },
    };
  }, []);

  return (
    <ToastContext.Provider value={api}>
      {children}

      <div className="fixed bottom-24 left-0 right-0 z-[9999] pointer-events-none">
        <div className="mx-auto max-w-md px-4">
          <div className="flex flex-col gap-2">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={[
                  "pointer-events-auto rounded-2xl border bg-background/95 backdrop-blur px-4 py-3 shadow-lg",
                  t.variant === "success" ? "border-emerald-500/30" : "",
                  t.variant === "destructive" ? "border-red-500/40" : "",
                ].join(" ")}
              >
                {t.title ? <div className="text-sm font-semibold">{t.title}</div> : null}
                {t.message ? (
                  <div className="text-xs text-muted-foreground mt-0.5">{t.message}</div>
                ) : null}

                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);

  // safe fallback so it never crashes
  if (!ctx) {
    return {
      show: () => {},
    };
  }

  return ctx;
}