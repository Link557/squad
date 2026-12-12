import { describe, expect, it } from "vite-plus/test";

import {
  deepSeekBalanceTier,
  describeDeepSeekBalance,
  readDeepSeekBalance,
} from "./deepseekBalance";

const checkedAt = "2026-11-27T10:00:00.000Z";
const balance = (total: number, currency = "CNY", available = true) => ({
  total,
  currency,
  available,
});
const ready = (total: number, available = true) => ({
  status: "ready" as const,
  balance: balance(total, "CNY", available),
});

describe("DeepSeek balance", () => {
  it.each([
    [48.2, true, "fine", "海水充盈", "var(--desk-deepseek-accent)"],
    [10.01, true, "fine", "海水充盈", "var(--desk-deepseek-accent)"],
    [10, true, "low", "潮水渐退", "var(--warning)"],
    [3, true, "low", "潮水渐退", "var(--warning)"],
    [2.99, true, "nearlyOut", "快要搁浅", "var(--error)"],
    [0, true, "out", "已经搁浅", "var(--error)"],
    [70, false, "out", "已经搁浅", "var(--error)"],
  ])("judges ¥%s (available: %s) by the amount alone", (total, available, tier, label, color) => {
    expect(describeDeepSeekBalance(ready(total, available), "full")).toMatchObject({
      tier,
      label,
      color,
    });
  });

  it("never depends on what the balance used to be", () => {
    expect(deepSeekBalanceTier(balance(24))).toBe("fine");
    expect(deepSeekBalanceTier(balance(24, "USD"))).toBe("fine");
  });

  it("shows loading and failure, keeping a supplied last balance and its details", () => {
    expect(describeDeepSeekBalance({ status: "loading" }, "full")).toMatchObject({
      tier: null,
      label: "声呐探测中…",
      amount: null,
      color: "var(--line-strong)",
    });
    expect(describeDeepSeekBalance({ status: "error" }, "quota")).toMatchObject({
      label: "声呐失联",
      amount: null,
    });
    const stale = describeDeepSeekBalance(
      { status: "error", balance: { ...balance(8), granted: 0, toppedUp: 8 }, checkedAt },
      "full",
    );
    expect(stale).toMatchObject({
      label: "声呐失联",
      amount: "余额 ¥8.00",
      color: "var(--warning)",
    });
    expect(stale.title.split("\n")).toEqual([
      "声呐失联",
      "总余额 ¥8.00",
      "赠送 ¥0.00",
      "充值 ¥8.00",
      `更新于 ${new Date(checkedAt).toLocaleString("zh-CN")}`,
      "暂时无法查询余额，请刷新后重试。",
    ]);
  });

  it.each([
    ["CNY", "¥48.20", "¥48"],
    ["USD", "$48.20", "$48"],
    ["EUR", "EUR 48.20", "EUR 48"],
  ])("formats %s across all four densities", (currency, decimal, integer) => {
    const reading = { status: "ready" as const, balance: balance(48.2, currency) };
    expect(describeDeepSeekBalance(reading, "full")).toMatchObject({
      label: "海水充盈",
      amount: `余额 ${decimal}`,
    });
    expect(describeDeepSeekBalance(reading, "quota")).toMatchObject({
      label: null,
      amount: decimal,
    });
    expect(describeDeepSeekBalance(reading, "tightest")).toMatchObject({
      label: null,
      amount: integer,
    });
    expect(describeDeepSeekBalance(reading, "icon")).toMatchObject({
      label: null,
      amount: null,
    });
  });
});

describe("DeepSeek provider snapshots", () => {
  const savedBalance = { ...balance(48.2), granted: 3, toppedUp: 45.2 };
  const limits = { checkedAt, windows: [] };
  const provider = { enabled: true, installed: true, status: "ready", version: "0.2.2" } as const;

  it("waits for the first balance and keeps the account data and timestamp on success", () => {
    expect(
      readDeepSeekBalance({ ...provider, installed: false, status: "warning", version: null }),
    ).toEqual({ status: "loading" });
    expect(readDeepSeekBalance({ ...provider, usageLimits: limits })).toEqual({
      status: "loading",
    });
    expect(
      readDeepSeekBalance({ ...provider, usageLimits: { ...limits, balance: savedBalance } }),
    ).toEqual({
      status: "ready",
      balance: savedBalance,
      checkedAt,
    });
  });

  it("shows a reason when the balance was not checked", () => {
    const missing = readDeepSeekBalance({
      ...provider,
      status: "error",
      installed: false,
      version: null,
    });
    expect(describeDeepSeekBalance(missing, "full")).toMatchObject({
      label: "未查询余额",
      failure: "未找到 DeepSeek Harness，请安装后刷新。",
    });

    const message = "当前版本不支持 ACP，请升级 DeepSeek Harness 后刷新。";
    const unsupported = readDeepSeekBalance({
      ...provider,
      status: "error",
      usageLimits: { ...limits, unavailable: { reason: "unsupported", message } },
    });
    expect(unsupported).toEqual({ status: "notChecked", message });
    expect(describeDeepSeekBalance(unsupported, "full")).toMatchObject({
      label: "未查询余额",
      failure: message,
    });
  });

  it("uses the server's last balance and reason on failure and clears explicitly unsupported data", () => {
    const unavailable = { reason: "probeFailed" as const, message: "查询超时。" };
    const stale = readDeepSeekBalance({
      ...provider,
      usageLimits: { ...limits, balance: savedBalance, unavailable },
    });
    expect(stale).toEqual({
      status: "error",
      balance: savedBalance,
      checkedAt,
      message: "查询超时。",
    });
    expect(describeDeepSeekBalance(stale, "full").title).toContain("查询超时。");
    expect(
      readDeepSeekBalance({ ...provider, usageLimits: { ...limits, unavailable } }),
    ).toMatchObject({
      status: "error",
      balance: undefined,
      message: "查询超时。",
    });
    expect(
      readDeepSeekBalance({
        ...provider,
        usageLimits: {
          ...limits,
          balance: savedBalance,
          unavailable: { reason: "unsupported", message: "此账户无法查询余额。" },
        },
      }),
    ).toEqual({ status: "notChecked", message: "此账户无法查询余额。" });
  });

  it("keeps an unavailable account in the out tier even when the last probe failed", () => {
    const reading = readDeepSeekBalance({
      ...provider,
      usageLimits: {
        ...limits,
        balance: { ...savedBalance, available: false },
        unavailable: { reason: "probeFailed", message: "查询超时。" },
      },
    });
    expect(describeDeepSeekBalance(reading, "full")).toMatchObject({
      label: "已经搁浅",
      color: "var(--error)",
      amount: "余额 ¥48.20",
      failure: "查询超时。",
    });
  });
});
