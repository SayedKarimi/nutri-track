export type JournalCategory = "food" | "body";

export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  category: JournalCategory;
  imageDataUrl: string; // base64 for v1
  createdAt: number;
};

const KEY = "nutritrack.journal.entries.v1";

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadJournalEntries(): JournalEntry[] {
  if (typeof window === "undefined") return [];
  return safeParse<JournalEntry[]>(
    window.localStorage.getItem(KEY),
    []
  ).sort((a, b) => b.createdAt - a.createdAt);
}

export function saveJournalEntries(entries: JournalEntry[]) {
  window.localStorage.setItem(KEY, JSON.stringify(entries));
}

export function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}