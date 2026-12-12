import { RunId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { makeThreadFixture } from "../test-fixtures";
import {
  DESK_FOLDER_PREVIEW_COUNT,
  deskThreadStaysVisible,
  resolveDeskFolderRows,
} from "./sidebarFolderRows";

const threads = Array.from({ length: 8 }, (_, index) => `t${index}`);

describe("resolveDeskFolderRows", () => {
  it("keeps running or unseen threads in a closed folder and hides the rest", () => {
    const rows = resolveDeskFolderRows({
      threads,
      collapsed: true,
      showAll: false,
      isPinnedVisible: (thread) => thread === "t2" || thread === "t6",
    });
    expect(rows.visible).toEqual(["t2", "t6"]);
    expect(rows.hidden).toEqual(["t0", "t1", "t3", "t4", "t5", "t7"]);
    expect(rows.moreCount).toBe(0);
  });

  it("shows the first five ordinary threads plus persistent rows in their original order", () => {
    const rows = resolveDeskFolderRows({
      threads,
      collapsed: false,
      showAll: false,
      isPinnedVisible: (thread) => thread === "t2" || thread === "t7",
    });
    expect(DESK_FOLDER_PREVIEW_COUNT).toBe(5);
    expect(rows.visible).toEqual(["t0", "t1", "t2", "t3", "t4", "t5", "t7"]);
    expect(rows.hidden).toEqual([]);
    expect(rows.moreCount).toBe(1);
  });

  it("lists every thread once Show more is pressed", () => {
    const rows = resolveDeskFolderRows({
      threads,
      collapsed: false,
      showAll: true,
      isPinnedVisible: () => false,
    });
    expect(rows.visible).toEqual(threads);
    expect(rows.moreCount).toBe(0);
  });

  it("has no Show more for a short folder", () => {
    const rows = resolveDeskFolderRows({
      threads: threads.slice(0, 5),
      collapsed: false,
      showAll: false,
      isPinnedVisible: () => false,
    });
    expect(rows.visible).toHaveLength(5);
    expect(rows.moreCount).toBe(0);
  });
});

describe("deskThreadStaysVisible", () => {
  const before = "2026-01-01T00:00:00.000Z";
  const completedAt = "2026-01-02T00:00:00.000Z";
  const after = "2026-01-03T00:00:00.000Z";
  const completed = makeThreadFixture({
    runtime: null,
    latestRun: {
      runId: RunId.make("run"),
      status: "completed",
      requestedAt: before,
      startedAt: before,
      completedAt,
      assistantMessageId: null,
    },
  });
  const runtime = {
    activeRunId: null,
    providerInstanceId: completed.providerInstanceId,
    providerName: null,
    lastError: null,
    updatedAt: before,
  };

  it("keeps running, input, approval, failures and unseen completions visible", () => {
    expect(
      deskThreadStaysVisible({ ...completed, runtime: { ...runtime, status: "running" } }, after),
    ).toBe(true);
    expect(deskThreadStaysVisible({ ...completed, hasPendingUserInput: true }, after)).toBe(true);
    expect(deskThreadStaysVisible({ ...completed, hasPendingApprovals: true }, after)).toBe(true);
    expect(
      deskThreadStaysVisible(
        {
          ...completed,
          runtime: { ...runtime, status: "failed", lastError: "Run failed" },
          latestRun: { ...completed.latestRun!, status: "failed" },
        },
        before,
      ),
    ).toBe(true);
    expect(deskThreadStaysVisible(completed, before)).toBe(true);
    expect(deskThreadStaysVisible(completed, completedAt)).toBe(false);
    expect(deskThreadStaysVisible(completed, after)).toBe(false);
  });

  it("uses the server watermark, including a rewind or null, ahead of local visits", () => {
    expect(deskThreadStaysVisible({ ...completed, lastVisitedAt: before }, after)).toBe(true);
    expect(deskThreadStaysVisible({ ...completed, lastVisitedAt: after }, before)).toBe(false);
    expect(deskThreadStaysVisible({ ...completed, lastVisitedAt: null }, before)).toBe(false);
    expect(deskThreadStaysVisible({ ...completed, lastVisitedAt: undefined }, before)).toBe(true);
  });
});
