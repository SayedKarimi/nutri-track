"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { todayISO } from "@/lib/nutrition-types";
import {
  createTask,
  deleteTask,
  getTasksForDate,
  isTaskComplete,
  isTaskDueOn,
  listTasks,
  toggleTaskComplete,
  updateTask,
  useTasksState,
  type Task,
  type TaskCadence,
} from "@/lib/tasks-store";

const CADENCES: { value: TaskCadence; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Biweekly" },
  { value: "monthly", label: "Monthly" },
  { value: "once", label: "One-time" },
];

const CADENCE_ORDER: Record<TaskCadence, number> = {
  daily: 0,
  weekly: 1,
  biweekly: 2,
  monthly: 3,
  once: 4,
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function num(v: any) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function clampDay(d: number) {
  return Math.max(1, Math.min(31, Math.round(num(d))));
}

function labelTask(t: Task) {
  if (t.cadence === "weekly") {
    const wd = t.weekday ?? new Date(t.anchorDateISO ?? todayISO()).getDay();
    return `Weekly • ${WEEKDAYS[wd]}`;
  }
  if (t.cadence === "biweekly") return "Biweekly • every 14 days";
  if (t.cadence === "monthly")
    return `Monthly • day ${t.dayOfMonth ?? new Date().getDate()}`;
  if (t.cadence === "once") return `One-time • ${t.dueDateISO ?? t.anchorDateISO}`;
  return "Daily";
}

export function Tasks() {
  // ✅ hydration-safe gate
  const [mounted, setMounted] = useState(false);
  const [date, setDate] = useState<string>("");

  useEffect(() => {
    setMounted(true);
    setDate(todayISO());
  }, []);

  // ✅ MUST consume snapshot so React re-renders when storage changes
  const snapshot = useTasksState();

  const dueToday = useMemo(() => {
    if (!mounted || !date) return [];
    return getTasksForDate(date);
  }, [mounted, date, snapshot]);

  const all = useMemo(() => {
    if (!mounted) return [];
    return listTasks()
      .slice()
      .sort((a, b) => {
        if (!!a.nonNegotiable !== !!b.nonNegotiable) {
          return a.nonNegotiable ? -1 : 1;
        }
        return CADENCE_ORDER[a.cadence] - CADENCE_ORDER[b.cadence];
      });
  }, [mounted, snapshot]);

  // ✅ today progress
  const completedToday = useMemo(() => {
    if (!mounted || !date) return 0;
    return dueToday.filter((t) => isTaskComplete(t.id, date)).length;
  }, [mounted, date, dueToday]);

  const [showCreate, setShowCreate] = useState(false);
  const [viewAll, setViewAll] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);

  // create form
  const [title, setTitle] = useState("");
  const [cadence, setCadence] = useState<TaskCadence>("daily");
  const [nonNeg, setNonNeg] = useState(true);

  const [weekday, setWeekday] = useState<number>(new Date().getDay());
  const [dayOfMonth, setDayOfMonth] = useState<number>(new Date().getDate());
  const [onceDate, setOnceDate] = useState<string>("");

  // edit
  const [edit, setEdit] = useState<Task | null>(null);

  useEffect(() => {
    if (date) setOnceDate(date);
  }, [date]);

  function onCreate() {
    const t = title.trim();
    if (!t) return alert("Task title required.");
    if (!date) return;

    createTask({
      title: t,
      cadence,
      nonNegotiable: nonNeg,
      anchorDateISO: date,
      weekday: cadence === "weekly" ? weekday : undefined,
      dayOfMonth: cadence === "monthly" ? clampDay(dayOfMonth) : undefined,
      dueDateISO: cadence === "once" ? onceDate : undefined,
    });

    setTitle("");
    setShowCreate(false);
    setEdit(null);

    // ✅ make it obvious it was created
    setViewAll(true);
  }

  function startEdit(t: Task) {
    setEdit({ ...t });
    setShowCreate(false);
  }

  function saveEdit() {
    if (!edit) return;
    const t = edit.title.trim();
    if (!t) return alert("Task title required.");
    if (!date) return;

    updateTask(edit.id, {
      title: t,
      cadence: edit.cadence,
      nonNegotiable: !!edit.nonNegotiable,
      weekday: edit.cadence === "weekly" ? edit.weekday : undefined,
      dayOfMonth:
        edit.cadence === "monthly"
          ? clampDay(edit.dayOfMonth ?? new Date().getDate())
          : undefined,
      dueDateISO: edit.cadence === "once" ? (edit.dueDateISO ?? date) : undefined,
    });

    setEdit(null);
  }

  if (!mounted) return null;

  const visibleToday = dueToday.filter(
    (t) => !hideCompleted || !isTaskComplete(t.id, date)
  );

  return (
    <div className="space-y-3">
      <Card className="rounded-2xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium">Tasks</div>
            <div className="text-xs text-muted-foreground">
              Today: {completedToday} / {dueToday.length} completed
            </div>
          </div>

          <div className="flex flex-wrap gap-2 justify-end">
            {!viewAll ? (
              <Button
                type="button"
                variant={hideCompleted ? "secondary" : "default"}
                className="rounded-xl"
                onClick={() => setHideCompleted((x) => !x)}
              >
                {hideCompleted ? "Show done" : "Hide done"}
              </Button>
            ) : null}

            <Button
              type="button"
              variant={viewAll ? "secondary" : "default"}
              className="rounded-xl"
              onClick={() => setViewAll((x) => !x)}
            >
              {viewAll ? "Today" : "All"}
            </Button>

            <Button
              type="button"
              variant={showCreate ? "secondary" : "default"}
              className="rounded-xl"
              onClick={() => {
                setShowCreate((s) => !s);
                setEdit(null);
              }}
            >
              {showCreate ? "Close" : "New"}
            </Button>
          </div>
        </div>

        {!viewAll ? (
          visibleToday.length === 0 ? (
            <div className="text-sm text-muted-foreground">
              {dueToday.length === 0 ? "No tasks due today." : "All done 🎯"}
            </div>
          ) : (
            <div className="space-y-2">
              {visibleToday.map((t) => {
                const done = isTaskComplete(t.id, date);
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-medium truncate">{t.title}</div>
                        {t.nonNegotiable ? (
                          <span className="text-[10px] rounded-full border px-2 py-0.5">
                            Non-neg
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{labelTask(t)}</div>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        className="rounded-xl"
                        variant={done ? "secondary" : "default"}
                        onClick={() => toggleTaskComplete(t.id, date)}
                      >
                        {done ? "Undo" : "Done"}
                      </Button>
                      <Button
                        type="button"
                        className="rounded-xl"
                        variant="secondary"
                        onClick={() => startEdit(t)}
                      >
                        Edit
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : all.length === 0 ? (
          <div className="text-sm text-muted-foreground">No tasks yet.</div>
        ) : (
          <div className="space-y-2">
            {all.map((t) => {
              const due = isTaskDueOn(t, date);
              const done = due ? isTaskComplete(t.id, date) : false;

              return (
                <div key={t.id} className="rounded-xl border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-medium truncate">{t.title}</div>
                        {t.nonNegotiable ? (
                          <span className="text-[10px] rounded-full border px-2 py-0.5">
                            Non-neg
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {labelTask(t)} {due ? "• Due today" : ""}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {due ? (
                        <Button
                          type="button"
                          className="rounded-xl"
                          variant={done ? "secondary" : "default"}
                          onClick={() => toggleTaskComplete(t.id, date)}
                        >
                          {done ? "Undo" : "Done"}
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        className="rounded-xl"
                        variant="secondary"
                        onClick={() => startEdit(t)}
                      >
                        Edit
                      </Button>

                      <Button
                        type="button"
                        className="rounded-xl"
                        variant="secondary"
                        onClick={() => {
                          if (confirm(`Delete "${t.title}"?`)) deleteTask(t.id);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {showCreate ? (
        <Card className="rounded-2xl p-4 space-y-3">
          <div className="text-sm font-medium">New task</div>

          <div className="space-y-1">
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder='e.g., "Gym"'
            />
          </div>

          <div className="space-y-1">
            <Label>Cadence</Label>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={cadence}
              onChange={(e) => setCadence(e.target.value as TaskCadence)}
            >
              {CADENCES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {cadence === "weekly" ? (
            <div className="space-y-1">
              <Label>Weekday</Label>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={weekday}
                onChange={(e) => setWeekday(num(e.target.value))}
              >
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {cadence === "monthly" ? (
            <div className="space-y-1">
              <Label>Day of month (1–31)</Label>
              <Input
                value={String(dayOfMonth)}
                onChange={(e) => setDayOfMonth(clampDay(num(e.target.value)))}
                inputMode="numeric"
              />
            </div>
          ) : null}

          {cadence === "once" ? (
            <div className="space-y-1">
              <Label>Due date (YYYY-MM-DD)</Label>
              <Input
                value={onceDate}
                onChange={(e) => setOnceDate(e.target.value)}
                placeholder={date}
              />
            </div>
          ) : null}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={nonNeg}
              onChange={(e) => setNonNeg(e.target.checked)}
            />
            Non-negotiable
          </label>

          <Button className="rounded-xl w-full" onClick={onCreate}>
            Create
          </Button>
        </Card>
      ) : null}

      {edit ? (
        <Card className="rounded-2xl p-4 space-y-3">
          <div className="text-sm font-medium">Edit task</div>

          <div className="space-y-1">
            <Label>Title</Label>
            <Input
              value={edit.title}
              onChange={(e) => setEdit({ ...edit, title: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label>Cadence</Label>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={edit.cadence}
              onChange={(e) =>
                setEdit({ ...edit, cadence: e.target.value as TaskCadence })
              }
            >
              {CADENCES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {edit.cadence === "weekly" ? (
            <div className="space-y-1">
              <Label>Weekday</Label>
              <select
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={edit.weekday ?? new Date().getDay()}
                onChange={(e) => setEdit({ ...edit, weekday: num(e.target.value) })}
              >
                {WEEKDAYS.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {edit.cadence === "monthly" ? (
            <div className="space-y-1">
              <Label>Day of month (1–31)</Label>
              <Input
                value={String(edit.dayOfMonth ?? new Date().getDate())}
                onChange={(e) =>
                  setEdit({ ...edit, dayOfMonth: clampDay(num(e.target.value)) })
                }
                inputMode="numeric"
              />
            </div>
          ) : null}

          {edit.cadence === "once" ? (
            <div className="space-y-1">
              <Label>Due date (YYYY-MM-DD)</Label>
              <Input
                value={edit.dueDateISO ?? date}
                onChange={(e) => setEdit({ ...edit, dueDateISO: e.target.value })}
              />
            </div>
          ) : null}

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={!!edit.nonNegotiable}
              onChange={(e) =>
                setEdit({ ...edit, nonNegotiable: e.target.checked })
              }
            />
            Non-negotiable
          </label>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              className="rounded-xl w-full"
              onClick={() => setEdit(null)}
            >
              Cancel
            </Button>
            <Button type="button" className="rounded-xl w-full" onClick={saveEdit}>
              Save
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}