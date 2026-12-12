import type { EnvironmentId, ServerProvider } from "@t3tools/contracts";
import type { LimitPresentations } from "@t3tools/shared/usageLimits";

import {
  AGENT_DEFINITIONS,
  agentForDriver,
  type AgentDefinition,
  type BalanceQuota,
} from "./registry";

export interface UsageRow {
  readonly agent: AgentDefinition;
  readonly provider: ServerProvider;
}

const EMPTY_ROWS: readonly UsageRow[] = [];

export function selectUsageRows(
  config: { readonly providers: readonly ServerProvider[] } | null,
):
  | { readonly status: "loading"; readonly rows: readonly UsageRow[] }
  | { readonly status: "ready"; readonly rows: readonly UsageRow[] } {
  if (config === null) return { status: "loading", rows: EMPTY_ROWS };
  const byDriver = new Map<string, ServerProvider[]>();
  for (const provider of config.providers) {
    if (!provider.enabled) continue;
    const instances = byDriver.get(provider.driver);
    if (instances) instances.push(provider);
    else byDriver.set(provider.driver, [provider]);
  }
  const rows = AGENT_DEFINITIONS.flatMap((agent) => {
    const instances = byDriver.get(agent.driver);
    const provider =
      instances?.find((instance) =>
        agent.quota.kind === "balance"
          ? instance.usageLimits?.balance !== undefined
          : (instance.usageLimits?.windows.length ?? 0) > 0,
      ) ?? instances?.[0];
    return provider ? [{ agent, provider }] : [];
  });
  return { status: "ready", rows };
}

export interface BalanceAccount {
  readonly key: string;
  readonly environmentId: EnvironmentId;
  readonly environment: string;
  readonly quota: BalanceQuota;
  readonly provider: ServerProvider;
}

export function projectUsageRows(presentations: LimitPresentations) {
  const balances: BalanceAccount[] = [];
  const windows = new Map<EnvironmentId, NonNullable<ReturnType<LimitPresentations["get"]>>>();
  for (const [environmentId, presentation] of presentations) {
    const config = presentation.serverConfig;
    if (config === null) {
      windows.set(environmentId, presentation);
      continue;
    }
    const providers = config.providers.filter((provider) => {
      const quota = agentForDriver(provider.driver)?.quota;
      if (quota?.kind !== "balance") return true;
      if (provider.enabled) {
        balances.push({
          key: JSON.stringify([environmentId, provider.instanceId]),
          environmentId,
          environment: presentation.entry.target.label,
          quota,
          provider,
        });
      }
      return false;
    });
    windows.set(environmentId, { ...presentation, serverConfig: { ...config, providers } });
  }
  return { balances, windows };
}
