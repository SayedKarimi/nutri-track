"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  BillSchedule,
  FinanceBill,
  FinanceGoal,
  FinanceSettings,
  FinanceState,
  FinanceTransaction,
  FinanceTxnCategory,
  billCycleKey,
  billDueDateKeyThisCycle,
  billDueLabel,
  clampMoney,
  currentSummaryWindow,
  inRange,
  isBillPaidThisCycle,
  loadFinanceState,
  saveFinanceState,
  todayKey,
} from "@/lib/finance-store";

function Pill({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "px-3 py-1.5 rounded-xl text-sm border transition",
        active
          ? "bg-secondary text-foreground border-border"
          : "text-muted-foreground hover:text-foreground hover:bg-secondary/40",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

const CATEGORIES: { value: FinanceTxnCategory; label: string }[] = [
  { value: "paycheck", label: "Paycheck" },
  { value: "business", label: "Business" },
  { value: "gift", label: "Gift" },
  { value: "food", label: "Food" },
  { value: "transport", label: "Transport" },
  { value: "rent", label: "Rent" },
  { value: "bills", label: "Bills" },
  { value: "subscriptions", label: "Subscriptions" },
  { value: "shopping", label: "Shopping" },
  { value: "other", label: "Other" },
];

function money(n: number) {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

export default function FinancePage() {
  const [state, setState] = useState<FinanceState | null>(null);
  const [tab, setTab] = useState<"summary" | "txns" | "bills" | "goals" | "settings">(
    "summary"
  );

  // Transaction form
  const [txnType, setTxnType] = useState<"income" | "expense">("expense");
  const [txnAmount, setTxnAmount] = useState<string>("");
  const [txnCategory, setTxnCategory] = useState<FinanceTxnCategory>("food");
  const [txnDate, setTxnDate] = useState<string>(todayKey());
  const [txnNote, setTxnNote] = useState<string>("");

  // Bills form (new)
  const [billName, setBillName] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billScheduleKind, setBillScheduleKind] =
    useState<BillSchedule["kind"]>("monthly_day");
  const [billDay, setBillDay] = useState("1"); // for monthly_day only

  // Goals form
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalSaved, setGoalSaved] = useState("");

  useEffect(() => {
    setState(loadFinanceState());
  }, []);

  useEffect(() => {
    if (!state) return;
    saveFinanceState(state);
  }, [state]);

  const settings = state?.settings ?? { summaryPeriod: "monthly" as const };
  const windowRange = useMemo(
    () => currentSummaryWindow(settings.summaryPeriod),
    [settings.summaryPeriod]
  );

  const summary = useMemo(() => {
    if (!state) return null;
    const { start, end } = windowRange;

    const txnsInWindow = state.txns.filter((t) => inRange(t.date, start, end));
    const income = txnsInWindow
      .filter((t) => t.type === "income")
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = txnsInWindow
      .filter((t) => t.type === "expense")
      .reduce((acc, t) => acc + t.amount, 0);

    const net = income - expense;

    // Budget usage (simple v1)
    const budgetMode = state.budget.mode;
    const budgetAmt = state.budget.amount;

    const days = daysBetweenInclusive(start, end);
    const expectedBudget = budgetMode === "daily" ? budgetAmt * days : budgetAmt;
    const usedPct = expectedBudget > 0 ? Math.min(100, (expense / expectedBudget) * 100) : 0;

    // Bills list for this cycle (with paid status)
    const now = new Date();
    const billsDue = state.bills
      .filter((b) => b.active)
      .map((b) => ({
        ...b,
        dueDateKey: billDueDateKeyThisCycle(b, now),
        dueLabel: billDueLabel(b),
        paid: isBillPaidThisCycle(b, now),
      }))
      .sort((a, b) => (a.dueDateKey < b.dueDateKey ? -1 : 1));

    return { start, end, income, expense, net, expectedBudget, usedPct, billsDue };
  }, [state, windowRange]);

  function addTransaction() {
    if (!state) return;
    const amt = clampMoney(parseFloat(txnAmount));
    if (!amt || amt <= 0) return alert("Enter an amount > 0");

    const newTxn: FinanceTransaction = {
      id: crypto.randomUUID(),
      type: txnType,
      amount: amt,
      category: txnCategory,
      note: txnNote.trim() ? txnNote.trim() : undefined,
      date: txnDate || todayKey(),
      createdAt: Date.now(),
    };

    setState({ ...state, txns: [newTxn, ...state.txns] });
    setTxnAmount("");
    setTxnNote("");
  }

  function deleteTxn(id: string) {
    if (!state) return;
    setState({ ...state, txns: state.txns.filter((t) => t.id !== id) });
  }

  function buildSchedule(): BillSchedule {
    if (billScheduleKind === "monthly_day") {
      const d = Math.max(1, Math.min(30, parseInt(billDay || "1", 10)));
      return { kind: "monthly_day", day: d };
    }
    if (billScheduleKind === "start_of_month") return { kind: "start_of_month" };
    if (billScheduleKind === "end_of_month") return { kind: "end_of_month" };
    if (billScheduleKind === "weekly") return { kind: "weekly" };
    return { kind: "biweekly" };
  }

  function addBill() {
    if (!state) return;
    const amt = clampMoney(parseFloat(billAmount));
    if (!billName.trim()) return alert("Enter a bill name");
    if (!amt || amt <= 0) return alert("Enter a bill amount > 0");

    const bill: FinanceBill = {
      id: crypto.randomUUID(),
      name: billName.trim(),
      amount: amt,
      schedule: buildSchedule(),
      active: true,
      createdAt: Date.now(),
    };

    setState({ ...state, bills: [bill, ...state.bills] });
    setBillName("");
    setBillAmount("");
    setBillDay("1");
    setBillScheduleKind("monthly_day");
  }

  function toggleBill(id: string) {
    if (!state) return;
    setState({
      ...state,
      bills: state.bills.map((b) => (b.id === id ? { ...b, active: !b.active } : b)),
    });
  }

  function deleteBill(id: string) {
    if (!state) return;
    setState({ ...state, bills: state.bills.filter((b) => b.id !== id) });
  }

  function markBillPaid(id: string) {
    if (!state) return;
    const now = new Date();
    setState({
      ...state,
      bills: state.bills.map((b) => {
        if (b.id !== id) return b;
        return { ...b, lastPaidCycleKey: billCycleKey(b, now) };
      }),
    });
  }

  function unmarkBillPaid(id: string) {
    if (!state) return;
    setState({
      ...state,
      bills: state.bills.map((b) => (b.id === id ? { ...b, lastPaidCycleKey: undefined } : b)),
    });
  }

  function addGoal() {
    if (!state) return;
    if (!goalName.trim()) return alert("Enter a goal name");

    const target = clampMoney(parseFloat(goalTarget));
    const saved = clampMoney(parseFloat(goalSaved || "0"));
    if (!target || target <= 0) return alert("Target must be > 0");

    const g: FinanceGoal = {
      id: crypto.randomUUID(),
      name: goalName.trim(),
      target,
      saved: Math.min(saved, target),
      createdAt: Date.now(),
    };

    setState({ ...state, goals: [g, ...state.goals] });
    setGoalName("");
    setGoalTarget("");
    setGoalSaved("");
  }

  function updateGoalSaved(id: string, delta: number) {
    if (!state) return;
    setState({
      ...state,
      goals: state.goals.map((g) =>
        g.id === id ? { ...g, saved: clampMoney(Math.min(g.target, Math.max(0, g.saved + delta))) } : g
      ),
    });
  }

  function deleteGoal(id: string) {
    if (!state) return;
    setState({ ...state, goals: state.goals.filter((g) => g.id !== id) });
  }

  function setBudget(mode: "monthly" | "daily", amount: number) {
    if (!state) return;
    setState({ ...state, budget: { mode, amount: clampMoney(amount) } });
  }

  function setSummaryPeriod(p: FinanceSettings["summaryPeriod"]) {
    if (!state) return;
    setState({ ...state, settings: { ...state.settings, summaryPeriod: p } });
  }

  if (!state) {
    return (
      <AppShell>
        <div className="text-sm text-muted-foreground">Loading finance…</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Finance</h1>
        <p className="text-sm text-muted-foreground">
          Track money in/out, budgets, bills, and goals
        </p>
      </header>

      <div className="flex flex-wrap gap-2 mb-4">
        <Pill active={tab === "summary"} onClick={() => setTab("summary")}>
          Summary
        </Pill>
        <Pill active={tab === "txns"} onClick={() => setTab("txns")}>
          Transactions
        </Pill>
        <Pill active={tab === "bills"} onClick={() => setTab("bills")}>
          Bills
        </Pill>
        <Pill active={tab === "goals"} onClick={() => setTab("goals")}>
          Goals
        </Pill>
        <Pill active={tab === "settings"} onClick={() => setTab("settings")}>
          Settings
        </Pill>
      </div>

      {tab === "summary" ? (
        <>
          <Card className="rounded-2xl p-4 space-y-3">
            <div className="space-y-0.5">
              <div className="text-sm font-medium">Summary</div>
              <div className="text-[11px] text-muted-foreground">
                {summary?.start} → {summary?.end} ({settings.summaryPeriod})
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border p-3">
                <div className="text-[11px] text-muted-foreground">Income</div>
                <div className="text-sm font-semibold">{money(summary?.income ?? 0)}</div>
              </div>
              <div className="rounded-2xl border p-3">
                <div className="text-[11px] text-muted-foreground">Spent</div>
                <div className="text-sm font-semibold">{money(summary?.expense ?? 0)}</div>
              </div>
              <div className="rounded-2xl border p-3">
                <div className="text-[11px] text-muted-foreground">Net</div>
                <div className="text-sm font-semibold">{money(summary?.net ?? 0)}</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Budget used</span>
                <span className="text-muted-foreground">
                  {summary?.expectedBudget ? money(summary.expectedBudget) : "Set a budget"}
                </span>
              </div>
              <Progress value={summary?.usedPct ?? 0} />
              <div className="text-[11px] text-muted-foreground">
                {summary?.expectedBudget
                  ? `${money(summary.expense)} spent (${Math.round(summary.usedPct)}%)`
                  : "Go to Settings to add a budget."}
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl p-4 mt-4 space-y-3">
            <div className="text-sm font-medium">Bills</div>

            {summary?.billsDue && summary.billsDue.length > 0 ? (
              <div className="space-y-2">
                {summary.billsDue.map((b) => (
                  <div key={b.id} className="flex items-center justify-between rounded-xl border p-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium">{b.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {b.dueLabel} · {b.dueDateKey} · {b.paid ? "Paid ✅" : "Unpaid"}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {b.paid ? (
                        <Button variant="secondary" className="rounded-xl" onClick={() => unmarkBillPaid(b.id)}>
                          Undo
                        </Button>
                      ) : (
                        <Button className="rounded-xl" onClick={() => markBillPaid(b.id)}>
                          Mark paid
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-muted-foreground">No active bills yet.</div>
            )}
          </Card>
        </>
      ) : null}

      {tab === "txns" ? (
        <>
          <Card className="rounded-2xl p-4 space-y-3">
            <div className="text-sm font-medium">Add transaction</div>

            {/* ✅ Fix layout: grid instead of flex overflow */}
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="rounded-xl w-full min-w-0"
                variant={txnType === "expense" ? "default" : "secondary"}
                onClick={() => setTxnType("expense")}
              >
                Expense
              </Button>
              <Button
                className="rounded-xl w-full min-w-0"
                variant={txnType === "income" ? "default" : "secondary"}
                onClick={() => setTxnType("income")}
              >
                Income
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Amount</Label>
                <Input
                  placeholder="12.34"
                  value={txnAmount}
                  onChange={(e) => setTxnAmount(e.target.value)}
                  inputMode="decimal"
                />
              </div>

              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" value={txnDate} onChange={(e) => setTxnDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Category</Label>
              <select
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                value={txnCategory}
                onChange={(e) => setTxnCategory(e.target.value as FinanceTxnCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label>Note (optional)</Label>
              <Input
                placeholder="e.g., groceries, client payment…"
                value={txnNote}
                onChange={(e) => setTxnNote(e.target.value)}
              />
            </div>

            <Button className="rounded-xl w-full" onClick={addTransaction}>
              Add
            </Button>
          </Card>

          <Card className="rounded-2xl p-4 mt-4 space-y-3">
            <div className="text-sm font-medium">Recent</div>
            {state.txns.length === 0 ? (
              <div className="text-sm text-muted-foreground">No transactions yet.</div>
            ) : (
              <div className="space-y-2">
                {state.txns.slice(0, 30).map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-xl border p-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-medium">
                        {t.type === "income" ? "+" : "-"} {money(t.amount)} · {t.category}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t.date}{t.note ? ` · ${t.note}` : ""}
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      className="rounded-xl"
                      onClick={() => {
                        const ok = confirm("Delete this transaction?");
                        if (ok) deleteTxn(t.id);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      ) : null}

      {tab === "bills" ? (
        <>
          <Card className="rounded-2xl p-4 space-y-3">
            <div className="text-sm font-medium">Add bill / renewal</div>

            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                placeholder="Rent / Netflix / Phone…"
              />
            </div>

            <div className="space-y-1">
              <Label>Amount</Label>
              <Input value={billAmount} onChange={(e) => setBillAmount(e.target.value)} placeholder="100" inputMode="decimal" />
            </div>

            <div className="space-y-1">
              <Label>Schedule</Label>
              <select
                className="h-10 w-full rounded-xl border bg-background px-3 text-sm"
                value={billScheduleKind}
                onChange={(e) => setBillScheduleKind(e.target.value as BillSchedule["kind"])}
              >
                <option value="monthly_day">Monthly (Day 1–30)</option>
                <option value="start_of_month">Monthly (Start of month)</option>
                <option value="end_of_month">Monthly (End of month)</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
              </select>
            </div>

            {billScheduleKind === "monthly_day" ? (
              <div className="space-y-1">
                <Label>Day (1–30)</Label>
                <Input value={billDay} onChange={(e) => setBillDay(e.target.value)} placeholder="1" inputMode="numeric" />
                <div className="text-[11px] text-muted-foreground">
                  If the month has fewer days, we auto-clamp to the last day.
                </div>
              </div>
            ) : null}

            <Button className="rounded-xl w-full" onClick={addBill}>
              Add bill
            </Button>
          </Card>

          <Card className="rounded-2xl p-4 mt-4 space-y-3">
            <div className="text-sm font-medium">Bills</div>

            {state.bills.length === 0 ? (
              <div className="text-sm text-muted-foreground">No bills yet.</div>
            ) : (
              <div className="space-y-2">
                {state.bills.map((b) => {
                  const paid = isBillPaidThisCycle(b, new Date());
                  return (
                    <div key={b.id} className="rounded-xl border p-3 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="text-sm font-medium">
                            {b.name} · {money(b.amount)}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {billDueLabel(b)} · {paid ? "Paid ✅" : "Unpaid"} · {b.active ? "Active" : "Paused"}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          {paid ? (
                            <Button variant="secondary" className="rounded-xl" onClick={() => unmarkBillPaid(b.id)}>
                              Undo
                            </Button>
                          ) : (
                            <Button className="rounded-xl" onClick={() => markBillPaid(b.id)}>
                              Mark paid
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
  <Button
    variant="secondary"
    className="rounded-xl w-full min-w-0"
    onClick={() => toggleBill(b.id)}
  >
    {b.active ? "Pause" : "Enable"}
  </Button>

  <Button
    variant="secondary"
    className="rounded-xl w-full min-w-0"
    onClick={() => {
      const ok = confirm("Delete this bill?");
      if (ok) deleteBill(b.id);
    }}
  >
    Delete
  </Button>
</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      ) : null}

      {tab === "goals" ? (
        <>
          <Card className="rounded-2xl p-4 space-y-3">
            <div className="text-sm font-medium">Add goal</div>

            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Trip fund / Savings / Laptop…"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Target</Label>
                <Input value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="1000" inputMode="decimal" />
              </div>
              <div className="space-y-1">
                <Label>Already saved (optional)</Label>
                <Input value={goalSaved} onChange={(e) => setGoalSaved(e.target.value)} placeholder="0" inputMode="decimal" />
              </div>
            </div>

            <Button className="rounded-xl w-full" onClick={addGoal}>
              Add goal
            </Button>
          </Card>

          <Card className="rounded-2xl p-4 mt-4 space-y-3">
            <div className="text-sm font-medium">Goals</div>
            {state.goals.length === 0 ? (
              <div className="text-sm text-muted-foreground">No goals yet.</div>
            ) : (
              <div className="space-y-3">
                {state.goals.map((g) => {
                  const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0;
                  return (
                    <div key={g.id} className="rounded-2xl border p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <div className="text-sm font-medium">{g.name}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {money(g.saved)} / {money(g.target)} ({Math.round(pct)}%)
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          className="rounded-xl"
                          onClick={() => {
                            const ok = confirm("Delete this goal?");
                            if (ok) deleteGoal(g.id);
                          }}
                        >
                          Delete
                        </Button>
                      </div>

                      <Progress value={pct} />

                      <div className="flex gap-2">
                        <Button className="rounded-xl w-full" variant="secondary" onClick={() => updateGoalSaved(g.id, 10)}>
                          +$10
                        </Button>
                        <Button className="rounded-xl w-full" variant="secondary" onClick={() => updateGoalSaved(g.id, 50)}>
                          +$50
                        </Button>
                        <Button className="rounded-xl w-full" variant="secondary" onClick={() => updateGoalSaved(g.id, -10)}>
                          -$10
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      ) : null}

      {tab === "settings" ? (
        <Card className="rounded-2xl p-4 space-y-4">
          <div className="text-sm font-medium">Settings</div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Summary period</div>
            <div className="flex flex-wrap gap-2">
              <Pill active={settings.summaryPeriod === "weekly"} onClick={() => setSummaryPeriod("weekly")}>
                Weekly
              </Pill>
              <Pill active={settings.summaryPeriod === "biweekly"} onClick={() => setSummaryPeriod("biweekly")}>
                Biweekly
              </Pill>
              <Pill active={settings.summaryPeriod === "monthly"} onClick={() => setSummaryPeriod("monthly")}>
                Monthly
              </Pill>
            </div>
            <div className="text-[11px] text-muted-foreground">
              Summary shows the last 7 / 14 / 30 days ending today.
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-medium">Budget</div>

            <div className="flex flex-wrap gap-2">
              <Pill active={state.budget.mode === "monthly"} onClick={() => setBudget("monthly", state.budget.amount)}>
                Monthly budget
              </Pill>
              <Pill active={state.budget.mode === "daily"} onClick={() => setBudget("daily", state.budget.amount)}>
                Daily budget
              </Pill>
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={String(state.budget.amount || "")}
                onChange={(e) => setBudget(state.budget.mode, parseFloat(e.target.value || "0"))}
                placeholder="0"
                inputMode="decimal"
              />
              <div className="text-sm text-muted-foreground">
                {state.budget.mode === "daily" ? "/ day" : "/ period"}
              </div>
            </div>

            <div className="text-[11px] text-muted-foreground">
              If daily, the summary uses (daily budget × days in summary). If monthly, it uses the budget as-is.
            </div>
          </div>
        </Card>
      ) : null}
    </AppShell>
  );
}

function daysBetweenInclusive(start: string, end: string): number {
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  const ms = e.getTime() - s.getTime();
  const days = Math.floor(ms / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, days);
}