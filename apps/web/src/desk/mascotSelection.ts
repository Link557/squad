import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import type {
  ProviderInstanceId,
  ProviderOptionSelection,
  ServerProvider,
} from "@t3tools/contracts";

import { agentForDriver, type ComposerMascot } from "./agents/registry";

export type { ComposerMascot } from "./agents/registry";

export function resolveComposerMascot(driver: string | undefined): ComposerMascot {
  return agentForDriver(driver)?.mascotId ?? "claude";
}

export function resolveSubagentMascot({
  providers,
  childThread,
  providerInstanceId,
  fallbackDriver,
}: {
  readonly providers: readonly Pick<ServerProvider, "instanceId" | "driver">[];
  readonly childThread?:
    | Pick<EnvironmentThreadShell, "providerInstanceId" | "modelSelection" | "runtime">
    | null
    | undefined;
  readonly providerInstanceId?: ProviderInstanceId | undefined;
  readonly fallbackDriver?: string | undefined;
}): ComposerMascot {
  const instanceIds = [
    childThread?.providerInstanceId,
    childThread?.modelSelection?.instanceId,
    childThread?.runtime?.providerInstanceId,
    providerInstanceId,
  ];
  for (const instanceId of instanceIds) {
    if (instanceId == null) continue;
    const provider = providers.find((candidate) => candidate.instanceId === instanceId);
    if (provider) return resolveComposerMascot(provider.driver);
  }
  if (fallbackDriver !== undefined) return resolveComposerMascot(fallbackDriver);
  // Before providers load, default instance IDs match their registered driver kind exactly.
  for (const instanceId of instanceIds) {
    if (instanceId == null) continue;
    const exactDriver = agentForDriver(instanceId);
    if (exactDriver) return exactDriver.mascotId;
  }
  return "claude";
}

export function resolveComposerMascotTraits(input: {
  readonly promptEffort?: string | null | undefined;
  readonly modelOptions?: ReadonlyArray<ProviderOptionSelection> | undefined;
}): { readonly rainbow: boolean; readonly fast: boolean } {
  const options = input.modelOptions ?? [];
  const promptEffort = input.promptEffort?.toLowerCase();
  const rainbow =
    promptEffort === "ultrathink" ||
    promptEffort === "ultracode" ||
    promptEffort === "ultra" ||
    options.some(
      (option) =>
        (option.id === "ultracode" && option.value === true) ||
        ((option.id === "effort" || option.id === "reasoningEffort") &&
          typeof option.value === "string" &&
          ["ultracode", "ultrathink", "ultra"].includes(option.value.toLowerCase())),
    );
  const fast = options.some(
    (option) =>
      (option.id === "fastMode" && option.value === true) ||
      (option.id === "serviceTier" &&
        typeof option.value === "string" &&
        ["priority", "fast"].includes(option.value.toLowerCase())),
  );
  return { rainbow, fast };
}
