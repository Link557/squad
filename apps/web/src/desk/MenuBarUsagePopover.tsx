/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese menu bar popover UI copy */
import { useAtomValue } from "@effect/atom-react";
import type { ProviderDriverKind } from "@t3tools/contracts";
import { settlePromise } from "@t3tools/client-runtime/state/runtime";
import { refreshUsageLimits } from "@t3tools/client-runtime/state/usage";
import { formatTokens, formatUsd, makeWindow } from "@t3tools/shared/usageFormat";
import {
  collectLimitAccounts,
  collectLimitPools,
  displayLimitWindows,
  paceRemainingPercent,
  remainingPercent,
  type LimitPool,
  type LimitPoolWindow,
} from "@t3tools/shared/usageLimits";
import { formatResetsIn } from "@t3tools/shared/usageLimitsCopy";
import type { MergedUsage } from "@t3tools/shared/usageMerge";
import { useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useLocale, useMessages } from "gt-react";
import { ArrowUpRightIcon, RotateCwIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ProviderInstanceIcon } from "../components/chat/ProviderInstanceIcon";
import { providerClients } from "../components/settings/providerDriverMeta";
import {
  barColor,
  PROVIDER_PRESENTATION,
  providersWithUsage,
  rankProvidersByMetric,
} from "../components/usage/usageProviders";
import { cn } from "../lib/utils";
import { environmentPresentations } from "../state/presentation";
import { serverEnvironment } from "../state/server";
import { useUsage } from "../state/usage";
import { useAtomCommand } from "../state/use-atom-command";

import { agentForDriver } from "./agents/registry";

export type MenuBarUsageTab = "cost" | "tokens" | "limits";

const MENU_BAR_TABS: ReadonlyArray<{ readonly id: MenuBarUsageTab; readonly label: string }> = [
  { id: "cost", label: "费用" },
  { id: "tokens", label: "token" },
  { id: "limits", label: "限制" },
];

const SQUAD_LEFT_PUZZLE_PATH =
  "M1 4.2C1 3.54 1.54 3 2.2 3H7.45V5.75C7.82 5.42 8.26 5.25 8.75 5.25C9.58 5.25 10.2 5.88 10.2 6.7C10.2 7.52 9.58 8.15 8.75 8.15C8.26 8.15 7.82 7.98 7.45 7.65V12.8C7.45 13.46 6.91 14 6.25 14H2.2C1.54 14 1 13.46 1 12.8V4.2ZM3.05 6.85V8.95H4.15V6.85H3.05ZM5.15 6.85V8.95H6.25V6.85H5.15Z";

const SQUAD_RIGHT_PUZZLE_PATH =
  "M9.75 3C9.75 1.85 10.55 1 11.65 1C12.75 1 13.55 1.85 13.55 3H13.8C14.46 3 15 3.54 15 4.2V12.8C15 13.46 14.46 14 13.8 14H8.6V8.95C9.02 9.15 9.48 9.2 9.95 9.05C10.82 8.77 11.35 7.82 11.35 6.7C11.35 5.58 10.82 4.63 9.95 4.35C9.48 4.2 9.02 4.25 8.6 4.45V3H9.75ZM9.75 10.2V11.15H10.65V12.05H9.75V13H10.75L11.8 11.6L10.75 10.2H9.75ZM12.3 12.05V13H14.1V12.05H12.3Z";

function SquadMenuBarMark({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
    >
      <path d={SQUAD_LEFT_PUZZLE_PATH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
      <path d={SQUAD_RIGHT_PUZZLE_PATH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
    </svg>
  );
}

function MenuBarProviderIcon({
  driver,
  label,
}: {
  readonly driver: ProviderDriverKind;
  readonly label: string;
}) {
  const Icon = agentForDriver(driver)?.MenuBarIcon;
  if (Icon) return <Icon />;
  return (
    <ProviderInstanceIcon
      driverKind={driver}
      displayName={label}
      indicatorBackground="var(--background)"
      className="size-5 shrink-0"
      iconClassName="size-4 text-foreground/80"
    />
  );
}

function providerDisplayName(driver: ProviderDriverKind): string {
  const agent = agentForDriver(driver);
  return agent?.quotaName ?? agent?.label ?? providerClients.get(driver)?.label ?? String(driver);
}

function paceGapStyles(timeLeft: number | null) {
  if (timeLeft === null) return null;
  const at = `clamp(4px, ${timeLeft}%, calc(100% - 4px))`;
  const left = `calc(${at} - 3px)`;
  const right = `calc(${at} + 3px)`;
  const near = "-1px";
  const far = "calc(100% + 1px)";
  return {
    tick: { left: at },
    gap: {
      clipPath: `polygon(${near} ${near}, ${left} ${near}, ${left} ${far}, ${right} ${far}, ${right} ${near}, ${far} ${near}, ${far} ${far}, ${near} ${far})`,
    },
  };
}

function LimitWindowRow({
  window,
  tint,
  now,
}: {
  readonly window: LimitPoolWindow;
  readonly tint: string;
  readonly now: number;
}) {
  const m = useMessages();
  const primaryMember = window.members[0];
  const remaining = primaryMember
    ? remainingPercent(primaryMember.window)
    : window.remainingPercent;
  const paceLeft = primaryMember ? paceRemainingPercent(primaryMember.window, now) : null;
  const pace = paceGapStyles(paceLeft);
  const resetText = primaryMember ? formatResetsIn(primaryMember.window, now, m, "refill") : null;

  return (
    <div className="flex flex-col gap-1.5" data-limit-window={window.id}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-medium text-foreground">{window.label}</span>
        <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
          <span className="text-sm font-semibold text-foreground">{remaining}%</span>
          {resetText ? <span className="text-xs text-muted-foreground">{resetText}</span> : null}
        </span>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full">
        <div
          aria-hidden
          className="absolute inset-0 overflow-hidden rounded-full"
          style={pace?.gap}
        >
          <div
            className="absolute inset-0 rounded-full"
            style={{
              backgroundColor: `color-mix(in oklab, ${tint} 12%, var(--muted))`,
              backgroundImage: `repeating-linear-gradient(135deg, transparent 0 2px, color-mix(in oklab, ${tint} 34%, transparent) 2px 3.2px, transparent 3.2px 6.5px)`,
            }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${remaining}%`, backgroundColor: tint }}
          />
        </div>
        {pace ? (
          <span
            aria-hidden
            data-pace-tick=""
            className="absolute inset-y-px w-0.5 -translate-x-1/2 rounded-full bg-foreground"
            style={pace.tick}
          />
        ) : null}
      </div>
    </div>
  );
}

function LimitsTabView({
  pools,
  now,
}: {
  readonly pools: readonly LimitPool[];
  readonly now: number;
}) {
  if (pools.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center px-2 py-10 text-center">
        <p className="text-sm leading-relaxed text-muted-foreground">
          当前还没有可展示的订阅额度。连接支持额度查询的提供方后，这里会实时显示剩余配额。
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {pools.map((pool) => {
        const label = providerDisplayName(pool.driver);
        const tint = barColor(pool.driver, "menuBar");
        const windows = displayLimitWindows(pool);
        return (
          <section
            key={pool.driver}
            className="flex flex-col gap-2.5"
            data-limit-provider={pool.driver}
          >
            <div className="flex items-center gap-2">
              <MenuBarProviderIcon driver={pool.driver} label={label} />
              <h2 className="text-sm font-semibold tracking-tight text-foreground">{label}</h2>
            </div>
            <div className="flex flex-col gap-3">
              {windows.map((window) => (
                <LimitWindowRow
                  key={`${window.kind}:${window.id}`}
                  window={window}
                  tint={tint}
                  now={now}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function UsageMetricTabView({
  metric,
  usage,
  isPending,
}: {
  readonly metric: "cost" | "tokens";
  readonly usage: MergedUsage | null;
  readonly isPending: boolean;
}) {
  const locale = useLocale();

  if (isPending && usage === null) {
    return (
      <div className="flex flex-1 items-center justify-center px-2 py-10 text-center">
        <p className="text-sm text-muted-foreground">正在汇总最近 7 天的用量数据…</p>
      </div>
    );
  }

  if (usage === null || (usage.totalTokens === 0 && usage.costUsd === 0)) {
    return (
      <div className="flex flex-1 items-center justify-center px-2 py-10 text-center">
        <p className="text-sm leading-relaxed text-muted-foreground">
          最近 7 天暂无可统计的{metric === "cost" ? "费用" : " token "}
          记录。开始对话后这里会自动更新。
        </p>
      </div>
    );
  }

  const activeProviders = providersWithUsage(usage.providers);
  const rankedProviders = rankProvidersByMetric(activeProviders, usage.providers, metric);
  const latestDay = usage.daily.at(-1);
  const cacheTotal = usage.uncachedInputTokens + usage.cachedInputTokens;
  const cacheHitRate =
    cacheTotal > 0 ? Math.round((usage.cachedInputTokens / cacheTotal) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5 rounded-xl bg-muted/45 px-3.5 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {metric === "cost" ? formatUsd(usage.costUsd, locale) : formatTokens(usage.totalTokens)}
          </span>
          <span className="text-xs text-muted-foreground">最近 7 天</span>
        </div>
        {metric === "cost" ? (
          <p className="text-sm text-muted-foreground">
            API 估算 · {usage.sessions} 次会话
            {latestDay ? ` · 今日 ${formatUsd(latestDay.costUsd, locale)}` : ""}
            {usage.costQuality.cacheSavingsUsd > 0.01
              ? ` · 缓存节省 ${formatUsd(usage.costQuality.cacheSavingsUsd, locale)}`
              : ""}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            输入 {formatTokens(usage.uncachedInputTokens)} · 缓存{" "}
            {formatTokens(usage.cachedInputTokens)}
            {cacheHitRate > 0 ? ` (${cacheHitRate}%)` : ""} · 输出{" "}
            {formatTokens(usage.outputTokens)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3.5">
        {rankedProviders.map((provider) => {
          const totals = usage.providers.find((entry) => entry.provider === provider);
          const share = metric === "cost" ? (totals?.costShare ?? 0) : (totals?.tokenShare ?? 0);
          const pct = Math.round(share * 100);
          const presentation = PROVIDER_PRESENTATION[provider];
          const tint = barColor(presentation.driverKind, "menuBar");
          return (
            <div key={provider} className="flex flex-col gap-1.5" data-usage-provider={provider}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <MenuBarProviderIcon
                    driver={presentation.driverKind}
                    label={presentation.label}
                  />
                  <span className="truncate text-sm font-medium text-foreground">
                    {presentation.label}
                  </span>
                </div>
                <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                  <span className="text-sm font-semibold text-foreground">
                    {metric === "cost"
                      ? formatUsd(totals?.costUsd ?? 0, locale)
                      : formatTokens(totals?.totalTokens ?? 0)}
                  </span>
                  <span className="text-xs text-muted-foreground">{pct}%</span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(pct, pct > 0 ? 3 : 0)}%`, backgroundColor: tint }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface MenuBarUsagePopoverViewProps {
  readonly pools: readonly LimitPool[];
  readonly usage: MergedUsage | null;
  readonly isUsagePending?: boolean;
  readonly now: number;
  readonly initialTab?: MenuBarUsageTab;
  readonly isRefreshing?: boolean;
  readonly onRefresh: (tab: MenuBarUsageTab) => void;
  readonly onOpenUsagePage: () => void;
}

export function MenuBarUsagePopoverView({
  pools,
  usage,
  isUsagePending = false,
  now,
  initialTab = "limits",
  isRefreshing = false,
  onRefresh,
  onOpenUsagePage,
}: MenuBarUsagePopoverViewProps) {
  const [activeTab, setActiveTab] = useState<MenuBarUsageTab>(initialTab);
  const refreshLabel = activeTab === "limits" ? "刷新额度" : "刷新用量";

  return (
    <div
      lang="zh-CN"
      className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground select-none"
    >
      <header className="drag-region flex shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
        <div className="flex items-center gap-2">
          <SquadMenuBarMark className="size-4 text-foreground" />
          <span className="text-sm font-semibold tracking-tight text-foreground">Squad</span>
        </div>
        <div
          role="tablist"
          aria-label="用量视图切换"
          className="inline-flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/70 p-0.5"
        >
          {MENU_BAR_TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  selected
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-1.5 pb-3.5">
        {activeTab === "limits" ? (
          <LimitsTabView pools={pools} now={now} />
        ) : (
          <UsageMetricTabView metric={activeTab} usage={usage} isPending={isUsagePending} />
        )}
      </main>

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border/60 px-4 py-2.5">
        <button
          type="button"
          onClick={() => onRefresh(activeTab)}
          disabled={isRefreshing}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground disabled:opacity-50"
        >
          <RotateCwIcon
            className={cn("size-3.5", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          <span>{refreshLabel}</span>
        </button>
        <button
          type="button"
          onClick={onOpenUsagePage}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-sm font-medium text-foreground transition-colors hover:bg-muted/60"
        >
          <span>打开用量页</span>
          <ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
}

export function MenuBarUsagePopover() {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const [window7d, setWindow7d] = useState(() => makeWindow(7));
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  const presentations = useAtomValue(environmentPresentations.presentationsAtom);
  const presentationsWithProviders = useAtomValue(
    environmentPresentations.presentationsWithProvidersAtom,
  );
  const refreshProviders = useAtomCommand(serverEnvironment.refreshProviders, {
    reportFailure: false,
  });
  const usage = useUsage(window7d);

  const accounts = collectLimitAccounts(presentationsWithProviders).filter(
    (account) => account.driver !== "deepseek",
  );
  const pools = collectLimitPools(accounts, now);

  const refreshLimits = (automatic = false) =>
    settlePromise(() =>
      Promise.all(
        Array.from(presentations, ([environmentId, presentation]) => {
          if (presentation.connection.phase === "connected" && presentation.serverConfig !== null) {
            return refreshUsageLimits(
              environmentId,
              () => refreshProviders({ environmentId, input: {} }),
              automatic,
            );
          }
        }),
      ),
    ).then((result) => {
      setNow(Date.now());
      if (!AsyncResult.isSuccess(result)) return;
    });

  const handleFocusRefresh = useEffectEvent(() => {
    setNow(Date.now());
    void refreshLimits(true);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- refreshes limits and countdown clock whenever the popover gains window focus
  useEffect(() => {
    window.addEventListener("focus", handleFocusRefresh);
    return () => window.removeEventListener("focus", handleFocusRefresh);
  }, []);

  const handleRefresh = (tab: MenuBarUsageTab) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setIsRefreshing(true);
    if (tab === "limits") {
      void refreshLimits(false).finally(() => {
        refreshingRef.current = false;
        setIsRefreshing(false);
      });
      return;
    }
    const nextWindow = makeWindow(7);
    setWindow7d(nextWindow);
    void usage.refresh(nextWindow).finally(() => {
      setNow(Date.now());
      refreshingRef.current = false;
      setIsRefreshing(false);
    });
  };

  const handleOpenUsagePage = () => {
    const openViaDesktop = window.desktopBridge?.openUsagePage;
    if (openViaDesktop) {
      void openViaDesktop();
      return;
    }
    void navigate({ to: "/usage" });
  };

  return (
    <MenuBarUsagePopoverView
      pools={pools}
      usage={usage.shown?.merged ?? null}
      isUsagePending={usage.isPending}
      now={now}
      isRefreshing={isRefreshing}
      onRefresh={handleRefresh}
      onOpenUsagePage={handleOpenUsagePage}
    />
  );
}
