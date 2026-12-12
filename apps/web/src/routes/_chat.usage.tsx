import { createFileRoute } from "@tanstack/react-router";
import type { UsageProviderKind } from "@t3tools/contracts";

import { UsagePage } from "../components/usage/UsagePage";
import { PROVIDER_ORDER } from "../components/usage/usageProviders";

const VALID_USAGE_PROVIDERS = new Set<string>(PROVIDER_ORDER);

function validateUsageSearch(raw: Record<string, unknown>): {
  readonly provider?: UsageProviderKind;
} {
  const provider =
    typeof raw.provider === "string" && VALID_USAGE_PROVIDERS.has(raw.provider)
      ? (raw.provider as UsageProviderKind)
      : undefined;
  return provider === undefined ? {} : { provider };
}

function UsageRoute() {
  const { provider } = Route.useSearch();
  return <UsagePage initialProvider={provider} />;
}

export const Route = createFileRoute("/_chat/usage")({
  validateSearch: validateUsageSearch,
  component: UsageRoute,
});
