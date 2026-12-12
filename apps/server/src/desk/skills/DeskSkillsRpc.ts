import {
  DESK_SKILL_DESCRIPTION_MAX_LENGTH,
  DESK_SKILL_NAME_MAX_LENGTH,
  DESK_SKILL_NAME_PATTERN,
  type DeskPluginSetEnabledInput,
  type DeskPluginsListInput,
  type DeskSkillCreateInput,
  type DeskSkillReadInput,
  DeskSkillsError,
  type DeskSkillsLocationsInput,
} from "@t3tools/contracts";
import type { ProviderInstance } from "@t3tools/provider-core/server/driver";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import { stringify as stringifyYaml } from "yaml";

import type { ProjectService } from "../../project/ProjectService.ts";
import type { ProviderInstanceRegistry } from "../../provider/ProviderInstanceRegistry.ts";
import type { ProviderRegistry } from "../../provider/ProviderRegistry.ts";
import { removeEmptyDirectory } from "../../vcs/removeEmptyDirectory.ts";

const MAX_READ_BYTES = 512 * 1024;

export interface DeskSkillsRpcDeps {
  readonly providerInstances: ProviderInstanceRegistry["Service"];
  readonly providerRegistry: ProviderRegistry["Service"];
  readonly projectService: ProjectService["Service"];
}

function isWithinRoot(path: Path.Path, root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate);
  return relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

const findInstance = (
  providerInstances: ProviderInstanceRegistry["Service"],
  instanceId: DeskSkillsLocationsInput["instanceId"],
): Effect.Effect<ProviderInstance | undefined> =>
  providerInstances.listInstances.pipe(
    Effect.map((instances) => instances.find((instance) => instance.instanceId === instanceId)),
  );

export function createDeskSkillsRpcHandlers(deps: DeskSkillsRpcDeps) {
  const { providerInstances, providerRegistry, projectService } = deps;

  const locations = Effect.fn("desk.skills.locations")(function* (input: DeskSkillsLocationsInput) {
    const instance = yield* findInstance(providerInstances, input.instanceId);
    if (!instance?.skillsHost) {
      return {
        supported: false,
        userDirectory: null,
        userDirectoryExists: false,
        plugins: null,
      };
    }
    return yield* instance.skillsHost.locations(input.cwd);
  });

  const read = Effect.fn("desk.skills.read")(function* (input: DeskSkillReadInput) {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    if (path.basename(input.path).toLowerCase() !== "skill.md") {
      return yield* new DeskSkillsError({
        reason: "not-found",
        detail: "Only SKILL.md files belonging to known skills can be read.",
      });
    }

    const knownPaths = new Set<string>();
    const providers = yield* providerRegistry.getProviders;
    const provider = providers.find((entry) => entry.instanceId === input.instanceId);
    if (provider) {
      for (const skill of provider.skills) {
        knownPaths.add(skill.path);
      }
    }

    if (input.cwd !== undefined) {
      const scanCwd = yield* projectService.workspaceScanDirectory(input.cwd);
      const workspaceProviders = yield* providerRegistry
        .refreshWorkspaceSnapshot({
          instanceId: input.instanceId,
          cwd: input.cwd,
          scanCwd,
          fresh: false,
        })
        .pipe(Effect.orElseSucceed(() => []));
      const workspaceProvider = workspaceProviders.find(
        (entry) => entry.instanceId === input.instanceId,
      );
      if (workspaceProvider) {
        for (const skill of workspaceProvider.skills) {
          knownPaths.add(skill.path);
        }
        const snapshot = workspaceProvider.workspaceSnapshots?.find(
          (entry) => entry.cwd === input.cwd,
        );
        if (snapshot?.skills) {
          for (const skill of snapshot.skills) {
            knownPaths.add(skill.path);
          }
        }
      }
    }

    if (!knownPaths.has(input.path)) {
      return yield* new DeskSkillsError({
        reason: "not-found",
        detail: "Skill file was not found in this agent's catalog.",
      });
    }

    const bytes = yield* fileSystem.readFile(input.path).pipe(
      Effect.mapError(
        (cause) =>
          new DeskSkillsError({
            reason: cause.reason._tag === "NotFound" ? "not-found" : "io",
            detail: "Could not read SKILL.md.",
            cause,
          }),
      ),
    );
    const truncated = bytes.byteLength > MAX_READ_BYTES;
    const slice = truncated ? bytes.subarray(0, MAX_READ_BYTES) : bytes;
    const contents = new TextDecoder("utf-8").decode(slice);
    return {
      path: input.path,
      contents,
      truncated,
    };
  });

  const create = Effect.fn("desk.skills.create")(function* (input: DeskSkillCreateInput) {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const name = input.name.trim();
    if (
      name.length === 0 ||
      name.length > DESK_SKILL_NAME_MAX_LENGTH ||
      !DESK_SKILL_NAME_PATTERN.test(name)
    ) {
      return yield* new DeskSkillsError({
        reason: "invalid-name",
        detail:
          "Skill name must use lowercase letters, digits, and hyphens only (up to 64 characters).",
      });
    }

    const description = input.description.trim();
    if (description.length === 0 || description.length > DESK_SKILL_DESCRIPTION_MAX_LENGTH) {
      return yield* new DeskSkillsError({
        reason: "invalid-name",
        detail: "Skill description must be between 1 and 1024 characters.",
      });
    }

    const instance = yield* findInstance(providerInstances, input.instanceId);
    if (!instance?.skillsHost) {
      return yield* new DeskSkillsError({
        reason: "unsupported",
        detail: "This agent does not support creating skills from Squad.",
      });
    }

    let projectCwd: string | undefined;
    if (input.scope === "project") {
      if (!input.cwd) {
        return yield* new DeskSkillsError({
          reason: "invalid-project",
          detail: "A project directory is required to create a project skill.",
        });
      }
      const resolvedCwd = path.resolve(input.cwd);
      const project = yield* projectService.getByWorkspaceRoot(resolvedCwd).pipe(
        Effect.mapError(
          (cause) =>
            new DeskSkillsError({
              reason: "io",
              detail: "Could not verify project directory.",
              cause,
            }),
        ),
      );
      if (Option.isNone(project)) {
        return yield* new DeskSkillsError({
          reason: "invalid-project",
          detail: "Project directory does not match any active project.",
        });
      }
      projectCwd = resolvedCwd;
    }

    const loc = yield* instance.skillsHost.locations(projectCwd);
    const rootDirectory = input.scope === "project" ? loc.projectDirectory : loc.userDirectory;
    if (!loc.supported || !rootDirectory) {
      return yield* new DeskSkillsError({
        reason: "unsupported",
        detail: "This agent does not define a writable skills directory for that scope.",
      });
    }

    yield* fileSystem.makeDirectory(rootDirectory, { recursive: true }).pipe(
      Effect.mapError(
        (cause) =>
          new DeskSkillsError({
            reason: "io",
            detail: "Could not create the skills root directory.",
            cause,
          }),
      ),
    );

    const realRoot = yield* fileSystem.realPath(rootDirectory).pipe(
      Effect.mapError(
        (cause) =>
          new DeskSkillsError({
            reason: "io",
            detail: "Could not resolve the skills root directory.",
            cause,
          }),
      ),
    );

    const skillDir = path.join(rootDirectory, name);
    const parentReal = yield* fileSystem.realPath(path.dirname(skillDir)).pipe(
      Effect.mapError(
        (cause) =>
          new DeskSkillsError({
            reason: "io",
            detail: "Could not verify skill target path.",
            cause,
          }),
      ),
    );
    if (!isWithinRoot(path, realRoot, parentReal)) {
      return yield* new DeskSkillsError({
        reason: "invalid-name",
        detail: "Skill directory escapes the allowed skills root.",
      });
    }

    const claimDirectory = fileSystem.makeDirectory(skillDir, { recursive: false }).pipe(
      Effect.mapError((cause) =>
        cause.reason._tag === "AlreadyExists"
          ? new DeskSkillsError({
              reason: "exists",
              detail: `A skill named "${name}" already exists in this directory.`,
            })
          : new DeskSkillsError({
              reason: "io",
              detail: "Could not create the skill directory.",
              cause,
            }),
      ),
    );

    return yield* Effect.acquireUseRelease(
      claimDirectory,
      () =>
        Effect.gen(function* () {
          const realSkillDir = yield* fileSystem.realPath(skillDir).pipe(
            Effect.mapError(
              (cause) =>
                new DeskSkillsError({
                  reason: "io",
                  detail: "Could not verify the created skill directory.",
                  cause,
                }),
            ),
          );
          if (!isWithinRoot(path, realRoot, realSkillDir)) {
            return yield* new DeskSkillsError({
              reason: "invalid-name",
              detail: "Skill directory escapes the allowed skills root.",
            });
          }

          const skillFilePath = path.join(skillDir, "SKILL.md");
          const frontmatter = stringifyYaml({ name, description }).trimEnd();
          const trimmedBody = input.body.trim();
          const contents =
            trimmedBody.length > 0
              ? `---\n${frontmatter}\n---\n\n${trimmedBody}\n`
              : `---\n${frontmatter}\n---\n`;

          yield* writeFileStringAtomically({
            filePath: skillFilePath,
            contents,
          }).pipe(
            Effect.mapError(
              (cause) =>
                new DeskSkillsError({
                  reason: "io",
                  detail: "Could not write SKILL.md.",
                  cause,
                }),
            ),
          );

          return { path: skillFilePath };
        }),
      (_, exit) =>
        Exit.isFailure(exit)
          ? removeEmptyDirectory(skillDir).pipe(Effect.ignore({ log: true }))
          : Effect.void,
    );
  });

  const listPlugins = Effect.fn("desk.plugins.list")(function* (input: DeskPluginsListInput) {
    const instance = yield* findInstance(providerInstances, input.instanceId);
    if (!instance?.skillsHost?.listPlugins) {
      return { plugins: [] };
    }
    const plugins = yield* instance.skillsHost.listPlugins(input.cwd);
    return { plugins };
  });

  const setPluginEnabled = Effect.fn("desk.plugins.setEnabled")(function* (
    input: DeskPluginSetEnabledInput,
  ) {
    const instance = yield* findInstance(providerInstances, input.instanceId);
    if (!instance?.skillsHost?.setPluginEnabled) {
      return yield* new DeskSkillsError({
        reason: "unsupported",
        detail: "This agent does not support toggling plugins from Squad.",
      });
    }
    yield* instance.skillsHost.setPluginEnabled(input.pluginId, input.enabled);
    return {};
  });

  return {
    locations,
    read,
    create,
    listPlugins,
    setPluginEnabled,
  };
}
