export type FinanceTxnType = "income" | "expense";

export type FinanceTxnCategory =
  | "paycheck"
  | "business"
  | "gift"
  | "food"
  | "transport"
  | "bills"
  | "subscriptions"
  | "shopping"
  | "rent"
  | "other";

export type FinanceTransaction = {
  id: string;
  type: FinanceTxnType;
  amount: number; // positive number
  category: FinanceTxnCategory;
  note?: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
};

export type FinanceGoal = {
  id: string;
  name: string;
  target: number; // total target amount
  saved: number; // current saved
  createdAt: number;
};

export type BillSchedule =
  | { kind: "monthly_day"; day: number } // 1..30
  | { kind: "start_of_month" }
  | { kind: "end_of_month" }
  | { kind: "weekly" }
  | { kind: "biweekly" };

export type FinanceBill = {
  id: string;
  name: string;
  amount: number;
  schedule: BillSchedule;
  active: boolean;
  createdAt: number;

  // ✅ stores which "cycle" you marked paid (auto-resets next cycle)
  lastPaidCycleKey?: string;
};

export type FinanceBudget = {
  mode: "monthly" | "daily";
  amount: number;
};

export type FinanceSettings = {
  summaryPeriod: "weekly" | "biweekly" | "monthly";
};

export type FinanceState = {
  txns: FinanceTransaction[];
  goals: FinanceGoal[];
  bills: FinanceBill[];
  budget: FinanceBudget;
  settings: FinanceSettings;
};

const KEY = "nutriTrack.finance.v1";

export function todayKey(): string {
  const d = new Date();
  return fmtDate(d);
}

export function loadFinanceState(): FinanceState {
  if (typeof window === "undefined") return defaultFinanceState();

  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultFinanceState();
    const parsed = JSON.parse(raw) as any;

    // Migrate old bills that used `dueDay`
    const migratedBills: FinanceBill[] = Array.isArray(parsed.bills)
      ? parsed.bills.map((b: any) => {
          if (b.schedule) return b as FinanceBill;
          const dueDay = typeof b.dueDay === "number" ? b.dueDay : 1;
          return {
            id: b.id ?? crypto.randomUUID(),
            name: b.name ?? "Bill",
            amount: typeof b.amount === "number" ? b.amount : 0,
            schedule: { kind: "monthly_day", day: clampInt(dueDay, 1, 30) },
            active: b.active !== false,
            createdAt: b.createdAt ?? Date.now(),
            lastPaidCycleKey: b.lastPaidCycleKey,
          } satisfies FinanceBill;
        })
      : [];

    return {
      txns: Array.isArray(parsed.txns) ? parsed.txns : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      bills: migratedBills,
      budget: parsed.budget?.mode ? parsed.budget : { mode: "monthly", amount: 0 },
      settings: parsed.settings?.summaryPeriod
        ? parsed.settings
        : { summaryPeriod: "monthly" },
    };
  } catch {
    return defaultFinanceState();
  }
}

export function saveFinanceState(state: FinanceState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function defaultFinanceState(): FinanceState {
  return {
    txns: [],
    goals: [],
    bills: [],
    budget: { mode: "monthly", amount: 0 },
    settings: { summaryPeriod: "monthly" },
  };
}

export function clampMoney(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.round(n * 100) / 100);
}

export function currentSummaryWindow(
  summaryPeriod: FinanceSettings["summaryPeriod"],
  now = new Date()
): { start: string; end: string } {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start = new Date(end);

  if (summaryPeriod === "weekly") start.setDate(end.getDate() - 6);
  else if (summaryPeriod === "biweekly") start.setDate(end.getDate() - 13);
  else start.setDate(end.getDate() - 29);

  return { start: fmtDate(start), end: fmtDate(end) };
}

export function inRange(dateKey: string, start: string, end: string): boolean {
  return dateKey >= start && dateKey <= end;
}

/**
 * ✅ Bill cycle key + due date label:
 * - monthly_* => cycle = YYYY-MM
 * - weekly => cycle = YYYY-W##
 * - biweekly => cycle = YYYY-B##
 */
export function billCycleKey(bill: FinanceBill, now = new Date()): string {
  if (bill.schedule.kind === "weekly") return weekKey(now);
  if (bill.schedule.kind === "biweekly") return biweekKey(now);
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function isBillPaidThisCycle(bill: FinanceBill, now = new Date()): boolean {
  return bill.lastPaidCycleKey === billCycleKey(bill, now);
}

export function billDueLabel(bill: FinanceBill): string {
  switch (bill.schedule.kind) {
    case "monthly_day":
      return `Day ${bill.schedule.day}`;
    case "start_of_month":
      return "Start of month";
    case "end_of_month":
      return "End of month";
    case "weekly":
      return "Weekly";
    case "biweekly":
      return "Biweekly";
  }
}

export function billDueDateKeyThisCycle(bill: FinanceBill, now = new Date()): string {
  // For the UI (summary list): give a best-effort date key in this cycle.
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based

  if (bill.schedule.kind === "monthly_day") {
    const day = clampInt(bill.schedule.day, 1, 30);
    const last = new Date(y, m + 1, 0).getDate();
    const actual = Math.min(day, last);
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(actual).padStart(2, "0")}`;
  }

  if (bill.schedule.kind === "start_of_month") {
    return `${y}-${String(m + 1).padStart(2, "0")}-01`;
  }

  if (bill.schedule.kind === "end_of_month") {
    const last = new Date(y, m + 1, 0).getDate();
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  }

  // weekly/biweekly: use today as "due" marker (since it repeats frequently)
  return fmtDate(now);
}

/* Helpers */

function fmtDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function clampInt(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, Math.floor(n)));
}

// ISO week number
function isoWeekNumber(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { year: d.getUTCFullYear(), week };
}

function weekKey(date: Date): string {
  const { year, week } = isoWeekNumber(date);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

function biweekKey(date: Date): string {
  const { year, week } = isoWeekNumber(date);
  const bi = Math.floor((week - 1) / 2) + 1;
  return `${year}-B${String(bi).padStart(2, "0")}`;
}