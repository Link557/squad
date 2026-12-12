import { EnvironmentId, ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts";
import { collectLimitAccounts, collectLimitPools } from "@t3tools/shared/usageLimits";
import type { MergedUsage } from "@t3tools/shared/usageMerge";
import { describe, expect, it, vi } from "vite-plus/test";

import "~/index.css";
import "./theme.css";
import { render } from "../../test/render";
import { MenuBarUsagePopoverView } from "./MenuBarUsagePopover";

const NOW = Date.parse("2026-11-27T12:00:00.000Z");

function buildSamplePools() {
  const checkedAt = "2026-11-27T11:55:00.000Z";
  const envId = EnvironmentId.make("env-local");
  const presentations = new Map([
    [
      envId,
      {
        entry: { target: { label: "Local" } },
        serverConfig: {
          providers: [
            {
              driver: ProviderDriverKind.make("codex"),
              instanceId: ProviderInstanceId.make("codex"),
              enabled: true,
              installed: true,
              status: "ready" as const,
              auth: { status: "authenticated" as const },
              usageLimits: {
                checkedAt,
                windows: [
                  {
                    id: "secondary",
                    kind: "weekly" as const,
                    label: "Weekly",
                    usedPercent: 83,
                    windowDurationMins: 10_080,
                    resetsAt: "2026-11-28T14:00:00.000Z",
                  },
                ],
              },
            },
            {
              driver: ProviderDriverKind.make("claudeAgent"),
              instanceId: ProviderInstanceId.make("claudeAgent"),
              enabled: true,
              installed: true,
              status: "ready" as const,
              auth: { status: "authenticated" as const },
              usageLimits: {
                checkedAt,
                windows: [
                  {
                    id: "five_hour",
                    kind: "session" as const,
                    label: "Session",
                    usedPercent: 98,
                    windowDurationMins: 300,
                    resetsAt: "2026-11-27T13:04:00.000Z",
                  },
                  {
                    id: "seven_day",
                    kind: "weekly" as const,
                    label: "Weekly",
                    usedPercent: 85,
                    windowDurationMins: 10_080,
                    resetsAt: "2026-11-30T17:00:00.000Z",
                  },
                ],
              },
            },
            {
              driver: ProviderDriverKind.make("antigravity"),
              instanceId: ProviderInstanceId.make("antigravity"),
              enabled: true,
              installed: true,
              status: "ready" as const,
              auth: { status: "authenticated" as const },
              usageLimits: {
                checkedAt,
                windows: [
                  {
                    id: "gemini_5h",
                    kind: "session" as const,
                    label: "Gemini · 5-hour",
                    usedPercent: 8,
                    windowDurationMins: 300,
                    resetsAt: "2026-11-27T11:59:00.000Z",
                  },
                  {
                    id: "gemini_weekly",
                    kind: "weekly" as const,
                    label: "Gemini · Weekly",
                    usedPercent: 5,
                    windowDurationMins: 10_080,
                    resetsAt: "2026-12-03T07:00:00.000Z",
                  },
                  {
                    id: "shared_5h",
                    kind: "session" as const,
                    label: "Claude & GPT (shared) · 5-hour",
                    usedPercent: 0,
                    windowDurationMins: 300,
                  },
                  {
                    id: "shared_weekly",
                    kind: "weekly" as const,
                    label: "Claude & GPT (shared) · Weekly",
                    usedPercent: 10,
                    windowDurationMins: 10_080,
                    resetsAt: "2026-12-01T02:00:00.000Z",
                  },
                ],
              },
            },
          ],
        },
      },
    ],
  ]);

  return collectLimitPools(
    collectLimitAccounts(presentations as unknown as Parameters<typeof collectLimitAccounts>[0]),
    NOW,
  );
}

const SAMPLE_USAGE: MergedUsage = {
  costUsd: 42.35,
  uncachedInputTokens: 1_200_000,
  cachedInputTokens: 12_400_000,
  cacheCreationTokens: 320_000,
  outputTokens: 680_000,
  reasoningTokens: 0,
  totalTokens: 14_600_000,
  records: 120,
  sessions: 28,
  providers: [
    {
      provider: "claude",
      costUsd: 24.8,
      totalTokens: 8_400_000,
      records: 70,
      sessions: 16,
      costShare: 0.5856,
      tokenShare: 0.5753,
    },
    {
      provider: "codex",
      costUsd: 12.15,
      totalTokens: 4_100_000,
      records: 35,
      sessions: 8,
      costShare: 0.2869,
      tokenShare: 0.2808,
    },
    {
      provider: "antigravity",
      costUsd: 5.4,
      totalTokens: 2_100_000,
      records: 15,
      sessions: 4,
      costShare: 0.1275,
      tokenShare: 0.1438,
    },
  ],
  models: [],
  daily: [
    {
      day: "2026-11-27",
      costUsd: 6.2,
      totalTokens: 2_100_000,
      byProvider: new Map(),
    },
  ],
  hourly: [],
  costQuality: {
    providerReportedShare: 1,
    modelPricedShare: 1,
    unpricedShare: 0,
    cacheSavingsUsd: 18.4,
  },
  categoryCost: { input: 10, cacheRead: 8, cacheWrite: 4, output: 20.35, unsplit: 0 },
  speedCost: { standard: 42.35, fast: 0, ultrafast: 0, premium: 0 },
  duplicateSources: [],
  contributingEnvironments: [EnvironmentId.make("env-local")],
  contractMismatches: [],
};

function stage(): Disposable & { readonly host: HTMLElement } {
  const host = document.createElement("div");
  host.style.cssText = "width: 368px; height: 520px;";
  document.body.append(host);
  return {
    host,
    [Symbol.dispose]() {
      host.remove();
    },
  };
}

describe("MenuBarUsagePopoverView", () => {
  it("renders limits with custom pixel mascots, Antigravity multi-pool rows, and pace markers", async () => {
    using s = stage();
    const onRefresh = vi.fn();
    const onOpenUsagePage = vi.fn();
    await using screen = await render(
      <MenuBarUsagePopoverView
        pools={buildSamplePools()}
        usage={SAMPLE_USAGE}
        now={NOW}
        onRefresh={onRefresh}
        onOpenUsagePage={onOpenUsagePage}
      />,
      { container: s.host },
    );

    expect(s.host.querySelector('[data-menubar-mascot="codex"]')).not.toBeNull();
    expect(s.host.querySelector('[data-menubar-mascot="claude"]')).not.toBeNull();
    expect(s.host.querySelector('[data-menubar-mascot="antigravity"]')).not.toBeNull();

    expect(s.host.textContent).toContain("Codex");
    expect(s.host.textContent).toContain("Claude");
    expect(s.host.textContent).toContain("Antigravity");
    expect(s.host.textContent).toContain("Gemini · 5-hour");
    expect(s.host.textContent).toContain("Claude & GPT (shared) · Weekly");
    expect(s.host.querySelectorAll("[data-pace-tick]").length).toBeGreaterThanOrEqual(4);

    await screen.getByRole("button", { name: "刷新额度" }).click();
    expect(onRefresh).toHaveBeenCalledWith("limits");

    await screen.getByRole("button", { name: "打开用量页" }).click();
    expect(onOpenUsagePage).toHaveBeenCalledTimes(1);
  });

  it("switches to cost and token tabs with pixel mascots and updates footer action", async () => {
    using s = stage();
    const onRefresh = vi.fn();
    await using screen = await render(
      <MenuBarUsagePopoverView
        pools={buildSamplePools()}
        usage={SAMPLE_USAGE}
        now={NOW}
        onRefresh={onRefresh}
        onOpenUsagePage={vi.fn()}
      />,
      { container: s.host },
    );

    await screen.getByRole("tab", { name: "费用" }).click();
    expect(s.host.textContent).toContain("$42.35");
    expect(s.host.textContent).toContain("28 次会话");
    expect(s.host.querySelector('[data-menubar-mascot="claude"]')).not.toBeNull();
    expect(s.host.querySelector('[data-menubar-mascot="codex"]')).not.toBeNull();
    expect(s.host.querySelector('[data-menubar-mascot="antigravity"]')).not.toBeNull();

    await screen.getByRole("button", { name: "刷新用量" }).click();
    expect(onRefresh).toHaveBeenCalledWith("cost");

    await screen.getByRole("tab", { name: "token" }).click();
    expect(s.host.textContent).toContain("14.6M");
    expect(s.host.textContent).toContain("缓存");

    await screen.getByRole("button", { name: "刷新用量" }).click();
    expect(onRefresh).toHaveBeenCalledWith("tokens");
  });
});
