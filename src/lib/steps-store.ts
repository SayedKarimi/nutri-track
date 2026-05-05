"use client";

import { useEffect, useState } from "react";
import { todayISO } from "./nutrition-types";

const KEY_STEPS = "nutri.steps.v2";
const KEY_GOAL = "nutri.stepsGoal.v1";

type StepsMap = Record<string, number>; // dateISO -> steps

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function useSteps() {
  const [ready, setReady] = useState(false);
  const [steps, setSteps] = useState<StepsMap>({});
  const [goal, setGoalState] = useState<number>(8000);

  useEffect(() => {
    setSteps(readJSON<StepsMap>(KEY_STEPS, {}));
    setGoalState(readJSON<number>(KEY_GOAL, 8000));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    writeJSON(KEY_STEPS, steps);
  }, [steps, ready]);

  useEffect(() => {
    if (!ready) return;
    writeJSON(KEY_GOAL, goal);
  }, [goal, ready]);

  const get = (date = todayISO()) => steps[date] ?? 0;

  const set = (value: number, date = todayISO()) => {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    setSteps((prev) => ({ ...prev, [date]: v }));
  };

  const setGoal = (value: number) => {
    const v = Math.max(0, Math.floor(Number(value) || 0));
    setGoalState(v);
  };

  return { ready, get, set, goal, setGoal };
}
