import { WS_METHODS } from "@t3tools/contracts";
import {
  createEnvironmentRpcCommand,
  createEnvironmentRpcQueryAtomFamily,
} from "@t3tools/client-runtime/state/runtime";

import { connectionAtomRuntime } from "../../connection/runtime";

export const deskSkillsEnvironment = {
  locations: createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
    label: "desk-skills-locations",
    tag: WS_METHODS.deskSkillsLocations,
    staleTimeMs: 30_000,
  }),
  readSkill: createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
    label: "desk-skills-read",
    tag: WS_METHODS.deskSkillsRead,
    staleTimeMs: 5_000,
  }),
  createSkill: createEnvironmentRpcCommand(connectionAtomRuntime, {
    label: "desk-skills-create",
    tag: WS_METHODS.deskSkillsCreate,
  }),
  listPlugins: createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
    label: "desk-plugins-list",
    tag: WS_METHODS.deskPluginsList,
    // Codex plugin/list spawns an app-server (~1s), so keep cached for 60s between refreshes.
    staleTimeMs: 60_000,
  }),
  setPluginEnabled: createEnvironmentRpcCommand(connectionAtomRuntime, {
    label: "desk-plugins-set-enabled",
    tag: WS_METHODS.deskPluginsSetEnabled,
  }),
};
