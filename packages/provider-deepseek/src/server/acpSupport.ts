import { AcpRegistryOperationError } from "@t3tools/contracts";
import * as AcpSessionRuntime from "@t3tools/provider-acp/server/AcpSessionRuntime";
import { findModelConfigOption } from "@t3tools/provider-acp/server/runtimeModel";
import type { ProviderCompatibilityLookup } from "@t3tools/provider-core/server/compatibility";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import type * as Acp from "effect-acp/compat";
import * as AcpErrors from "effect-acp/errors";

import type { DeepSeekSettings } from "../settings.ts";
import { readDeepSeekCredentials } from "./credentials.ts";
import { DEEPSEEK_DRIVER, deepSeekVersion, deepSeekVersionFailure } from "./status.ts";

interface DeepSeekRuntimeContext {
  readonly settings: DeepSeekSettings;
  readonly environment: NodeJS.ProcessEnv;
  readonly home: string;
  readonly hostCwd: string;
  readonly compatibility: ProviderCompatibilityLookup;
  /** Last effective API key rejected by DeepSeek (used to fall back to account only while that exact key remains active). */
  readonly rejectedApiKey?: Effect.Effect<Redacted.Redacted<string> | undefined>;
}

const encodePatch = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

const makePatch = Effect.fn("DeepSeek.makeLaunchPatch")(
  function* (accountOnly: boolean, temporaryHistory: boolean) {
    if (!accountOnly && !temporaryHistory) return undefined;
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const directory = yield* fs.makeTempDirectoryScoped({ prefix: "squad-dsh-acp-" });
    const patchPath = path.join(directory, "acp.json");
    const overrides = [
      ...(accountOnly
        ? [{ id: "acp", config: { provider: "deepseek-account", model: "deepseek-v4-flash" } }]
        : []),
      ...(temporaryHistory
        ? [
            { id: "session-persistence-jsonl", config: { root: path.join(directory, "sessions") } },
            { id: "session-projection-cache", disabled: true },
          ]
        : []),
    ];
    yield* fs.writeFileString(patchPath, yield* encodePatch(overrides));
    return patchPath;
  },
  Effect.mapError(
    () =>
      new AcpErrors.AcpTransportError({
        detail: "Could not prepare the DeepSeek Harness ACP launch.",
        cause: undefined,
      }),
  ),
);

export const makeDeepSeekRuntime = Effect.fn("DeepSeek.makeAcpRuntime")(function* (
  context: DeepSeekRuntimeContext,
  options: Omit<AcpSessionRuntime.AcpSessionRuntimeOptions, "spawn">,
  temporaryHistory = false,
) {
  const { settings, environment, home, hostCwd, compatibility } = context;
  const { installed, version } = yield* deepSeekVersion(settings, environment);
  const advisory = version === null ? undefined : yield* compatibility(DEEPSEEK_DRIVER, version);
  const detail = installed
    ? deepSeekVersionFailure(version, advisory)
    : "DeepSeek Harness CLI was not found.";
  if (detail !== undefined)
    return yield* new AcpErrors.AcpTransportError({ detail, cause: undefined });

  const { hasAccount, apiKey } = yield* readDeepSeekCredentials(environment, home, hostCwd);
  const rejectedApiKey =
    context.rejectedApiKey === undefined ? undefined : yield* context.rejectedApiKey;
  const effectiveKeyRejected =
    apiKey !== undefined &&
    rejectedApiKey !== undefined &&
    Redacted.value(apiKey) === Redacted.value(rejectedApiKey);
  const patchPath = yield* makePatch(
    hasAccount && (apiKey === undefined || effectiveKeyRejected),
    temporaryHistory,
  );
  const layer = yield* Layer.build(
    AcpSessionRuntime.layer({
      ...options,
      spawn: {
        command: settings.binaryPath,
        args: ["--profile", "acp", ...(patchPath === undefined ? [] : ["--patch", patchPath])],
        env: environment,
        cwd: options.cwd,
      },
      resumeMethod: "resume",
      authenticateOnAuthRequired: false,
    }),
  );
  return yield* Effect.service(AcpSessionRuntime.AcpSessionRuntime).pipe(Effect.provide(layer));
});

const discoveryOptions = (cwd: string) => ({
  cwd,
  clientInfo: { name: "squad-deepseek-discovery", version: "0.0.0" },
  mcpServers: [],
});

export const probeDeepSeekModels = Effect.fn("DeepSeek.probeModels")(
  function* (
    context: DeepSeekRuntimeContext,
    updateCatalog: (options: ReadonlyArray<Acp.SessionConfigOption>) => Effect.Effect<void>,
  ) {
    const runtime = yield* makeDeepSeekRuntime(context, discoveryOptions(context.hostCwd), true);
    const started = yield* runtime.start();
    yield* Effect.addFinalizer(() =>
      runtime
        .closeSession(started.sessionId)
        .pipe(Effect.timeoutOption("3 seconds"), Effect.ignore),
    );
    const configOptions = started.sessionSetupResult.configOptions ?? [];
    const modelOption = findModelConfigOption(configOptions);
    if (modelOption === undefined || modelOption.options.length === 0) {
      return yield* AcpErrors.AcpRequestError.invalidParams(
        "DeepSeek Harness did not advertise a model catalog.",
      );
    }
    yield* updateCatalog(configOptions);
  },
  Effect.scoped,
  Effect.timeout("30 seconds"),
);

export const listDeepSeekSessions = Effect.fn("DeepSeek.listSessions")(
  function* (
    context: DeepSeekRuntimeContext,
    input: { readonly cwd: string; readonly cursor?: string },
  ) {
    const runtime = yield* makeDeepSeekRuntime(context, discoveryOptions(input.cwd));
    const { agentCapabilities } = yield* runtime.initialize();
    const listed = yield* runtime.listSessions(input.cursor);
    return {
      sessions: listed.sessions.slice(0, 256).flatMap((session) => {
        const sessionId = session.sessionId.trim();
        const cwd = session.cwd.trim();
        if (!sessionId || sessionId.length > 1_024 || !cwd || cwd.length > 4_096) return [];
        return [
          {
            sessionId,
            cwd,
            additionalDirectories: (session.additionalDirectories ?? [])
              .filter((directory) => directory.trim() && directory.length <= 4_096)
              .slice(0, 32),
            title: session.title?.trim().slice(0, 1_024) || null,
            updatedAt: session.updatedAt?.trim().slice(0, 128) || null,
            importedThreadId: null,
          },
        ];
      }),
      nextCursor: listed.nextCursor?.slice(0, 2_048) || null,
      canLoad: false,
      canResume: agentCapabilities?.sessionCapabilities?.resume != null,
      canDelete: false,
    };
  },
  Effect.scoped,
  Effect.timeout("30 seconds"),
  Effect.mapError(
    (cause) =>
      new AcpRegistryOperationError({
        cause,
        reason: "probe_failed",
        message: "Could not list DeepSeek Harness sessions.",
      }),
  ),
);
