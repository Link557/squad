import {
  AcpProviderCapabilitiesV2,
  makeAcpAdapterV2,
  type AcpAdapterV2Flavor,
} from "@t3tools/provider-acp/server/adapter";
import { findModelConfigOption } from "@t3tools/provider-acp/server/runtimeModel";
import { flattenSelectChoices } from "@t3tools/provider-acp/server/sessionConfig";
import { getModelSelectionStringOptionValue } from "@t3tools/shared/model";
import { resolveSelfInvocation } from "@t3tools/shared/nodeRuntime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import type * as Acp from "effect-acp/compat";
import * as AcpErrors from "effect-acp/errors";

import { makeDeepSeekRuntime } from "./acpSupport.ts";
import { DEEPSEEK_DEFAULT_MODEL, DEEPSEEK_EFFORT_OPTION } from "./catalog.ts";
import { DEEPSEEK_DRIVER } from "./status.ts";

type RuntimeContext = Parameters<typeof makeDeepSeekRuntime>[0];

export const applyDeepSeekModel = (
  updateCatalog: (options: ReadonlyArray<Acp.SessionConfigOption>) => Effect.Effect<void>,
): NonNullable<AcpAdapterV2Flavor["applyModelSelection"]> =>
  Effect.fn("DeepSeek.applyModel")(function* ({ runtime, modelSelection }) {
    const initial = yield* runtime.getConfigOptions;
    yield* updateCatalog(initial);
    const model = findModelConfigOption(initial);
    const requested = modelSelection.model;
    const selected = requested === DEEPSEEK_DEFAULT_MODEL ? model?.currentValue : requested;
    if (selected === undefined || model === undefined) {
      return yield* AcpErrors.AcpRequestError.invalidParams(
        "DeepSeek Harness did not advertise a model for this session.",
      );
    }
    const configOptions =
      selected === model.currentValue
        ? initial
        : (yield* runtime.setConfigOption(model.id, selected)).configOptions;
    if (configOptions !== initial) yield* updateCatalog(configOptions);
    const effort = configOptions.find((option) => option.id === DEEPSEEK_EFFORT_OPTION);
    const requestedEffort = getModelSelectionStringOptionValue(
      modelSelection,
      DEEPSEEK_EFFORT_OPTION,
    );
    if (
      requestedEffort !== undefined &&
      effort?.type === "select" &&
      effort.currentValue !== requestedEffort &&
      flattenSelectChoices(effort.options).some(({ value }) => value === requestedEffort)
    ) {
      yield* runtime.setConfigOption(effort.id, requestedEffort);
    }
    return selected;
  });

export const makeDeepSeekAdapter = Effect.fn("DeepSeek.makeAdapter")(function* (
  input: RuntimeContext & {
    readonly instanceId: Parameters<typeof makeAcpAdapterV2>[0]["instanceId"];
    readonly updateCatalog: Parameters<typeof applyDeepSeekModel>[0];
  },
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  return yield* makeAcpAdapterV2({
    instanceId: input.instanceId,
    selfInvocation: yield* resolveSelfInvocation(),
    flavor: {
      driver: DEEPSEEK_DRIVER,
      runtimeHarness: "DeepSeek Harness",
      capabilities: {
        ...AcpProviderCapabilitiesV2,
        sessions: { ...AcpProviderCapabilitiesV2.sessions, supportsModelSwitchInSession: true },
        threads: { ...AcpProviderCapabilitiesV2.threads, canRollbackThread: false },
        tools: { ...AcpProviderCapabilitiesV2.tools, supportsMcpTools: true },
        planning: {
          ...AcpProviderCapabilitiesV2.planning,
          emitsPlanUpdated: false,
          emitsTodoList: false,
          supportsStructuredQuestions: false,
        },
      },
      checksVersionAtHandshake: true,
      mcpOverHttp: true,
      applyModelSelection: applyDeepSeekModel(input.updateCatalog),
      ownedModelOptionIds: [DEEPSEEK_EFFORT_OPTION],
      makeRuntime: ({
        runtimePolicy: _runtimePolicy,
        processEnvironment,
        requestLogger: _requestLogger,
        protocolLogging: _protocolLogging,
        ...options
      }) =>
        makeDeepSeekRuntime(
          {
            ...input,
            environment: { ...input.environment, ...processEnvironment },
          },
          options,
        ).pipe(
          Effect.provideService(FileSystem.FileSystem, fs),
          Effect.provideService(Path.Path, path),
        ),
    },
  });
});
