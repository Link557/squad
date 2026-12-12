import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import { ProviderInstanceId, ProviderSessionId, ThreadId } from "@t3tools/contracts";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import { writeFakeCli } from "@t3tools/provider-testing/fakeCli";
import * as TestProviderHost from "@t3tools/provider-testing/TestProviderHost";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import { afterEach, vi } from "vite-plus/test";

import { DEEPSEEK_DEFAULT_MODEL } from "./catalog.ts";
import { DeepSeekDriver } from "./driver.ts";

const layer = TestProviderHost.layer({
  runBackgroundWork: false,
  compatibility: (_driver, version) =>
    Effect.succeed(
      version === "0.1.0"
        ? {
            status: "broken",
            message: null,
            recommendedVersion: "0.2.2",
            recommendedRange: null,
          }
        : undefined,
    ),
}).pipe(
  Layer.provideMerge(
    Layer.mergeAll(NodeServices.layer, IdAllocator.layer, McpProviderSessions.layer),
  ),
  Layer.provideMerge(NodeCrypto.layer),
);

const refreshSnapshot = Effect.fn("DeepSeekDriverTest.refreshSnapshot")(function* (input: {
  readonly version: string | null;
  readonly account?: boolean;
}) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const home = yield* fs.makeTempDirectoryScoped();
  const dshHome = path.join(home, ".dsh");
  yield* fs.makeDirectory(dshHome);
  yield* fs.writeFileString(
    path.join(dshHome, ".credentials.yaml"),
    [
      "version: 1",
      ...(input.account
        ? ["records: {deepseek-account-platform/default: {kind: grant, payload: {}}}"]
        : []),
      "refs: {DEEPSEEK_API_KEY: test-key}",
    ].join("\n"),
  );
  const binaryPath =
    input.version === null
      ? path.join(home, "missing-dsh")
      : writeFakeCli({
          directory: home,
          name: "dsh",
          source: `if (process.argv[2] !== "--version") process.exit(1); console.log(${JSON.stringify(input.version)});`,
        });
  const instance = yield* DeepSeekDriver.create({
    instanceId: ProviderInstanceId.make("deepseek-test"),
    displayName: undefined,
    enabled: true,
    environment: [],
    config: { ...DeepSeekDriver.defaultConfig(), binaryPath },
  }).pipe(
    Effect.provideService(HostProcess.HomeDirectory, home),
    Effect.provideService(HostProcess.Environment, { DSH_HOME: dshHome, PATH: HOST_PATH }),
  );
  return yield* instance.snapshot.refresh;
});

const HOST_PATH = process.env.PATH;

afterEach(() => vi.unstubAllGlobals());

it.live.each([401, 403])("requires sign-in after HTTP %s when only a key is configured", (status) =>
  Effect.gen(function* () {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status })),
    );
    const snapshot = yield* refreshSnapshot({ version: "0.2.2" });
    expect(snapshot.status).toBe("warning");
    expect(snapshot.auth.status).toBe("unauthenticated");
    expect(snapshot.usageLimits?.unavailable).toEqual({
      reason: "probeFailed",
      message: expect.stringContaining("DeepSeek 拒绝了当前的 API Key"),
    });
    expect(snapshot.message).toBe(snapshot.usageLimits?.unavailable?.message);
  }).pipe(Effect.provide(layer)),
);

it.live(
  "keeps rejected-key account fallback across transient errors and drops it immediately when the key changes",
  () =>
    Effect.gen(function* () {
      let balanceResponse: () => Response = () => new Response(null, { status: 401 });
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => balanceResponse()),
      );
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const home = yield* fs.makeTempDirectoryScoped();
      const dshHome = path.join(home, "custom-dsh");
      const credentialsPath = path.join(dshHome, ".credentials.yaml");
      const trace = path.join(home, "acp-trace");
      yield* fs.makeDirectory(dshHome, { recursive: true });
      const writeCredentials = (apiKey: string) =>
        fs.writeFileString(
          credentialsPath,
          [
            "version: 1",
            "records: {deepseek-account-platform/default: {kind: grant, payload: {}}}",
            `refs: {DEEPSEEK_API_KEY: ${apiKey}}`,
          ].join("\n"),
        );
      yield* writeCredentials("stale-file-key");
      const binaryPath = writeFakeCli({
        directory: home,
        name: "dsh",
        env: { TEST_TRACE_FILE: trace },
        source: `
          import { appendFileSync, readFileSync } from "node:fs";
          import { createInterface } from "node:readline";
          const args = process.argv.slice(2);
          if (args[0] === "--version") { console.log("0.2.2"); process.exit(0); }
          const patchIdx = args.indexOf("--patch");
          const patch = patchIdx !== -1 ? JSON.parse(readFileSync(args[patchIdx + 1], "utf8")) : [];
          appendFileSync(process.env.TEST_TRACE_FILE, JSON.stringify(patch) + "\\n");
          const account = '["deepseek-account","deepseek-v4-flash"]';
          const write = (msg) => console.log(JSON.stringify({ jsonrpc: "2.0", ...msg }));
          for await (const line of createInterface({ input: process.stdin })) {
            const { id, method } = JSON.parse(line);
            if (method === "initialize") write({ id, result: { protocolVersion: 1, authMethods: [], agentCapabilities: { sessionCapabilities: { close: {}, list: {}, resume: {} } } } });
            else if (method === "session/new") write({ id, result: { sessionId: "s1", configOptions: [{ id: "model", name: "Model", category: "model", type: "select", currentValue: account, options: [{ group: "deepseek-account", name: "Account", options: [{ value: account, name: "Flash" }] }] }] } });
            else if (method === "session/close") write({ id, result: {} });
          }
        `,
      });
      const instanceId = ProviderInstanceId.make("deepseek-account-fallback");
      const instance = yield* DeepSeekDriver.create({
        instanceId,
        displayName: undefined,
        enabled: true,
        environment: [{ name: "DEEPSEEK_API_KEY", value: "fresh-instance-key", sensitive: true }],
        config: { ...DeepSeekDriver.defaultConfig(), binaryPath },
      }).pipe(
        Effect.provideService(HostProcess.HomeDirectory, home),
        Effect.provideService(HostProcess.Environment, { DSH_HOME: dshHome, PATH: HOST_PATH }),
      );
      const launchChatSession = (suffix: string) =>
        Effect.scoped(
          Effect.gen(function* () {
            const threadId = ThreadId.make(`thread-${suffix}`);
            const modelSelection = {
              provider: "deepseek" as const,
              instanceId,
              model: DEEPSEEK_DEFAULT_MODEL,
            };
            const runtimePolicy = {
              runtimeMode: "full-access" as const,
              interactionMode: "default" as const,
              cwd: home,
            };
            const session = yield* instance.orchestrationAdapter.openSession({
              threadId,
              providerSessionId: ProviderSessionId.make(`session-${suffix}`),
              modelSelection,
              runtimePolicy,
            });
            yield* session.ensureThread({
              threadId,
              modelSelection,
              runtimePolicy,
            });
          }),
        );
      const readPatches = () =>
        fs.readFileString(trace).pipe(
          Effect.map((content) =>
            content
              .trim()
              .split("\n")
              .map(
                (line) =>
                  JSON.parse(line) as ReadonlyArray<{
                    readonly id?: string;
                    readonly config?: { readonly provider?: string };
                  }>,
              ),
          ),
        );
      const hasAccountPatch = (
        patch: ReadonlyArray<{
          readonly id?: string;
          readonly config?: { readonly provider?: string };
        }>,
      ) =>
        patch.some((entry) => entry.id === "acp" && entry.config?.provider === "deepseek-account");

      // 1. 401 on stale-file-key -> account auth, message cites resolved DSH_HOME file, chat ACP uses account patch.
      const rejectedSnapshot = yield* instance.snapshot.refresh;
      expect(rejectedSnapshot.status).toBe("ready");
      expect(rejectedSnapshot.modelsIncomplete).toBe(true);
      expect(rejectedSnapshot.auth).toEqual({
        status: "authenticated",
        label: "DeepSeek account",
      });
      expect(rejectedSnapshot.usageLimits?.unavailable?.message).toContain(credentialsPath);
      yield* launchChatSession("after-401");

      // 2. Transient 503 on same stale-file-key -> keeps account auth and chat ACP account patch.
      balanceResponse = () => new Response(null, { status: 503 });
      const transientSnapshot = yield* instance.snapshot.refresh;
      expect(transientSnapshot.modelsIncomplete).toBe(false);
      expect(transientSnapshot.status).toBe("ready");
      expect(transientSnapshot.auth).toEqual({
        status: "authenticated",
        label: "DeepSeek account",
      });
      expect(transientSnapshot.usageLimits?.unavailable?.message).toContain("HTTP 503");
      yield* launchChatSession("after-503");

      // 3. Replacing stale-file-key BEFORE next refresh immediately stops applying the old account patch.
      yield* writeCredentials("rotated-file-key");
      yield* launchChatSession("after-rotate-before-refresh");

      const patches = yield* readPatches();
      expect(patches).toHaveLength(3);
      expect(hasAccountPatch(patches[0]!)).toBe(true);
      expect(hasAccountPatch(patches[1]!)).toBe(true);
      expect(hasAccountPatch(patches[2]!)).toBe(false);

      // 4. Subsequent 200 refresh clears rejection and switches snapshot back to API key auth.
      balanceResponse = () =>
        Response.json({
          is_available: true,
          balance_infos: [
            {
              currency: "CNY",
              total_balance: "12.50",
              granted_balance: "0.00",
              topped_up_balance: "12.50",
            },
          ],
        });
      expect(instance.usageRefreshPolicy).toBe("turn-committed");
      yield* instance.snapshot.refreshUsage!();
      const recoveredSnapshot = yield* instance.snapshot.getSnapshot;
      expect(recoveredSnapshot.status).toBe("ready");
      expect(recoveredSnapshot.auth).toEqual({
        status: "authenticated",
        type: "api_key",
        label: "DeepSeek API key",
      });
      expect(recoveredSnapshot.usageLimits?.balance?.total).toBe(12.5);
    }).pipe(Effect.provide(layer)),
);

it.live.each([
  {
    name: "HTTP 503",
    request: async () => new Response(null, { status: 503 }),
    message: "HTTP 503",
  },
  {
    name: "network error",
    request: async () => {
      throw new TypeError("network unavailable");
    },
    message: "请检查网络",
  },
  {
    name: "timeout",
    request: async () => {
      throw new DOMException("deadline exceeded", "TimeoutError");
    },
    message: "请检查网络",
  },
])("keeps the configured auth on a temporary $name", ({ request, message }) =>
  Effect.gen(function* () {
    vi.stubGlobal("fetch", vi.fn(request));
    const snapshot = yield* refreshSnapshot({ version: "0.2.2" });
    expect(snapshot.status).toBe("ready");
    expect(snapshot.auth).toMatchObject({ status: "authenticated", type: "api_key" });
    expect(snapshot.usageLimits?.unavailable).toEqual({
      reason: "probeFailed",
      message: expect.stringContaining(message),
    });
  }).pipe(Effect.provide(layer)),
);

it.live.each([
  { name: "missing CLI", version: null, installed: false, message: "请安装后刷新" },
  {
    name: "unreadable version",
    version: "unknown",
    installed: true,
    message: "请检查设置中的 CLI 路径",
  },
  {
    name: "unsupported CLI",
    version: "0.1.0",
    installed: true,
    message: "请升级 DeepSeek Harness",
  },
])("skips the balance request with a $name", ({ version, installed, message }) =>
  Effect.gen(function* () {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    const snapshot = yield* refreshSnapshot({ version });
    expect(request).not.toHaveBeenCalled();
    expect(snapshot.installed).toBe(installed);
    expect(snapshot.status).toBe("error");
    expect(snapshot.auth.status).toBe("unknown");
    expect(snapshot.usageLimits?.unavailable).toEqual({
      reason: "unsupported",
      message: expect.stringContaining(message),
    });
  }).pipe(Effect.provide(layer)),
);
