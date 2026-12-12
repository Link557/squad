import { useAtomValue } from "@effect/atom-react";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import {
  isManagedDriverAllowed,
  ProviderDriverKind,
  type EnvironmentId,
  type ServerProvider,
  type ServerSettings,
} from "@t3tools/contracts";
import { useGT } from "gt-react";
import type { ReactNode } from "react";

import {
  codexNeedsSetup,
  groupWelcomeAgents,
  isBrokenVersion,
  welcomeAgentState,
} from "../../onboarding/welcomePage.logic";
import { serverEnvironment } from "../../state/server";
import { agentForDriver, type WelcomeRowProps } from "./registry";

const ACP_REGISTRY_DRIVER = ProviderDriverKind.make("acpRegistry");

export function useWelcomeAgents(environmentId: EnvironmentId) {
  const providers = useAtomValue(serverEnvironment.providersValueAtom(environmentId));
  const serverConfig = useAtomValue(serverEnvironment.configValueAtom(environmentId));
  const managedPolicy = serverConfig?.managedPolicy;
  const { found, available, ...group } = groupWelcomeAgents(
    providers,
    serverConfig?.settings,
    resolveProviderInstanceDisplayName,
    (provider) => isManagedDriverAllowed(managedPolicy, provider.driver),
  );
  const visibleAgents = [...found];
  const moreAgents: ServerProvider[] = [];
  for (const provider of available) {
    const group = agentForDriver(provider.driver)?.welcome?.showWhenAvailable
      ? visibleAgents
      : moreAgents;
    group.push(provider);
  }
  return {
    ...group,
    providers,
    serverConfig,
    visibleAgents,
    moreAgents,
    acpAllowed: isManagedDriverAllowed(managedPolicy, ACP_REGISTRY_DRIVER),
  };
}

export function needsWelcomeTerminal(provider: ServerProvider, state: WelcomeRowProps["state"]) {
  return (
    (state === "install" || state === "signIn") &&
    !isBrokenVersion(provider) &&
    agentForDriver(provider.driver)?.terminal !== undefined
  );
}

function welcomePermissionNeeds(
  providers: readonly ServerProvider[],
  settings: ServerSettings | undefined,
  acpAllowed: boolean,
) {
  let terminal = false;
  let manage = acpAllowed;
  for (const provider of providers) {
    const state = welcomeAgentState(provider, settings);
    const needsCodexSetup = codexNeedsSetup(provider, settings);
    terminal ||= needsCodexSetup || needsWelcomeTerminal(provider, state);
    manage ||=
      needsCodexSetup ||
      state === "disabled" ||
      agentForDriver(provider.driver)?.welcome?.needsManagePermission({ provider, state }) === true;
  }
  return { terminal, manage };
}

export function useWelcomePermissionNotes(
  providers: readonly ServerProvider[],
  settings: ServerSettings | undefined,
  acpAllowed: boolean,
  canOperateTerminal: boolean,
  canManageProviders: boolean,
) {
  const gt = useGT();
  const permissions = welcomePermissionNeeds(providers, settings, acpAllowed);
  return [
    !canOperateTerminal && permissions.terminal
      ? gt("This connection cannot control terminals.")
      : null,
    !canManageProviders && permissions.manage ? gt("This connection cannot manage agents.") : null,
  ].filter((note) => note !== null);
}

export function WelcomeAgentRow({
  renderDefault,
  defaultAction,
  ...props
}: Omit<WelcomeRowProps, "fallbackAction"> & {
  readonly defaultAction: ReactNode;
  readonly renderDefault: (action: ReactNode) => ReactNode;
}) {
  const Row = agentForDriver(props.provider.driver)?.welcome?.Row;
  if (!Row) return renderDefault(defaultAction);
  const fallbackAction =
    props.state === "disabled" || props.state === "attention" ? defaultAction : null;
  return <Row {...props} fallbackAction={fallbackAction} />;
}
