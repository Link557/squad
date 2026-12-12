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
// DSH advertises effort only for the active model. Its built-in routes support these
// levels before the first session, without starting an agent during a status check.
const BUILT_IN_CAPABILITIES = createModelCapabilities({
  optionDescriptors: [
    {
      id: DEEPSEEK_EFFORT_OPTION,
      label: "Reasoning effort",
      type: "select",
      role: "reasoning",
      currentValue: "high",
      options: [
        { id: "off", label: "Off" },
        { id: "low", label: "Low" },
        { id: "high", label: "High", isDefault: true },
        { id: "max", label: "Max" },
      ],
    },
  ],
});
const DEFAULT_MODELS: ReadonlyArray<ServerProviderModel> = [
  {
    slug: DEEPSEEK_DEFAULT_MODEL,
    name: "DeepSeek default",
    isCustom: false,
    capabilities: BUILT_IN_CAPABILITIES,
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
    const activeCapabilities = createModelCapabilities({ optionDescriptors: effortOptions });
    yield* SubscriptionRef.update(models, (previous) => {
      const previousDefault = previous.find((model) => model.isDefault)?.slug;
      const defaultSlug = choices.some(({ value }) => value === previousDefault)
        ? previousDefault
        : modelOption.currentValue;
      const previousCapabilities = new Map(
        previous.map((model) => [model.slug, model.capabilities]),
      );
      const seen = new Set<string>();
      const next = modelOption.options.flatMap((entry) => {
        const group = "options" in entry ? entry.name.trim() : "";
        const entries = "options" in entry ? entry.options : [entry];
        // ACP v1 uses "group" on the wire, while v2 uses "groupId".
        const groupId =
          "groupId" in entry ? entry.groupId : "group" in entry ? entry.group : undefined;
        const initialCapabilities =
          groupId === "deepseek-official" || groupId === "deepseek-account"
            ? BUILT_IN_CAPABILITIES
            : EMPTY_CAPABILITIES;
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
              ...(value === defaultSlug
                ? { isDefault: true, aliases: [DEEPSEEK_DEFAULT_MODEL] }
                : {}),
              capabilities:
                value === modelOption.currentValue
                  ? activeCapabilities
                  : (previousCapabilities.get(value) ?? initialCapabilities),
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
