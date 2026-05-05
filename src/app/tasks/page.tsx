"use client";

import { AppShell } from "@/components/app-shell";
import { Tasks } from "@/components/tasks";

export default function TasksPage() {
  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
        <p className="text-sm text-muted-foreground">
          Non-negotiables + recurring cadence
        </p>
      </header>

      <Tasks />
    </AppShell>
  );
}