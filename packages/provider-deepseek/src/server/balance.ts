import type { ServerProviderBalance, ServerProviderUsageLimits } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import type { readDeepSeekCredentials } from "./credentials.ts";

const Amount = Schema.FiniteFromString;
const BalanceResponse = Schema.Struct({
  is_available: Schema.Boolean,
  balance_infos: Schema.NonEmptyArray(
    Schema.Struct({
      currency: Schema.Trimmed.check(Schema.isNonEmpty()),
      total_balance: Amount,
      granted_balance: Amount,
      topped_up_balance: Amount,
    }),
  ),
});
const decodeBalance = Schema.decodeUnknownSync(BalanceResponse);

type BalanceResult =
  | { readonly kind: "ready"; readonly balance: ServerProviderBalance }
  | { readonly kind: "rejected" | "failed"; readonly message: string };

type BalanceProbeResult =
  | { readonly kind: "ready"; readonly usageLimits: ServerProviderUsageLimits }
  | {
      readonly kind: "rejected" | "failed" | "notChecked";
      readonly usageLimits: ServerProviderUsageLimits & {
        readonly unavailable: { readonly message: string };
      };
    };

export const deepSeekBalanceNotChecked = (
  checkedAt: string,
  message: string,
): BalanceProbeResult => ({
  kind: "notChecked",
  usageLimits: { checkedAt, windows: [], unavailable: { reason: "unsupported", message } },
});

const rejectedKeyMessage =
  "DeepSeek 拒绝了当前的 API Key，请检查 DeepSeek Harness 或 Squad 设置中的密钥后重试。";
const overriddenRejectedKeyMessage = (credentialsPath: string) =>
  `DeepSeek 拒绝了当前生效的 API Key（来自 ${credentialsPath}，它优先于 Squad 设置中的密钥），请更新或移除该文件中的旧密钥后重试。`;
const requestFailedMessage = "暂时无法连接 DeepSeek 查询余额，请检查网络后刷新重试。";

const fetchBalance = (apiKey: Redacted.Redacted<string>, request: typeof fetch) =>
  Effect.tryPromise({
    try: async (signal): Promise<BalanceResult> => {
      const response = await request("https://api.deepseek.com/user/balance", {
        method: "GET",
        headers: { Authorization: `Bearer ${Redacted.value(apiKey)}` },
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(8_000)]),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        return response.status === 401 || response.status === 403
          ? { kind: "rejected", message: rejectedKeyMessage }
          : {
              kind: "failed",
              message: `DeepSeek 余额查询返回 HTTP ${response.status}，请稍后刷新重试。`,
            };
      }
      try {
        const { is_available, balance_infos } = decodeBalance(await response.json());
        const selected =
          balance_infos.find((entry) => entry.currency === "CNY") ?? balance_infos[0];
        return {
          kind: "ready",
          balance: {
            currency: selected.currency,
            total: selected.total_balance,
            granted: selected.granted_balance,
            toppedUp: selected.topped_up_balance,
            available: is_available,
          },
        };
      } catch {
        return { kind: "failed", message: "DeepSeek 返回的余额数据无法读取，请稍后刷新重试。" };
      }
    },
    catch: () => ({ kind: "failed", message: requestFailedMessage }) as const,
  }).pipe(Effect.catch(Effect.succeed));

export const makeDeepSeekBalanceProbe = Effect.fn("DeepSeek.makeBalanceProbe")(function* (
  request: typeof fetch = fetch,
) {
  const lastSuccess = yield* Ref.make<
    | {
        readonly key: Redacted.Redacted<string>;
        readonly limits: ServerProviderUsageLimits;
      }
    | undefined
  >(undefined);

  // The managed snapshot serializes each instance's checks and coalesces post-turn refreshes.
  return Effect.fn("DeepSeek.checkBalance")(function* (
    credentials: Effect.Success<ReturnType<typeof readDeepSeekCredentials>>,
  ): Effect.fn.Return<BalanceProbeResult> {
    const { apiKey, hasAccount, unreadable } = credentials;
    if (apiKey === undefined) {
      yield* Ref.set(lastSuccess, undefined);
      const checkedAt = DateTime.formatIso(yield* DateTime.now);
      return deepSeekBalanceNotChecked(
        checkedAt,
        unreadable
          ? "无法读取 DeepSeek Harness 凭证，请检查登录状态或在设置中配置 API Key。"
          : hasAccount
            ? "使用 DeepSeek 账号登录时，需要另行配置开发者 API Key 才能查询余额。"
            : "请在欢迎页或设置中填写 DeepSeek API Key，以查询余额。",
      );
    }

    const previous = yield* Ref.get(lastSuccess);
    const retained =
      previous !== undefined && Redacted.value(apiKey) === Redacted.value(previous.key)
        ? previous.limits
        : undefined;
    const result = yield* fetchBalance(apiKey, request);
    const checkedAt = DateTime.formatIso(yield* DateTime.now);
    if (result.kind !== "ready") {
      if (result.kind === "rejected" || retained === undefined) {
        yield* Ref.set(lastSuccess, undefined);
      }
      const message =
        result.kind === "rejected" && credentials.envApiKeyOverridden
          ? overriddenRejectedKeyMessage(credentials.credentialsPath ?? "~/.dsh/.credentials.yaml")
          : result.message;
      return {
        kind: result.kind,
        usageLimits: {
          ...((result.kind === "failed" ? retained : undefined) ?? { checkedAt, windows: [] }),
          unavailable: { reason: "probeFailed", message },
        },
      };
    }

    const usageLimits = { checkedAt, windows: [], balance: result.balance };
    yield* Ref.set(lastSuccess, { key: apiKey, limits: usageLimits });
    return { kind: "ready", usageLimits };
  });
});
