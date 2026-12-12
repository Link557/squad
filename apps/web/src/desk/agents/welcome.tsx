import { useAtomValue } from "@effect/atom-react";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import {
  isManagedDriverAllowed,
  ProviderDriverKind,
  type EnvironmentId,
  type ServerProvider,
} from "@t3tools/contracts";
import type { ReactNode } from "react";

import { groupWelcomeAgents } from "../../onboarding/welcomePage.logic";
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
    found: visibleAgents,
    available: moreAgents,
    acpAllowed: isManagedDriverAllowed(managedPolicy, ACP_REGISTRY_DRIVER),
  };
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
