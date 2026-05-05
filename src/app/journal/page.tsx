"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  JournalCategory,
  JournalEntry,
  loadJournalEntries,
  saveJournalEntries,
  todayKey,
} from "@/lib/journal-store";
import { compressImageToDataUrl } from "@/lib/image-compress";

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

function fmtMonthTitle(date: Date) {
  return date.toLocaleString(undefined, { month: "long", year: "numeric" });
}

function ymd(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function daysInMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

function mondayIndex(date: Date) {
  // returns 0 for Monday ... 6 for Sunday
  const day = date.getDay(); // 0 Sun ... 6 Sat
  return (day + 6) % 7;
}

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [filter, setFilter] = useState<JournalCategory | "all">("all");
  const [view, setView] = useState<"feed" | "calendar">("feed");
  const [sort, setSort] = useState<"new" | "old">("new");

  const [month, setMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // ✅ Date override for backfill
  const [uploadDate, setUploadDate] = useState<string>(() => todayKey());

  // ✅ Tap-to-delete preview
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);

  // Refs to trigger native file picker reliably
  const foodInputRef = useRef<HTMLInputElement | null>(null);
  const bodyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setEntries(loadJournalEntries());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    saveJournalEntries(entries);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const base =
      filter === "all" ? entries : entries.filter((e) => e.category === filter);

    const sorted = [...base].sort((a, b) =>
      sort === "new" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
    );

    return sorted;
  }, [entries, filter, sort]);

  const byDate = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const e of filteredEntries) {
      const arr = map.get(e.date) ?? [];
      arr.push(e);
      map.set(e.date, arr);
    }
    return map;
  }, [filteredEntries]);

  const visibleForSelectedDay = useMemo(() => {
    if (!selectedDate) return [];
    return (byDate.get(selectedDate) ?? []).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }, [byDate, selectedDate]);

  async function handleUpload(file: File, category: JournalCategory) {
    // ✅ compress so localStorage lasts longer
    const imageDataUrl = await compressImageToDataUrl(file, {
      maxSize: 1200,
      quality: 0.82,
    });

    const entry: JournalEntry = {
      id: crypto.randomUUID(),
      date: uploadDate || todayKey(),
      category,
      imageDataUrl,
      createdAt: Date.now(),
    };

    setEntries((prev) => [entry, ...prev]);
  }

  async function onPick(category: JournalCategory, files: FileList | null) {
    if (!files || files.length === 0) return;
    await handleUpload(files[0], category);

    // allow picking the same file again later
    if (category === "food" && foodInputRef.current) foodInputRef.current.value = "";
    if (category === "body" && bodyInputRef.current) bodyInputRef.current.value = "";
  }

  function deleteEntry(id: string) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setSelectedEntry(null);
  }

  // Calendar grid cells
  const calCells = useMemo(() => {
    const first = startOfMonth(month);
    const leading = mondayIndex(first);
    const totalDays = daysInMonth(month);

    const cells: Array<
      | { type: "empty" }
      | { type: "day"; dateKey: string; dayNum: number }
    > = [];

    for (let i = 0; i < leading; i++) cells.push({ type: "empty" });

    for (let d = 1; d <= totalDays; d++) {
      const dt = new Date(month.getFullYear(), month.getMonth(), d);
      cells.push({ type: "day", dateKey: ymd(dt), dayNum: d });
    }

    while (cells.length % 7 !== 0) cells.push({ type: "empty" });

    return cells;
  }, [month]);

  function prevMonth() {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1));
    setSelectedDate(null);
  }

  function nextMonth() {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1));
    setSelectedDate(null);
  }

  return (
    <AppShell>
      <header className="space-y-1 mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Journal</h1>
        <p className="text-sm text-muted-foreground">
          Food & body photos over time
        </p>
      </header>

      {/* Upload */}
      <Card className="rounded-2xl p-4 mb-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="text-sm font-medium">Add photo</div>

          {/* ✅ Date override */}
          <div className="flex items-center gap-2">
            <div className="text-[11px] text-muted-foreground">Date</div>
            <input
              type="date"
              value={uploadDate}
              onChange={(e) => setUploadDate(e.target.value)}
              className="h-9 rounded-xl border bg-background px-3 text-sm"
            />
          </div>
        </div>

        {/* Hidden inputs */}
        <input
          ref={foodInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick("food", e.target.files)}
        />
        <input
          ref={bodyInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => onPick("body", e.target.files)}
        />

        <div className="grid grid-cols-2 gap-2">
          <Button
            className="w-full rounded-xl"
            type="button"
            onClick={() => foodInputRef.current?.click()}
          >
            + Food
          </Button>

          <Button
            variant="secondary"
            className="w-full rounded-xl"
            type="button"
            onClick={() => bodyInputRef.current?.click()}
          >
            + Body
          </Button>
        </div>

        <div className="text-[11px] text-muted-foreground">
          Tip: pick a past date to backfill (great for calendar)
        </div>
      </Card>

      {/* View toggle */}
      <div className="flex gap-2 mb-3">
        <Pill active={view === "feed"} onClick={() => setView("feed")}>
          Feed
        </Pill>
        <Pill active={view === "calendar"} onClick={() => setView("calendar")}>
          Calendar
        </Pill>
      </div>

      {/* Filters + Sort */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        <Pill active={filter === "all"} onClick={() => setFilter("all")}>
          All
        </Pill>
        <Pill active={filter === "food"} onClick={() => setFilter("food")}>
          Food
        </Pill>
        <Pill active={filter === "body"} onClick={() => setFilter("body")}>
          Body
        </Pill>

        <div className="flex-1" />

        <Pill active={sort === "new"} onClick={() => setSort("new")}>
          New → Old
        </Pill>
        <Pill active={sort === "old"} onClick={() => setSort("old")}>
          Old → New
        </Pill>
      </div>

      {view === "feed" ? (
        <>
          {filteredEntries.length === 0 ? (
            <div className="text-sm text-muted-foreground">No photos yet.</div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredEntries.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEntry(e)}
                  className="space-y-1 text-left"
                >
                  <img
                    src={e.imageDataUrl}
                    alt={e.category}
                    className="rounded-xl object-cover w-full aspect-square"
                  />
                  <div className="text-[11px] text-muted-foreground">
                    {e.date} · {e.category}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between mb-3">
            <Button variant="secondary" className="rounded-xl" onClick={prevMonth}>
              Prev
            </Button>
            <div className="text-sm font-medium">{fmtMonthTitle(month)}</div>
            <Button variant="secondary" className="rounded-xl" onClick={nextMonth}>
              Next
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-2 mb-2 text-[11px] text-muted-foreground">
            <div className="text-center">Mon</div>
            <div className="text-center">Tue</div>
            <div className="text-center">Wed</div>
            <div className="text-center">Thu</div>
            <div className="text-center">Fri</div>
            <div className="text-center">Sat</div>
            <div className="text-center">Sun</div>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calCells.map((c, idx) => {
              if (c.type === "empty") return <div key={idx} className="aspect-square" />;

              const count = byDate.get(c.dateKey)?.length ?? 0;
              const active = selectedDate === c.dateKey;
              const hasUploads = count > 0;

              return (
                <button
                  key={c.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(c.dateKey)}
                  className={[
                    "aspect-square rounded-xl border flex flex-col items-center justify-center transition",
                    active ? "bg-secondary" : "hover:bg-secondary/40",
                    hasUploads ? "border-primary/60 bg-primary/10" : "border-border",
                  ].join(" ")}
                >
                  <div className="text-sm">{c.dayNum}</div>
                  {count > 0 ? (
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      • {count}
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      &nbsp;
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {selectedDate ? (
            <div className="mt-5 space-y-3">
              <div className="text-sm font-medium">
                {selectedDate} ({visibleForSelectedDay.length})
              </div>

              {visibleForSelectedDay.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No photos for this day (with current filter).
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {visibleForSelectedDay.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setSelectedEntry(e)}
                      className="text-left"
                    >
                      <img
                        src={e.imageDataUrl}
                        alt={e.category}
                        className="rounded-xl object-cover w-full aspect-square"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 text-sm text-muted-foreground">
              Tap a day to view photos.
            </div>
          )}
        </>
      )}

      {/* ✅ Simple “modal” preview + delete (no extra dependencies) */}
      {selectedEntry ? (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border bg-background p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-sm font-medium">Photo</div>
                <div className="text-[11px] text-muted-foreground">
                  {selectedEntry.date} · {selectedEntry.category}
                </div>
              </div>
              <Button
                variant="secondary"
                className="rounded-xl"
                onClick={() => setSelectedEntry(null)}
              >
                Close
              </Button>
            </div>

            <img
              src={selectedEntry.imageDataUrl}
              alt={selectedEntry.category}
              className="rounded-xl w-full object-cover aspect-square"
            />

            <div className="flex gap-2">
              <Button
                variant="destructive"
                className="w-full rounded-xl"
                onClick={() => {
                  const ok = confirm("Delete this photo?");
                  if (ok) deleteEntry(selectedEntry.id);
                }}
              >
                Delete
              </Button>
              <Button
                variant="secondary"
                className="w-full rounded-xl"
                onClick={() => setSelectedEntry(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}