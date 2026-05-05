"use client";

import { useSyncExternalStore } from "react";

export type TaskCadence = "daily" | "weekly" | "biweekly" | "monthly" | "once";

export type Task = {
  id: string;
  title: string;
  cadence: TaskCadence;
  nonNegotiable: boolean;

  // scheduling anchors
  anchorDateISO: string; // used for biweekly baseline
  weekday?: number; // 0-6 (Sun-Sat) for weekly
  dayOfMonth?: number; // 1-31 for monthly
  dueDateISO?: string; // YYYY-MM-DD for once

  createdAt: number;
  updatedAt: number;
};

const TASKS_KEY = "nutritrack.tasks.v1";
const DONE_KEY = "nutritrack.tasks.done.v1";

// ---- internal "version" so useSyncExternalStore is stable ----
let version = 0;
function bump() {
  version++;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("nutritrack:tasks"));
  }
}

function now() {
  return Date.now();
}

function rid() {
  return (
    (globalThis.crypto as any)?.randomUUID?.() ??
    `t_${Date.now()}_${Math.random().toString(36).slice(2)}`
  );
}

function safeParse<T>(raw: string | null, fallback: T): T {
  try {
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readTasks(): Task[] {
  if (typeof window === "undefined") return [];
  return safeParse<Task[]>(localStorage.getItem(TASKS_KEY), []);
}

function writeTasks(tasks: Task[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

type DoneMap = Record<string, Record<string, boolean>>; // {taskId:{dateISO:true}}
function readDone(): DoneMap {
  if (typeof window === "undefined") return {};
  return safeParse<DoneMap>(localStorage.getItem(DONE_KEY), {});
}

function writeDone(done: DoneMap) {
  if (typeof window === "undefined") return;
  localStorage.setItem(DONE_KEY, JSON.stringify(done));
}

// ------------------------
// Public API
// ------------------------

export function listTasks(): Task[] {
  const tasks = readTasks();
  return tasks.slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export function createTask(input: {
  title: string;
  cadence: TaskCadence;
  nonNegotiable: boolean;
  anchorDateISO: string;
  weekday?: number;
  dayOfMonth?: number;
  dueDateISO?: string;
}): Task {
  const tasks = readTasks();
  const t = now();

  const task: Task = {
    id: rid(),
    title: input.title.trim(),
    cadence: input.cadence,
    nonNegotiable: !!input.nonNegotiable,
    anchorDateISO: input.anchorDateISO,
    weekday: input.weekday,
    dayOfMonth: input.dayOfMonth,
    dueDateISO: input.dueDateISO,
    createdAt: t,
    updatedAt: t,
  };

  tasks.unshift(task);
  writeTasks(tasks);
  bump();
  return task;
}

export function updateTask(id: string, patch: Partial<Omit<Task, "id" | "createdAt">>) {
  const tasks = readTasks();
  const i = tasks.findIndex((x) => x.id === id);
  if (i < 0) return;

  tasks[i] = {
    ...tasks[i],
    ...patch,
    title: (patch.title ?? tasks[i].title).trim(),
    updatedAt: now(),
  };

  writeTasks(tasks);
  bump();
}

export function deleteTask(id: string) {
  const tasks = readTasks();
  writeTasks(tasks.filter((t) => t.id !== id));

  // also delete completion history
  const done = readDone();
  if (done[id]) {
    delete done[id];
    writeDone(done);
  }

  bump();
}

export function isTaskComplete(taskId: string, dateISO: string): boolean {
  const done = readDone();
  return !!done?.[taskId]?.[dateISO];
}

export function toggleTaskComplete(taskId: string, dateISO: string) {
  const done = readDone();
  const byDate = done[taskId] ?? {};
  byDate[dateISO] = !byDate[dateISO];
  done[taskId] = byDate;
  writeDone(done);
  bump();
}

// ------------------------
// Due logic
// ------------------------

function parseISO(d: string) {
  // treat YYYY-MM-DD as local midnight
  const [y, m, day] = d.split("-").map((x) => Number(x));
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

function daysBetween(aISO: string, bISO: string) {
  const a = parseISO(aISO);
  const b = parseISO(bISO);
  const ms = b.getTime() - a.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export function isTaskDueOn(task: Task, dateISO: string): boolean {
  if (task.cadence === "daily") return true;

  if (task.cadence === "weekly") {
    const wd = task.weekday ?? parseISO(task.anchorDateISO).getDay();
    return parseISO(dateISO).getDay() === wd;
  }

  if (task.cadence === "biweekly") {
    const delta = daysBetween(task.anchorDateISO, dateISO);
    return delta >= 0 && delta % 14 === 0;
  }

  if (task.cadence === "monthly") {
    const dom = task.dayOfMonth ?? parseISO(task.anchorDateISO).getDate();
    return parseISO(dateISO).getDate() === dom;
  }

  if (task.cadence === "once") {
    return (task.dueDateISO ?? task.anchorDateISO) === dateISO;
  }

  return false;
}

export function getTasksForDate(dateISO: string): Task[] {
  return listTasks().filter((t) => isTaskDueOn(t, dateISO));
}

// ------------------------
// React subscription hook
// ------------------------

export function useTasksState() {
  return useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => {};
      const handler = () => cb();
      window.addEventListener("nutritrack:tasks", handler);
      return () => window.removeEventListener("nutritrack:tasks", handler);
    },
    () => version, // ✅ stable snapshot (number)
    () => 0
  );
}