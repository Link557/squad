import { PROVIDER_DISPLAY_NAMES, ProviderDriverKind, UsageProviderKind } from "@t3tools/contracts";

import {
  agentForUsageProvider,
  agentForDriver,
  type AGENTS,
  type ComposerMascot,
} from "../../desk/agents/registry";
import type { UsageMetric } from "./usageShortcuts";

type UsageProviderPresentation = {
  readonly label: string;
  readonly color: string;
  readonly driverKind: ProviderDriverKind;
};

type RegisteredUsageProvider = (typeof AGENTS)[ComposerMascot]["usageProvider"];

const OTHER_PROVIDERS = {
  grok: {
    label: PROVIDER_DISPLAY_NAMES[ProviderDriverKind.make("grok")] ?? "Grok",
    color: "color-mix(in oklab, var(--contrast-foreground) 72%, var(--background))",
    driverKind: ProviderDriverKind.make("grok"),
  },
  cursor: {
    label: PROVIDER_DISPLAY_NAMES[ProviderDriverKind.make("cursor")] ?? "Grok Build",
    color: "#8b8b8b",
    driverKind: ProviderDriverKind.make("cursor"),
  },
  opencode: {
    label: "OpenCode",
    color: "#5b9bbd",
    driverKind: ProviderDriverKind.make("opencode"),
  },
  pi: {
    label: "Pi",
    color: "#4d9f8a",
    driverKind: ProviderDriverKind.make("pi"),
  },
  muse: {
    label: "Muse Code",
    color: "#0866ff",
    driverKind: ProviderDriverKind.make("muse"),
  },
} satisfies Partial<Record<UsageProviderKind, UsageProviderPresentation>> &
  Record<Exclude<UsageProviderKind, RegisteredUsageProvider>, UsageProviderPresentation>;

export const PROVIDER_ORDER: readonly UsageProviderKind[] = [
  "codex",
  ...UsageProviderKind.literals.filter((provider) => provider !== "codex"),
];

const otherPresentations: Partial<Record<UsageProviderKind, UsageProviderPresentation>> =
  OTHER_PROVIDERS;

export const PROVIDER_PRESENTATION = Object.fromEntries(
  PROVIDER_ORDER.map((provider) => {
    const agent = agentForUsageProvider(provider);
    return [
      provider,
      agent
        ? { label: agent.label, color: agent.color, driverKind: agent.driver }
        : otherPresentations[provider],
    ];
  }),
) as Record<UsageProviderKind, UsageProviderPresentation>;

const colorsByDriver = new Map(
  Object.values(PROVIDER_PRESENTATION).map(({ driverKind, color }) => [driverKind, color]),
);

export function barColor(driver: ProviderDriverKind, surface: "page" | "menuBar" = "page"): string {
  return (
    (surface === "menuBar" ? agentForDriver(driver)?.menuBarColor : undefined) ??
    colorsByDriver.get(driver) ??
    "var(--foreground)"
  );
}

export function providersWithUsage(
  totals: readonly {
    readonly provider: UsageProviderKind;
    readonly costUsd: number;
    readonly totalTokens: number;
  }[],
): readonly UsageProviderKind[] {
  const active = new Set(
    totals
      .filter((entry) => entry.totalTokens > 0 || entry.costUsd > 0)
      .map((entry) => entry.provider),
  );
  return PROVIDER_ORDER.filter((provider) => active.has(provider));
}

export function rankProvidersByMetric(
  providers: readonly UsageProviderKind[],
  totals: readonly {
    readonly provider: UsageProviderKind;
    readonly costUsd: number;
    readonly totalTokens: number;
  }[],
  metric: UsageMetric,
): readonly UsageProviderKind[] {
  const field = metric === "cost" ? "costUsd" : "totalTokens";
  const value = (provider: UsageProviderKind) =>
    totals.find((entry) => entry.provider === provider)?.[field] ?? 0;
  return providers.toSorted((left, right) => value(right) - value(left));
}
