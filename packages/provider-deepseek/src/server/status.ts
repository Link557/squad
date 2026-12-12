import { ProviderDriverKind, type ServerProviderModel } from "@t3tools/contracts";
import { brokenVersionDetail } from "@t3tools/provider-core/server/compatibility";
import {
  buildServerProvider,
  isCommandMissingCause,
  parseCliVersionResult,
  providerProbeEnvironment,
  spawnAndCollect,
  type ProviderProbeResult,
} from "@t3tools/provider-core/server/snapshotProbe";
import { resolveSpawnCommand } from "@t3tools/shared/shell";
import * as Effect from "effect/Effect";
import { ChildProcess } from "effect/process";

import type { DeepSeekSettings } from "../settings.ts";

export const DEEPSEEK_DRIVER = ProviderDriverKind.make("deepseek");
const DEEPSEEK_RUNTIME_MODES = ["approval-required", "full-access"] as const;

export const deepSeekVersion = Effect.fn("DeepSeek.readVersion")(
  function* (settings: DeepSeekSettings, environment: NodeJS.ProcessEnv) {
    const env = providerProbeEnvironment(environment);
    const command = yield* resolveSpawnCommand(settings.binaryPath, ["--version"], { env });
    const result = yield* spawnAndCollect(
      settings.binaryPath,
      ChildProcess.make(command.command, command.args, { env, shell: command.shell }),
      { maxStdoutBytes: 4_096 },
    );
    return parseCliVersionResult(
      result,
      (output) =>
        output.match(
          /^\s*(?:dsh\s+)?v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)\s*$/m,
        )?.[1] ?? null,
    );
  },
  (effect) =>
    effect.pipe(
      Effect.map((version) => ({ installed: true, version })),
      Effect.timeoutOption("10 seconds"),
      Effect.map((outcome) =>
        outcome._tag === "Some" ? outcome.value : { installed: true, version: null },
      ),
      Effect.catch((error) =>
        Effect.succeed({ installed: !isCommandMissingCause(error), version: null }),
      ),
    ),
);

export const deepSeekVersionFailure = (
  version: string | null,
  advisory: Parameters<typeof brokenVersionDetail>[0]["advisory"],
) =>
  version === null
    ? "Could not detect the DeepSeek Harness version. Check the configured binary path."
    : brokenVersionDetail({ name: "DeepSeek Harness", version, advisory });

export function deepSeekSnapshot(
  settings: DeepSeekSettings,
  checkedAt: string,
  models: ReadonlyArray<ServerProviderModel>,
  probe: ProviderProbeResult,
) {
  return buildServerProvider({
    driver: DEEPSEEK_DRIVER,
    presentation: {
      displayName: "DeepSeek",
      showInteractionModeToggle: false,
      supportedRuntimeModes: DEEPSEEK_RUNTIME_MODES,
    },
    enabled: settings.enabled,
    checkedAt,
    models,
    probe,
  });
}
