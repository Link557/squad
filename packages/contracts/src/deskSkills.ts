import * as Schema from "effect/Schema";
import { ProviderInstanceId } from "./providerInstance.ts";
import { TrimmedNonEmptyString } from "./baseSchemas.ts";

export const DESK_SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DESK_SKILL_NAME_MAX_LENGTH = 64;
export const DESK_SKILL_DESCRIPTION_MAX_LENGTH = 1024;

export const DeskSkillsErrorReason = Schema.Literals([
  "unsupported",
  "not-found",
  "exists",
  "invalid-name",
  "invalid-project",
  "settings-unparseable",
  "managed",
  "io",
]);
export type DeskSkillsErrorReason = typeof DeskSkillsErrorReason.Type;

export class DeskSkillsError extends Schema.TaggedError<DeskSkillsError>()("DeskSkillsError", {
  reason: DeskSkillsErrorReason,
  detail: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {
  override get message(): string {
    return this.detail;
  }
}

export const DeskSkillsLocationsInput = Schema.Struct({
  instanceId: ProviderInstanceId,
  cwd: Schema.optionalKey(TrimmedNonEmptyString),
});
export type DeskSkillsLocationsInput = typeof DeskSkillsLocationsInput.Type;

export const DeskPluginSupportKind = Schema.Literals(["claude", "codex"]);
export type DeskPluginSupportKind = typeof DeskPluginSupportKind.Type;

export const DeskSkillsLocationsResult = Schema.Struct({
  supported: Schema.Boolean,
  userDirectory: Schema.NullOr(Schema.String),
  userDirectoryExists: Schema.Boolean,
  projectDirectory: Schema.optionalKey(Schema.String),
  projectDirectoryExists: Schema.optionalKey(Schema.Boolean),
  plugins: Schema.NullOr(DeskPluginSupportKind),
});
export type DeskSkillsLocationsResult = typeof DeskSkillsLocationsResult.Type;

export const DeskSkillReadInput = Schema.Struct({
  instanceId: ProviderInstanceId,
  cwd: Schema.optionalKey(TrimmedNonEmptyString),
  path: TrimmedNonEmptyString,
});
export type DeskSkillReadInput = typeof DeskSkillReadInput.Type;

export const DeskSkillReadResult = Schema.Struct({
  path: Schema.String,
  contents: Schema.String,
  truncated: Schema.Boolean,
});
export type DeskSkillReadResult = typeof DeskSkillReadResult.Type;

export const DeskSkillCreateScope = Schema.Literals(["user", "project"]);
export type DeskSkillCreateScope = typeof DeskSkillCreateScope.Type;

export const DeskSkillCreateInput = Schema.Struct({
  instanceId: ProviderInstanceId,
  scope: DeskSkillCreateScope,
  cwd: Schema.optionalKey(TrimmedNonEmptyString),
  name: TrimmedNonEmptyString,
  description: TrimmedNonEmptyString,
  body: Schema.String,
});
export type DeskSkillCreateInput = typeof DeskSkillCreateInput.Type;

export const DeskSkillCreateResult = Schema.Struct({
  path: Schema.String,
});
export type DeskSkillCreateResult = typeof DeskSkillCreateResult.Type;

export const DeskPluginProjectOverride = Schema.Struct({
  enabled: Schema.Boolean,
  file: Schema.String,
});
export type DeskPluginProjectOverride = typeof DeskPluginProjectOverride.Type;

export const DeskLocalPlugin = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  marketplace: Schema.optionalKey(Schema.String),
  version: Schema.optionalKey(Schema.String),
  description: Schema.optionalKey(Schema.String),
  path: Schema.String,
  enabled: Schema.Boolean,
  projectOverride: Schema.optionalKey(DeskPluginProjectOverride),
  managed: Schema.optionalKey(Schema.Boolean),
});
export type DeskLocalPlugin = typeof DeskLocalPlugin.Type;

export const DeskPluginsListInput = Schema.Struct({
  instanceId: ProviderInstanceId,
  cwd: Schema.optionalKey(TrimmedNonEmptyString),
});
export type DeskPluginsListInput = typeof DeskPluginsListInput.Type;

export const DeskPluginsListResult = Schema.Struct({
  plugins: Schema.Array(DeskLocalPlugin),
});
export type DeskPluginsListResult = typeof DeskPluginsListResult.Type;

export const DeskPluginSetEnabledInput = Schema.Struct({
  instanceId: ProviderInstanceId,
  pluginId: TrimmedNonEmptyString,
  enabled: Schema.Boolean,
});
export type DeskPluginSetEnabledInput = typeof DeskPluginSetEnabledInput.Type;

export const DeskPluginSetEnabledResult = Schema.Struct({});
export type DeskPluginSetEnabledResult = typeof DeskPluginSetEnabledResult.Type;
