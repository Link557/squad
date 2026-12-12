/**
 * The sidebar quota stack is assembled by the user: each agent is a block, blocks can be
 * reordered, and up to four can share a row. A row shows less per block as it fills up.
 */

const USAGE_ROW_CAPACITY = 4;
const LAYOUT_STORAGE_KEY = "squad:usage-layout";

import type { ServerProviderUsageWindow } from "@t3tools/contracts";

/** Agents are keyed by driver kind, so a newly connected agent slots in without code here. */
export type UsageLayout = ReadonlyArray<ReadonlyArray<string>>;

/** How much each block in a row shows: the whole row, icon + quota, icon + tightest share, icon. */
export type UsageDensity = "full" | "quota" | "tightest" | "icon";

export function usageDensityFor(blocksInRow: number): UsageDensity {
  if (blocksInRow <= 1) return "full";
  if (blocksInRow === 2) return "quota";
  if (blocksInRow === 3) return "tightest";
  return "icon";
}

/**
 * Keeps the saved layout for agents that are still here, drops ones that left, gives each
 * new agent its own row at the end, and never lets a row exceed capacity.
 */
export function normalizeUsageLayout(saved: unknown, agents: ReadonlyArray<string>): UsageLayout {
  const present = new Set(agents);
  const placed = new Set<string>();
  const rows: string[][] = [];
  if (Array.isArray(saved)) {
    for (const row of saved) {
      if (!Array.isArray(row)) continue;
      const kept: string[] = [];
      for (const agent of row) {
        if (typeof agent !== "string" || !present.has(agent) || placed.has(agent)) continue;
        placed.add(agent);
        if (kept.length === USAGE_ROW_CAPACITY) {
          rows.push(kept.splice(0));
        }
        kept.push(agent);
      }
      if (kept.length > 0) rows.push(kept);
    }
  }
  for (const agent of agents) if (!placed.has(agent)) rows.push([agent]);
  return rows;
}

function compact(rows: UsageLayout): UsageLayout {
  return rows.filter((row) => row.length > 0);
}

/** Moves `agent` to a row of its own, placed before the row now at `rowIndex`. */
export function moveUsageToNewRow(
  layout: UsageLayout,
  agent: string,
  rowIndex: number,
): UsageLayout {
  const rows = layout.map((row) => [...row]);
  const index = Math.min(Math.max(rowIndex, 0), rows.length);
  rows.splice(index, 0, [agent]);
  // Remove the original after inserting, so `rowIndex` keeps meaning "this gap in what you see".
  const out = rows.map((row, i) => (i === index ? row : row.filter((item) => item !== agent)));
  return compact(out);
}

/** Inserts at a visible slot after removing the dragged block. Hidden slots keep their places. */
export function mergeUsageRow(
  row: ReadonlyArray<string>,
  agent: string,
  position: number,
  shown?: ReadonlySet<string>,
): ReadonlyArray<string> {
  const isShown = (item: string) => shown?.has(item) ?? true;
  const visible = row.filter((item) => isShown(item) && item !== agent);
  visible.splice(Math.min(Math.max(position, 0), visible.length), 0, agent);
  let index = 0;
  return [
    ...row.map((item) => (isShown(item) ? visible[index++]! : item)),
    ...visible.slice(index),
  ];
}

export function mergeUsageInto(
  layout: UsageLayout,
  agent: string,
  rowIndex: number,
  position: number,
  shown?: ReadonlySet<string>,
): UsageLayout {
  if (!canMergeUsageInto(layout, agent, rowIndex)) return layout;
  return compact(
    layout.map((row, index) =>
      index === rowIndex
        ? mergeUsageRow(row, agent, position, shown)
        : row.filter((item) => item !== agent),
    ),
  );
}

export function canMergeUsageInto(layout: UsageLayout, agent: string, rowIndex: number): boolean {
  const target = layout[rowIndex];
  if (!target) return false;
  // Dropping a lone block on its own row changes nothing.
  if (target.length === 1 && target[0] === agent) return false;
  return target.includes(agent) || target.length < USAGE_ROW_CAPACITY;
}

export function sameUsageLayout(left: UsageLayout, right: UsageLayout): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function readUsageLayout(): unknown {
  try {
    return JSON.parse(window.localStorage.getItem(LAYOUT_STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function writeUsageLayout(layout: UsageLayout): void {
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {}
}

/** Only the windows the agent reports: "5h 80% · 周 60%", "周 45%", or "5h 80%". */
export function formatUsageWindows(fiveLeft: number | null, weekLeft: number | null): string {
  const parts = [
    ...(fiveLeft === null ? [] : [`5h ${fiveLeft}%`]),
    ...(weekLeft === null ? [] : [`周 ${weekLeft}%`]),
  ];
  return parts.join(" · ");
}

/** The share that runs out first, for a block that has room for one number. */
export function tightestUsage(fiveLeft: number | null, weekLeft: number | null): number | null {
  if (fiveLeft === null) return weekLeft;
  if (weekLeft === null) return fiveLeft;
  return Math.min(fiveLeft, weekLeft);
}

/**
 * The five-hour and weekly windows an agent reports, matched by what the window is, not by
 * its position. Codex calls its first window "primary" whatever its length, so an account
 * with only a weekly limit reports that weekly window as "primary".
 */
export function pickUsageWindows(windows: ReadonlyArray<ServerProviderUsageWindow> | undefined): {
  readonly five: ServerProviderUsageWindow | undefined;
  readonly week: ServerProviderUsageWindow | undefined;
} {
  const list = windows ?? [];
  const pick = (kind: "session" | "weekly", preferredIds: ReadonlyArray<string>) => {
    const ofKind = list.filter((window) => window.kind === kind);
    return (
      preferredIds.map((id) => ofKind.find((window) => window.id === id)).find(Boolean) ?? ofKind[0]
    );
  };
  return {
    five: pick("session", ["five_hour", "primary"]),
    week: pick("weekly", ["seven_day", "secondary"]),
  };
}
