/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese balance copy */
import type { ServerProvider, ServerProviderBalance } from "@t3tools/contracts";

import type { BalanceReading } from "./agents/registry";
import type { UsageDensity } from "./usageLayout";

export function readDeepSeekBalance(
  provider: Pick<ServerProvider, "enabled" | "installed" | "status" | "usageLimits" | "version">,
): BalanceReading {
  const limits = provider.usageLimits;
  if (limits?.unavailable) {
    const { reason, message } = limits.unavailable;
    if (reason === "unsupported") return { status: "notChecked", message };
    return {
      status: "error",
      balance: limits.balance,
      checkedAt: limits.checkedAt,
      message,
    };
  }
  if (limits?.balance) {
    return { status: "ready", balance: limits.balance, checkedAt: limits.checkedAt };
  }
  if (!provider.enabled || provider.status === "disabled") {
    return { status: "notChecked", message: "请启用 DeepSeek 后查询余额。" };
  }
  if (provider.status === "error") {
    return {
      status: "notChecked",
      message: !provider.installed
        ? "未找到 DeepSeek Harness，请安装后刷新。"
        : provider.version === null
          ? "无法读取 DeepSeek Harness 的版本，请检查设置中的 CLI 路径后刷新。"
          : "请检查 DeepSeek Harness 的版本和设置后刷新。",
    };
  }
  return { status: "loading" };
}

/**
 * A balance is money, not a share of anything, so it is judged by the amount alone
 * (in the account's currency units): above 10 is fine, 3 to 10 is getting low, below 3 is
 * nearly out.
 */
const LOW_AT_OR_BELOW = 10;
const NEARLY_OUT_BELOW = 3;

export type DeepSeekBalanceTier = "fine" | "low" | "nearlyOut" | "out";

export function deepSeekBalanceTier(balance: ServerProviderBalance): DeepSeekBalanceTier {
  const { total, available } = balance;
  if (!available || !Number.isFinite(total) || total <= 0) return "out";
  if (total < NEARLY_OUT_BELOW) return "nearlyOut";
  if (total <= LOW_AT_OR_BELOW) return "low";
  return "fine";
}

const TIER_COLOR: Record<DeepSeekBalanceTier, string> = {
  fine: "var(--desk-deepseek-accent)",
  low: "var(--warning)",
  nearlyOut: "var(--error)",
  out: "var(--error)",
};

const TIER_LABEL: Record<DeepSeekBalanceTier, string> = {
  fine: "海水充盈",
  low: "潮水渐退",
  nearlyOut: "快要搁浅",
  out: "已经搁浅",
};

function formatAmount(value: number, currency: string, integer = false): string {
  const amount = value.toFixed(integer ? 0 : 2);
  if (currency === "CNY") return `¥${amount}`;
  if (currency === "USD") return `$${amount}`;
  return `${currency} ${amount}`;
}

export function describeDeepSeekBalance(reading: BalanceReading, density: UsageDensity) {
  const { balance, status, checkedAt } = reading;
  const tier = balance ? deepSeekBalanceTier(balance) : null;
  const color = tier ? TIER_COLOR[tier] : "var(--line-strong)";
  const label =
    tier === "out"
      ? TIER_LABEL.out
      : status === "error"
        ? "声呐失联"
        : status === "notChecked"
          ? "未查询余额"
          : tier
            ? TIER_LABEL[tier]
            : "声呐探测中…";
  const amount = balance
    ? formatAmount(balance.total, balance.currency, density === "tightest")
    : null;
  const breakdown = balance
    ? [
        ...(balance.granted === undefined
          ? []
          : [`赠送 ${formatAmount(balance.granted, balance.currency)}`]),
        ...(balance.toppedUp === undefined
          ? []
          : [`充值 ${formatAmount(balance.toppedUp, balance.currency)}`]),
      ]
    : [];
  const updated = checkedAt ? `更新于 ${new Date(checkedAt).toLocaleString("zh-CN")}` : null;
  const failure =
    status === "error"
      ? (reading.message ?? "暂时无法查询余额，请刷新后重试。")
      : status === "notChecked"
        ? (reading.message ?? "请检查 DeepSeek 设置后刷新余额。")
        : null;
  const title = [
    label,
    balance ? `总余额 ${formatAmount(balance.total, balance.currency)}` : null,
    ...breakdown,
    updated,
    failure,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    tier,
    color,
    title,
    updated,
    failure,
    breakdown,
    label: density === "full" || (density !== "icon" && amount === null) ? label : null,
    amount:
      density === "icon" || amount === null ? null : density === "full" ? `余额 ${amount}` : amount,
  };
}
