import type { ServerProviderModel } from "@t3tools/contracts";
import { findModelConfigOption } from "@t3tools/provider-acp/server/runtimeModel";
import {
  acpProviderOptionDescriptors,
  flattenSelectChoices,
} from "@t3tools/provider-acp/server/sessionConfig";
import { createModelCapabilities } from "@t3tools/shared/model";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as SubscriptionRef from "effect/SubscriptionRef";
import type * as Acp from "effect-acp/compat";

export const DEEPSEEK_DEFAULT_MODEL = "default";
export const DEEPSEEK_EFFORT_OPTION = "reasoning_effort";

const EMPTY_CAPABILITIES = createModelCapabilities({ optionDescriptors: [] });
const DEFAULT_MODELS: ReadonlyArray<ServerProviderModel> = [
  {
    slug: DEEPSEEK_DEFAULT_MODEL,
    name: "DeepSeek default",
    isCustom: false,
    capabilities: EMPTY_CAPABILITIES,
  },
];

export const makeDeepSeekCatalog = Effect.fn("DeepSeek.makeCatalog")(function* () {
  const models = yield* SubscriptionRef.make(DEFAULT_MODELS);
  const update = Effect.fn("DeepSeek.updateCatalog")(function* (
    configOptions: ReadonlyArray<Acp.SessionConfigOption>,
  ) {
    const modelOption = findModelConfigOption(configOptions);
    if (modelOption === undefined) return;
    const choices = flattenSelectChoices(modelOption.options);
    if (choices.length === 0) return;
    const effortOptions = acpProviderOptionDescriptors({
      configOptions: configOptions.filter((option) => option.id === DEEPSEEK_EFFORT_OPTION),
      modeState: undefined,
    });
    yield* SubscriptionRef.update(models, (previous) => {
      const previousCapabilities = new Map(
        previous.map((model) => [model.slug, model.capabilities]),
      );
      const seen = new Set<string>();
      const next = modelOption.options.flatMap((entry) => {
        const group = "options" in entry ? entry.name.trim() : "";
        const entries = "options" in entry ? entry.options : [entry];
        return entries.flatMap(({ value, name }) => {
          if (!value.trim() || seen.has(value)) return [];
          seen.add(value);
          const label = name.trim() || value;
          return [
            {
              slug: value,
              name: group ? `${label} (${group})` : label,
              shortName: label,
              isCustom: false,
              capabilities:
                value === modelOption.currentValue
                  ? createModelCapabilities({ optionDescriptors: effortOptions })
                  : (previousCapabilities.get(value) ?? EMPTY_CAPABILITIES),
            },
          ];
        });
      });
      return Equal.equals(previous, next) ? previous : next;
    });
  });
  return {
    get: SubscriptionRef.get(models),
    changes: SubscriptionRef.changes(models),
    update,
  };
});
