import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import { ProviderInstanceIcon } from "../../components/chat/ProviderInstanceIcon";
import type { BalanceAccount } from "./usageRows";

export function AgentBalances({ accounts }: { readonly accounts: readonly BalanceAccount[] }) {
  return accounts.map(({ key, environment, provider, quota }) => {
    const name = resolveProviderInstanceDisplayName(provider);
    const { amount, label, color, breakdown, updated, failure } = quota.describe(
      quota.read(provider),
      "full",
    );
    return (
      <section key={key} data-agent-balance={provider.driver} className="flex flex-col gap-2">
        <h2 className="flex items-center gap-2 text-(length:--desk-ui-size) leading-(--desk-ui-leading) font-medium">
          <ProviderInstanceIcon
            driverKind={provider.driver}
            displayName={name}
            iconClassName="size-4"
          />
          <span className="min-w-0 break-words">{name}</span>
          <span className="min-w-0 break-words text-muted-foreground">{environment}</span>
        </h2>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-(length:--desk-body-size) leading-(--desk-body-leading)">
          <svg viewBox="0 0 16 16" className="mt-1 size-4" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke={color} strokeWidth="2" />
          </svg>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{label}</span>
              {amount ? <span className="font-medium tabular-nums">{amount}</span> : null}
            </div>
            {breakdown.length ? (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground tabular-nums">
                {breakdown.map((detail) => (
                  <span key={detail}>{detail}</span>
                ))}
              </div>
            ) : null}
            {failure ? <p className="break-words text-muted-foreground">{failure}</p> : null}
            {updated ? (
              <time
                dateTime={provider.usageLimits?.checkedAt}
                className="text-(length:--desk-caption-size) leading-(--desk-caption-leading) text-muted-foreground"
              >
                {updated}
              </time>
            ) : null}
          </div>
        </div>
      </section>
    );
  });
}
