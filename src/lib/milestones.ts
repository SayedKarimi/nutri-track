type Milestone = 25 | 50 | 75 | 100;

export function milestoneFor(pct: number): Milestone | null {
  if (pct >= 100) return 100;
  if (pct >= 75) return 75;
  if (pct >= 50) return 50;
  if (pct >= 25) return 25;
  return null;
}

export function goalMessage(m: Milestone) {
  switch (m) {
    case 25:
      return "Nice start. Let’s build momentum.";
    case 50:
      return "Halfway there. Solid progress.";
    case 75:
      return "You’re close — finish strong.";
    case 100:
      return "Goals completed. You showed up today.";
  }
}

export function tasksMessage(m: Milestone) {
  switch (m) {
    case 25:
      return "You’ve started — keep the list moving.";
    case 50:
      return "Half the list cleared. Nice.";
    case 75:
      return "Almost done — close it out.";
    case 100:
      return "All tasks complete. Take the win.";
  }
}
