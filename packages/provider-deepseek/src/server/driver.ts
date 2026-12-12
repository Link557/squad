import {
  AcpRegistryOperationError,
  TextGenerationError,
  type ServerProviderAuth,
} from "@t3tools/contracts";
import {
  defaultProviderContinuationIdentity,
  type ProviderDriver,
  type ProviderInstance,
} from "@t3tools/provider-core/server/driver";
import { ProviderDriverError } from "@t3tools/provider-core/server/errors";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import { withInstanceIdentity } from "@t3tools/provider-core/server/instanceIdentity";
import { makeManagedServerProvider } from "@t3tools/provider-core/server/managedProvider";
import { makeManualOnlyProviderMaintenanceCapabilities } from "@t3tools/provider-core/server/maintenanceResolver";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import {
  haveProviderSnapshotSettingsChanged,
  makeProviderSnapshotSettingsSource,
} from "@t3tools/provider-core/server/snapshotSettings";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { DEEPSEEK_INSTALL_COMMAND, DeepSeekSettings } from "../settings.ts";
import { listDeepSeekSessions, probeDeepSeekModels } from "./acpSupport.ts";
import { makeDeepSeekAdapter } from "./adapter.ts";
import { deepSeekBalanceNotChecked, makeDeepSeekBalanceProbe } from "./balance.ts";
import { DEEPSEEK_DEFAULT_MODEL, makeDeepSeekCatalog } from "./catalog.ts";
import { readDeepSeekCredentials } from "./credentials.ts";
import {
  DEEPSEEK_DRIVER,
  deepSeekSnapshot,
  deepSeekVersion,
  deepSeekVersionFailure,
} from "./status.ts";

const maintenance = makeManualOnlyProviderMaintenanceCapabilities({
  provider: DEEPSEEK_DRIVER,
  packageName: "@deepseek-ai/dsh",
  manualCommand: DEEPSEEK_INSTALL_COMMAND,
});

const unsupportedTextGeneration = (operation: string) => () =>
  Effect.fail(
    new TextGenerationError({
      operation,
      detail: "DeepSeek Harness does not provide application text generation.",
    }),
  );

const unsupportedAcpOperation =
  (
    reason: "logout_unsupported" | "session_delete_unsupported" | "providers_unsupported",
    message: string,
  ) =>
  () =>
    Effect.fail(new AcpRegistryOperationError({ reason, message }));

const decodeDeepSeekSettings = Schema.decodeSync(DeepSeekSettings);
export type DeepSeekDriverEnv =
  | Exclude<Effect.Services<ReturnType<typeof makeDeepSeekAdapter>>, import("effect/Scope").Scope>
  | ProviderHost.ProviderHost
  | SecureRandom.SecureRandom;

export const DeepSeekDriver: ProviderDriver<DeepSeekSettings, DeepSeekDriverEnv> = {
  driverKind: DEEPSEEK_DRIVER,
  metadata: { displayName: "DeepSeek", supportsMultipleInstances: true },
  configSchema: DeepSeekSettings,
  defaultConfig: () => decodeDeepSeekSettings({}),
  create: Effect.fn("DeepSeekDriver.create")(function* (input) {
    const { instanceId, displayName, accentColor, enabled, config } = input;
    const host = yield* ProviderHost.ProviderHost;
    const home = yield* HostProcess.HomeDirectory;
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const secureRandom = yield* SecureRandom.SecureRandom;
    const environment = yield* mergeProviderInstanceEnvironment(
      input.environment,
      yield* HostProcess.Environment,
    );
    const settings = {
      ...config,
      enabled,
      binaryPath: expandHomePath(config.binaryPath, home),
    };
    const rejectedApiKeyRef = yield* Ref.make<Redacted.Redacted<string> | undefined>(undefined);
    const runtimeContext = {
      settings,
      environment,
      home,
      hostCwd: host.paths.cwd,
      compatibility: host.compatibility,
      rejectedApiKey: Ref.get(rejectedApiKeyRef),
    };
    const catalog = yield* makeDeepSeekCatalog();
    const balance = yield* makeDeepSeekBalanceProbe();
    const continuationIdentity = defaultProviderContinuationIdentity({
      driverKind: DEEPSEEK_DRIVER,
      instanceId,
    });
    const stamp = withInstanceIdentity({
      instanceId,
      driverKind: DEEPSEEK_DRIVER,
      displayName,
      accentColor,
      continuationGroupKey: continuationIdentity.continuationKey,
    });
    const modelsIncomplete = (models: Effect.Success<typeof catalog.get>) =>
      models.length === 1 && models[0]?.slug === DEEPSEEK_DEFAULT_MODEL;
    const makeSnapshot = (
      checkedAt: string,
      models: Effect.Success<typeof catalog.get>,
      probe: Parameters<typeof deepSeekSnapshot>[3],
    ) =>
      stamp({
        ...deepSeekSnapshot(settings, checkedAt, models, probe),
        modelsIncomplete: modelsIncomplete(models),
      });
    const snapshotSettings = yield* makeProviderSnapshotSettingsSource(settings);

    const checkProvider = Effect.gen(function* () {
      const checkedAt = DateTime.formatIso(yield* DateTime.now);
      const models = yield* catalog.get;
      const unknownAuth = { status: "unknown" } as const;
      if (!settings.enabled) {
        return makeSnapshot(checkedAt, models, {
          installed: false,
          version: null,
          status: "warning",
          auth: unknownAuth,
        });
      }
      const { installed, version } = yield* deepSeekVersion(settings, environment);
      if (!installed) {
        const message = "未找到 DeepSeek Harness，请安装后刷新。";
        return makeSnapshot(checkedAt, models, {
          installed,
          version,
          status: "error",
          auth: unknownAuth,
          message,
          usageLimits: deepSeekBalanceNotChecked(checkedAt, message).usageLimits,
        });
      }
      const advisory =
        version === null ? undefined : yield* host.compatibility(DEEPSEEK_DRIVER, version);
      const versionFailure = deepSeekVersionFailure(version, advisory);
      if (versionFailure !== undefined) {
        const message =
          version === null
            ? "无法读取 DeepSeek Harness 的版本，请检查设置中的 CLI 路径后刷新。"
            : "当前版本不支持 ACP，请升级 DeepSeek Harness 后刷新。";
        return makeSnapshot(checkedAt, models, {
          installed,
          version,
          status: "error",
          auth: unknownAuth,
          message,
          usageLimits: deepSeekBalanceNotChecked(checkedAt, message).usageLimits,
        });
      }

      const credentials = yield* readDeepSeekCredentials(environment, home, host.paths.cwd);
      const { kind, usageLimits } = yield* balance(credentials);
      const previousRejected = yield* Ref.get(rejectedApiKeyRef);
      const sameRejectedKey =
        credentials.apiKey !== undefined &&
        previousRejected !== undefined &&
        Redacted.value(credentials.apiKey) === Redacted.value(previousRejected);
      let effectiveKeyRejected = false;
      if (credentials.apiKey === undefined || kind === "ready") {
        yield* Ref.set(rejectedApiKeyRef, undefined);
      } else if (kind === "rejected") {
        yield* Ref.set(rejectedApiKeyRef, credentials.apiKey);
        effectiveKeyRejected = true;
      } else if (sameRejectedKey) {
        effectiveKeyRejected = true;
      } else {
        yield* Ref.set(rejectedApiKeyRef, undefined);
      }
      const auth: ServerProviderAuth =
        credentials.apiKey !== undefined && !effectiveKeyRejected
          ? { status: "authenticated", type: "api_key", label: "DeepSeek API key" }
          : credentials.hasAccount
            ? { status: "authenticated", label: "DeepSeek account" }
            : {
                status:
                  credentials.unreadable && !effectiveKeyRejected ? "unknown" : "unauthenticated",
              };
      const snapshot = makeSnapshot(checkedAt, models, {
        installed,
        version,
        status: auth.status === "authenticated" ? "ready" : "warning",
        auth,
        ...(auth.status === "unknown"
          ? { message: "无法读取 DeepSeek Harness 凭证，请检查登录状态或在设置中配置 API Key。" }
          : auth.status === "unauthenticated"
            ? {
                message: effectiveKeyRejected
                  ? (usageLimits.unavailable?.message ??
                    "DeepSeek 拒绝了当前的 API Key，请检查 DeepSeek Harness 或 Squad 设置中的密钥后重试。")
                  : "请登录 DeepSeek 或填写 API Key。",
              }
            : {}),
        usageLimits,
      });
      return {
        ...snapshot,
        nativeSessions: { canList: true, canLoad: false, canResume: true, canDelete: false },
      };
    }).pipe(
      Effect.provideService(FileSystem.FileSystem, fs),
      Effect.provideService(Path.Path, path),
      Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    );

    const snapshot = yield* makeManagedServerProvider({
      resolveMaintenance: () => Effect.succeed(maintenance),
      getSettings: snapshotSettings.getSettings,
      streamSettings: snapshotSettings.streamSettings,
      haveSettingsChanged: haveProviderSnapshotSettingsChanged,
      initialSnapshot: () =>
        Effect.zipWith(DateTime.now, catalog.get, (now, models) =>
          makeSnapshot(DateTime.formatIso(now), models, {
            installed: false,
            version: null,
            status: "warning",
            auth: { status: "unknown" },
            message: "Checking DeepSeek Harness CLI availability…",
          }),
        ),
      checkProvider,
      refreshInterval: "5 minutes",
      enrichSnapshot: ({ snapshot: current, publishSnapshot }) =>
        catalog.changes.pipe(
          Stream.changes,
          Stream.runForEach((models) =>
            publishSnapshot({ ...current, models, modelsIncomplete: modelsIncomplete(models) }),
          ),
        ),
    }).pipe(
      Effect.mapError(
        (cause) =>
          new ProviderDriverError({
            driver: DEEPSEEK_DRIVER,
            instanceId,
            detail: "Could not build the DeepSeek provider snapshot.",
            cause,
          }),
      ),
    );

    const captureRuntimeServices = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      effect.pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
        Effect.provideService(Path.Path, path),
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        Effect.provideService(SecureRandom.SecureRandom, secureRandom),
      );

    const orchestrationAdapter = yield* makeDeepSeekAdapter({
      ...runtimeContext,
      instanceId,
      updateCatalog: catalog.update,
    }).pipe(
      Effect.mapError(
        (cause) =>
          new ProviderDriverError({
            cause,
            driver: DEEPSEEK_DRIVER,
            instanceId,
            detail: "Could not create the DeepSeek ACP adapter.",
          }),
      ),
    );

    const unsupportedProviders = unsupportedAcpOperation(
      "providers_unsupported",
      "Configure DeepSeek providers in DeepSeek Harness.",
    );
    return {
      instanceId,
      driverKind: DEEPSEEK_DRIVER,
      continuationIdentity,
      displayName,
      accentColor,
      enabled,
      usageRefreshPolicy: "turn-committed",
      snapshot,
      refreshModels: () =>
        captureRuntimeServices(probeDeepSeekModels(runtimeContext, catalog.update)).pipe(
          Effect.mapError(
            (cause) =>
              new ProviderDriverError({
                cause,
                driver: DEEPSEEK_DRIVER,
                instanceId,
                detail: "Could not refresh the DeepSeek ACP model catalog.",
              }),
          ),
        ),
      acpSessionManagement: {
        listSessions: (options) =>
          captureRuntimeServices(listDeepSeekSessions(runtimeContext, options)),
        logout: unsupportedAcpOperation("logout_unsupported", "Sign out in DeepSeek Harness."),
        deleteSession: unsupportedAcpOperation(
          "session_delete_unsupported",
          "DeepSeek ACP does not support deleting sessions.",
        ),
        listProviders: unsupportedProviders,
        setProvider: unsupportedProviders,
        disableProvider: unsupportedProviders,
      },
      orchestrationAdapter,
      textGeneration: {
        generateCommitMessage: unsupportedTextGeneration("generateCommitMessage"),
        generatePrContent: unsupportedTextGeneration("generatePrContent"),
        generateBranchName: unsupportedTextGeneration("generateBranchName"),
        generateThreadTitle: unsupportedTextGeneration("generateThreadTitle"),
        generateReviewGuide: unsupportedTextGeneration("generateReviewGuide"),
        generateTranscriptionPostProcessing: unsupportedTextGeneration(
          "generateTranscriptionPostProcessing",
        ),
      },
    } satisfies ProviderInstance;
  }),
};
