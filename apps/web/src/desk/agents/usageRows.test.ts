import {
  EnvironmentId,
  ProviderDriverKind,
  ProviderInstanceId,
  UsageLimitSourceId,
  type ServerProvider,
  type ServerProviderUsageWindow,
} from "@t3tools/contracts";
import { collectLimitAccounts, type LimitPresentations } from "@t3tools/shared/usageLimits";
import { describe, expect, it } from "vite-plus/test";

import { projectUsageRows, selectUsageRows } from "./usageRows";

const checkedAt = "2026-11-27T10:00:00.000Z";
const weekly: ServerProviderUsageWindow = {
  id: "seven_day",
  kind: "weekly",
  label: "Weekly",
  usedPercent: 35,
};
const balance = { total: 10, currency: "CNY", available: true };

function instance(
  driver: string,
  id: string,
  overrides: Partial<ServerProvider> = {},
): ServerProvider {
  return {
    driver: ProviderDriverKind.make(driver),
    instanceId: ProviderInstanceId.make(id),
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt,
    models: [],
    skills: [],
    slashCommands: [],
    ...overrides,
  };
}

describe("selectUsageRows", () => {
  it("distinguishes loading from an empty, fully loaded selection", () => {
    expect(selectUsageRows(null)).toEqual({ status: "loading", rows: [] });
    expect(
      selectUsageRows({ providers: [instance("deepseek", "off", { enabled: false })] }),
    ).toEqual({ status: "ready", rows: [] });
  });

  it("chooses the first reporting enabled instance per driver in registry order", () => {
    const providers = [
      instance("deepseek", "pending"),
      instance("codex", "idle"),
      instance("codex", "off", { enabled: false, usageLimits: { checkedAt, windows: [weekly] } }),
      instance("antigravity", "antigravity-1"),
      instance("deepseek", "funded", { usageLimits: { checkedAt, windows: [], balance } }),
      instance("claudeAgent", "claude-1"),
      instance("codex", "reporting", { usageLimits: { checkedAt, windows: [weekly] } }),
      instance("codex", "reporting-later", { usageLimits: { checkedAt, windows: [weekly] } }),
      instance("antigravity", "antigravity-2"),
    ];
    expect(selectUsageRows({ providers }).rows.map(({ provider }) => provider.instanceId)).toEqual([
      "claude-1",
      "reporting",
      "antigravity-1",
      "funded",
    ]);
  });
});

describe("projectUsageRows", () => {
  it("keeps every enabled balance account by environment and instance while retaining window sources", () => {
    const desk = EnvironmentId.make("desk");
    const remote = EnvironmentId.make("remote");
    const offline = EnvironmentId.make("offline");
    const reported = instance("deepseek", "shared", {
      usageLimits: { checkedAt, windows: [weekly], balance },
    });
    const claude = instance("claudeAgent", "claude", {
      usageLimits: { checkedAt, windows: [weekly] },
    });
    const source = {
      id: UsageLimitSourceId.make("hub"),
      kind: "cliproxy" as const,
      label: "Hub",
      checkedAt,
      accounts: [
        {
          id: "external",
          driver: ProviderDriverKind.make("deepseek"),
          usageLimits: { checkedAt, windows: [weekly] },
        },
      ],
    };
    const presentations: LimitPresentations = new Map([
      [
        desk,
        {
          entry: { target: { label: "Desk" } },
          serverConfig: {
            providers: [
              reported,
              claude,
              instance("deepseek", "pending"),
              instance("deepseek", "off", { enabled: false }),
            ],
            usageLimitSources: [source],
          },
        },
      ],
      [remote, { entry: { target: { label: "Remote" } }, serverConfig: { providers: [reported] } }],
      [offline, { entry: { target: { label: "Offline" } }, serverConfig: null }],
    ]);

    const { balances, windows } = projectUsageRows(presentations);
    expect(
      balances.map(({ environmentId, provider }) => [environmentId, provider.instanceId]),
    ).toEqual([
      [desk, "shared"],
      [desk, "pending"],
      [remote, "shared"],
    ]);
    expect(new Set(balances.map(({ key }) => key)).size).toBe(3);
    expect(windows.get(desk)?.serverConfig?.usageLimitSources?.[0]).toBe(source);
    expect(windows.get(offline)).toBe(presentations.get(offline));
    const accounts = collectLimitAccounts(windows);
    expect(accounts).toHaveLength(2);
    expect(accounts.map(({ driver, sourceLabel }) => [driver, sourceLabel])).toEqual([
      ["claudeAgent", null],
      ["deepseek", "Desk · Hub"],
    ]);
  });
});
