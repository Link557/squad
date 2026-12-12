import { assert, it } from "@effect/vitest";
import { resolveUsageLimitsAfterProbe } from "@t3tools/provider-core/server/usageLimits";
import * as Effect from "effect/Effect";
import * as Redacted from "effect/Redacted";
import * as TestClock from "effect/testing/TestClock";

import { makeDeepSeekBalanceProbe } from "./balance.ts";

const developerKey = {
  apiKey: Redacted.make("test-developer-key"),
  hasAccount: false,
  unreadable: false,
};
const balance = (currency: string, total: string) => ({
  currency,
  total_balance: total,
  granted_balance: "0.40",
  topped_up_balance: "1.25",
});
const balanceResponse = (available: boolean, ...amounts: Array<ReturnType<typeof balance>>) =>
  Response.json({ is_available: available, balance_infos: amounts });

it.effect("decodes developer balances, preferring CNY and preserving availability", () =>
  Effect.gen(function* () {
    const requests = [
      balanceResponse(false, balance("USD", "6.50"), balance("CNY", "1.65")),
      balanceResponse(true, balance("USD", "6.50")),
    ];
    const probe = yield* makeDeepSeekBalanceProbe(async (url, options) => {
      assert.equal(url, "https://api.deepseek.com/user/balance");
      assert.equal(options?.method, "GET");
      assert.equal(options?.redirect, "error");
      assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer test-developer-key");
      assert.instanceOf(options?.signal, AbortSignal);
      return requests.shift() ?? new Response(null, { status: 500 });
    });
    const { kind, usageLimits: limits } = yield* probe(developerKey);
    assert.equal(kind, "ready");
    assert.deepEqual(limits.balance, {
      currency: "CNY",
      total: 1.65,
      granted: 0.4,
      toppedUp: 1.25,
      available: false,
    });
    assert.deepEqual(limits.windows, []);
    assert.equal((yield* probe(developerKey)).usageLimits.balance?.currency, "USD");
  }),
);

it.effect("keeps the last successful balance and timestamp through same-key failures", () =>
  Effect.gen(function* () {
    const requests = [
      balanceResponse(true, balance("CNY", "1.65")),
      new Response(null, { status: 500 }),
      balanceResponse(true, balance("CNY", "Infinity")),
      new Response("malformed JSON"),
      new Response(null, { status: 500 }),
    ];
    const probe = yield* makeDeepSeekBalanceProbe(
      async () => requests.shift() ?? new Response(null, { status: 500 }),
    );
    const { usageLimits: good } = yield* probe(developerKey);
    yield* TestClock.adjust("10 seconds");
    for (const message of [
      "DeepSeek 余额查询返回 HTTP 500，请稍后刷新重试。",
      "DeepSeek 返回的余额数据无法读取，请稍后刷新重试。",
      "DeepSeek 返回的余额数据无法读取，请稍后刷新重试。",
    ]) {
      const { kind, usageLimits: failure } = yield* probe(developerKey);
      assert.equal(kind, "failed");
      assert.deepEqual(failure, {
        ...good,
        unavailable: { reason: "probeFailed", message },
      });
      assert.deepEqual(resolveUsageLimitsAfterProbe({ published: good, probed: failure }), failure);
    }

    const { usageLimits: rotated } = yield* probe({
      ...developerKey,
      apiKey: Redacted.make("test-rotated-key"),
    });
    assert.isUndefined(rotated.balance);
    assert.notEqual(rotated.checkedAt, good.checkedAt);
    assert.deepEqual(resolveUsageLimitsAfterProbe({ published: good, probed: rotated }), rotated);
  }),
);

it.effect("discards the last balance when the same key is rejected", () =>
  Effect.gen(function* () {
    const requests = [
      balanceResponse(true, balance("CNY", "1.65")),
      new Response(null, { status: 401 }),
      new Response(null, { status: 403 }),
      new Response(null, { status: 502 }),
    ];
    const probe = yield* makeDeepSeekBalanceProbe(
      async () => requests.shift() ?? new Response(null, { status: 500 }),
    );
    const { usageLimits: good } = yield* probe(developerKey);
    yield* TestClock.adjust("10 seconds");
    for (const expected of ["rejected", "rejected", "failed"]) {
      const { kind, usageLimits } = yield* probe(developerKey);
      assert.equal(kind, expected);
      assert.isUndefined(usageLimits.balance);
      assert.notEqual(usageLimits.checkedAt, good.checkedAt);
      assert.deepEqual(
        resolveUsageLimitsAfterProbe({ published: good, probed: usageLimits }),
        usageLimits,
      );
    }
  }),
);

it.effect("reports the account-only state without an HTTP request", () =>
  Effect.gen(function* () {
    let requests = 0;
    const probe = yield* makeDeepSeekBalanceProbe(async () => {
      requests++;
      return new Response(null, { status: 500 });
    });
    const { kind, usageLimits } = yield* probe({ hasAccount: true, unreadable: false });
    assert.equal(kind, "notChecked");
    assert.equal(requests, 0);
    assert.deepEqual(usageLimits.unavailable, {
      reason: "unsupported",
      message: "使用 DeepSeek 账号登录时，需要另行配置开发者 API Key 才能查询余额。",
    });
  }),
);
