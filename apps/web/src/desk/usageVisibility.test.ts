import { describe, expect, it } from "vite-plus/test";

import { isUsageAgentShown, parseUsageVisibility, withUsageAgentShown } from "./usageVisibility";

describe("usage visibility", () => {
  it("shows every agent by default, including ones connected later", () => {
    const visibility = parseUsageVisibility(null);
    expect(visibility).toEqual({ enabled: true, hidden: [] });
    expect(isUsageAgentShown(visibility, "antigravity")).toBe(true);
  });

  it("hides and shows one agent at a time", () => {
    const hidden = withUsageAgentShown(parseUsageVisibility(null), "codex", false);
    expect(isUsageAgentShown(hidden, "codex")).toBe(false);
    expect(isUsageAgentShown(hidden, "claudeAgent")).toBe(true);
    expect(withUsageAgentShown(hidden, "codex", true).hidden).toEqual([]);
  });

  it("hides everything while the switch is off, and keeps the picks for when it is back on", () => {
    const off = { enabled: false, hidden: ["codex"] };
    expect(isUsageAgentShown(off, "claudeAgent")).toBe(false);
    expect(isUsageAgentShown({ ...off, enabled: true }, "claudeAgent")).toBe(true);
    expect(isUsageAgentShown({ ...off, enabled: true }, "codex")).toBe(false);
  });

  it("tolerates junk in storage", () => {
    expect(parseUsageVisibility({ enabled: "yes", hidden: ["a", 3, "a"] })).toEqual({
      enabled: true,
      hidden: ["a"],
    });
  });
});
