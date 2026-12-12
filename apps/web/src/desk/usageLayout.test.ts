import { describe, expect, it } from "vite-plus/test";

import {
  canMergeUsageInto,
  formatUsageWindows,
  mergeUsageInto,
  moveUsageToNewRow,
  normalizeUsageLayout,
  pickUsageWindows,
  tightestUsage,
  usageDensityFor,
} from "./usageLayout";

describe("normalizeUsageLayout", () => {
  it("gives each agent its own row by default", () => {
    expect(normalizeUsageLayout(null, ["claudeAgent", "codex"])).toEqual([
      ["claudeAgent"],
      ["codex"],
    ]);
  });

  it("keeps a saved layout, drops agents that left and appends new ones", () => {
    expect(
      normalizeUsageLayout(
        [["codex", "gone", "claudeAgent"]],
        ["claudeAgent", "codex", "antigravity"],
      ),
    ).toEqual([["codex", "claudeAgent"], ["antigravity"]]);
  });

  it("ignores junk and duplicates, and splits rows past four", () => {
    expect(normalizeUsageLayout("nope", ["a"])).toEqual([["a"]]);
    expect(
      normalizeUsageLayout(
        [
          ["a", "a"],
          [1, "b"],
        ],
        ["a", "b"],
      ),
    ).toEqual([["a"], ["b"]]);
    expect(normalizeUsageLayout([["a", "b", "c", "d", "e"]], ["a", "b", "c", "d", "e"])).toEqual([
      ["a", "b", "c", "d"],
      ["e"],
    ]);
  });
});

describe("moving blocks", () => {
  const layout = [["a"], ["b"], ["c"]];

  it("reorders rows", () => {
    expect(moveUsageToNewRow(layout, "c", 0)).toEqual([["c"], ["a"], ["b"]]);
    expect(moveUsageToNewRow(layout, "a", 3)).toEqual([["b"], ["c"], ["a"]]);
  });

  it("merges a block into another row at a position", () => {
    expect(mergeUsageInto(layout, "c", 0, 0)).toEqual([["c", "a"], ["b"]]);
    expect(mergeUsageInto(layout, "c", 0, 1)).toEqual([["a", "c"], ["b"]]);
  });

  it("splits a block out of a shared row", () => {
    expect(moveUsageToNewRow([["a", "b"]], "b", 1)).toEqual([["a"], ["b"]]);
    expect(moveUsageToNewRow([["a", "b"]], "a", 1)).toEqual([["b"], ["a"]]);
  });

  it("reorders inside a shared row", () => {
    expect(mergeUsageInto([["codex", "deepseek"]], "codex", 0, 1)).toEqual([["deepseek", "codex"]]);
    expect(mergeUsageInto([["a", "b", "c"]], "a", 0, 2)).toEqual([["b", "c", "a"]]);
    expect(mergeUsageInto([["a", "b", "c"]], "c", 0, 0)).toEqual([["c", "a", "b"]]);
  });

  it("reorders visible blocks while keeping hidden blocks in their saved slots", () => {
    const saved = [["hidden-row"], ["codex", "hidden-slot", "deepseek"]];
    expect(mergeUsageInto(saved, "codex", 1, 1, new Set(["codex", "deepseek"]))).toEqual([
      ["hidden-row"],
      ["deepseek", "hidden-slot", "codex"],
    ]);
  });

  it("stops a row at four blocks", () => {
    const full = [["a", "b", "c", "d"], ["e"]];
    expect(canMergeUsageInto(full, "e", 0)).toBe(false);
    expect(mergeUsageInto(full, "e", 0, 0)).toEqual(full);
    expect(canMergeUsageInto(full, "a", 0)).toBe(true);
    expect(canMergeUsageInto([["a"]], "a", 0)).toBe(false);
  });
});

describe("what a block shows", () => {
  it("shows less as the row fills up", () => {
    expect([1, 2, 3, 4].map(usageDensityFor)).toEqual(["full", "quota", "tightest", "icon"]);
  });

  it("lists only the windows the agent reports", () => {
    expect(formatUsageWindows(80, 60)).toBe("5h 80% · 周 60%");
    expect(formatUsageWindows(null, 45)).toBe("周 45%");
    expect(formatUsageWindows(80, null)).toBe("5h 80%");
    expect(formatUsageWindows(null, null)).toBe("");
  });

  it("picks the share that runs out first", () => {
    expect(tightestUsage(80, 60)).toBe(60);
    expect(tightestUsage(null, 45)).toBe(45);
    expect(tightestUsage(30, null)).toBe(30);
    expect(tightestUsage(null, null)).toBeNull();
  });
});

describe("pickUsageWindows", () => {
  const window = (id: string, kind: "session" | "weekly", usedPercent: number) => ({
    id,
    kind,
    label: kind,
    usedPercent,
  });

  it("treats a weekly-only Codex account as weekly, even though its window is called primary", () => {
    const { five, week } = pickUsageWindows([window("primary", "weekly", 83)]);
    expect(five).toBeUndefined();
    expect(week?.id).toBe("primary");
  });

  it("matches five-hour and weekly windows by kind", () => {
    const { five, week } = pickUsageWindows([
      window("primary", "session", 20),
      window("secondary", "weekly", 40),
    ]);
    expect(five?.id).toBe("primary");
    expect(week?.id).toBe("secondary");
    expect(
      pickUsageWindows([window("five_hour", "session", 1), window("seven_day", "weekly", 2)]).week
        ?.id,
    ).toBe("seven_day");
    expect(pickUsageWindows(undefined)).toEqual({ five: undefined, week: undefined });
  });
});
