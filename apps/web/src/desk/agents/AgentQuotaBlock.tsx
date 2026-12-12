/* oxlint-disable shadcn/no-unknown-classes -- Squad quota classes */
import { useGT } from "gt-react";
import { remainingPercent } from "@t3tools/shared/usageLimits";
import { cloneElement, type ReactElement, type ReactNode } from "react";

import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import {
  formatUsageWindows,
  pickUsageWindows,
  tightestUsage,
  type UsageDensity,
} from "../usageLayout";
import type { BalanceQuota, BalanceReading } from "./registry";
import type { UsageRow } from "./usageRows";

type QuotaRender = ReactElement<{ readonly title?: string; readonly children?: ReactNode }>;

export function BalanceQuotaBlock({
  quota,
  agentName,
  reading,
  density,
  render,
}: {
  readonly quota: BalanceQuota;
  readonly agentName?: string;
  readonly reading: BalanceReading;
  readonly density: UsageDensity;
  readonly render?: QuotaRender;
}) {
  const gt = useGT();
  const { color, label, amount, title } = quota.describe(reading, density);
  return (
    <SharedTooltipTrigger
      label={
        <span className="whitespace-pre-line text-(length:--desk-body-size) leading-(--desk-body-leading)">
          {title}
        </span>
      }
      render={
        render ?? (
          <span
            className="flex min-w-0 flex-1 items-center gap-1.5 text-(length:--desk-ui-size) leading-(--desk-ui-leading)"
            data-agent-quota
            data-usage-density={density}
            role="img"
            aria-label={title}
          />
        )
      }
    >
      <quota.Icon hasBalance={reading.balance !== undefined} color={color} />
      {agentName && density === "full" && !amount ? (
        <span className="desk-usage-label">{agentName}</span>
      ) : null}
      {label ? (
        <span className={amount ? "desk-usage-label" : "desk-usage-remaining"}>
          {reading.status === "notChecked" ? gt({ context: "balance status" })`Not checked` : label}
        </span>
      ) : null}
      {amount ? <span className="desk-usage-remaining">{amount}</span> : null}
    </SharedTooltipTrigger>
  );
}

export function AgentQuotaBlock({
  row,
  density,
  render,
}: {
  readonly row: UsageRow;
  readonly density: UsageDensity;
  readonly render?: QuotaRender;
}) {
  const gt = useGT();
  const { agent, provider } = row;
  const { quota } = agent;
  if (quota.kind === "balance") {
    const reading = quota.read(provider);
    if (!render)
      return (
        <quota.Icon
          hasBalance={reading.balance !== undefined}
          color={quota.describe(reading, density).color}
        />
      );
    return (
      <BalanceQuotaBlock
        quota={quota}
        agentName={agent.label}
        reading={reading}
        density={density}
        render={render}
      />
    );
  }
  const limits = provider.usageLimits;
  const { five, week } = pickUsageWindows(limits?.windows);
  const fiveLeft = five ? remainingPercent(five) : null;
  const weekLeft = week ? remainingPercent(week) : null;
  const icon = <quota.Icon fiveHour={fiveLeft} weekly={weekLeft} />;
  if (!render) return icon;

  const available = five !== undefined || week !== undefined;
  const failed = limits?.unavailable?.reason === "probeFailed";
  const name = agent.quotaName ?? agent.label;
  const label = available
    ? quota.label({ failed, available, fiveHour: fiveLeft, weekly: weekLeft })
    : name;
  const summary = available
    ? formatUsageWindows(fiveLeft, weekLeft)
    : failed
      ? gt`Unavailable`
      : gt`Not reported`;
  const tightest = tightestUsage(fiveLeft, weekLeft);
  const title = [
    failed ? `${name} 刷新失败` : `${name} 剩余额度`,
    ...[five, week].flatMap((window) =>
      window
        ? [
            `${window.label}剩余 ${remainingPercent(window)}%${
              window.resetsAt ? ` · ${new Date(window.resetsAt).toLocaleString("zh-CN")}` : ""
            }`,
          ]
        : [],
    ),
    limits?.unavailable?.message ?? "",
    limits ? `更新于 ${new Date(limits.checkedAt).toLocaleString("zh-CN")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return cloneElement(
    render,
    { title },
    <>
      {icon}
      {density === "full" ? <span className="desk-usage-label">{label}</span> : null}
      {density !== "icon" ? (
        <span className="desk-usage-remaining">
          {density === "tightest" ? (tightest === null ? "–" : `${tightest}%`) : summary}
          {failed && available ? " *" : ""}
        </span>
      ) : null}
    </>,
  );
}
