import { type ClaudeSettings, type DeskLocalPlugin, DeskSkillsError } from "@t3tools/contracts";
import type { ProviderSkillsHost } from "@t3tools/provider-core/server/driver";
import { writeFileStringAtomically } from "@t3tools/shared/atomicWrite";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import {
  claudeManagedSettingsPaths,
  resolveClaudeConfigDirPath,
} from "../../provider/Drivers/ClaudeSkills.ts";

interface ClaudePluginInstallEntry {
  readonly installPath: string;
  readonly scope?: string;
  readonly projectPath?: string;
  readonly version?: string;
}

const settingsWriteSemaphores = new Map<string, Semaphore.Semaphore>();

function getSettingsSemaphore(filePath: string): Semaphore.Semaphore {
  let semaphore = settingsWriteSemaphores.get(filePath);
  if (!semaphore) {
    semaphore = Semaphore.makeUnsafe(1);
    settingsWriteSemaphores.set(filePath, semaphore);
  }
  return semaphore;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stripLenientJson(raw: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i]!;
    const next = raw[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "/") {
      i += 2;
      while (i < raw.length && raw[i] !== "\n") i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < raw.length && !(raw[i] === "*" && raw[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

function parseLenientObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  try {
    return asRecord(JSON.parse(trimmed));
  } catch {
    try {
      return asRecord(JSON.parse(stripLenientJson(trimmed)));
    } catch {
      return {};
    }
  }
}

function readPluginSwitches(settings: Record<string, unknown>): Record<string, boolean> {
  const switches: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(asRecord(settings.enabledPlugins))) {
    if (typeof value === "boolean") {
      switches[key] = value;
    }
  }
  return switches;
}

function readManagedPluginNames(settings: Record<string, unknown>): Set<string> {
  return new Set(Object.keys(asRecord(settings.enabledPlugins)));
}

const StrictJsonObjectCodec = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));
const decodeStrictJsonObject = Schema.decodeUnknownEffect(StrictJsonObjectCodec);
const encodePrettyJsonObject = Schema.encodeEffect(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown), { space: 2 }),
);

const readLenientJsonFile = (fileSystem: FileSystem.FileSystem, filePath: string) =>
  fileSystem.readFileString(filePath).pipe(
    Effect.map(parseLenientObject),
    Effect.orElseSucceed((): Record<string, unknown> => ({})),
  );

export function makeClaudeSkillsHost(input: {
  readonly config: Pick<ClaudeSettings, "homePath">;
  readonly environment: NodeJS.ProcessEnv;
  readonly fileSystem: FileSystem.FileSystem;
  readonly path: Path.Path;
}): ProviderSkillsHost {
  const { config, environment, fileSystem, path } = input;

  const provideFs = <A, E>(
    effect: Effect.Effect<A, E, FileSystem.FileSystem | Path.Path>,
  ): Effect.Effect<A, E> =>
    effect.pipe(
      Effect.provideService(FileSystem.FileSystem, fileSystem),
      Effect.provideService(Path.Path, path),
    );

  const locations: ProviderSkillsHost["locations"] = (cwd) =>
    provideFs(
      Effect.gen(function* () {
        const configDirPath = yield* resolveClaudeConfigDirPath(config, environment, cwd);
        const userDirectory = path.join(configDirPath, "skills");
        const userDirectoryExists = yield* fileSystem
          .exists(userDirectory)
          .pipe(Effect.orElseSucceed(() => false));

        if (!cwd) {
          return {
            supported: true,
            userDirectory,
            userDirectoryExists,
            plugins: "claude" as const,
          };
        }

        const projectDirectory = path.join(path.resolve(cwd), ".claude", "skills");
        const projectDirectoryExists = yield* fileSystem
          .exists(projectDirectory)
          .pipe(Effect.orElseSucceed(() => false));

        return {
          supported: true,
          userDirectory,
          userDirectoryExists,
          projectDirectory,
          projectDirectoryExists,
          plugins: "claude" as const,
        };
      }),
    );

  const listPlugins: NonNullable<ProviderSkillsHost["listPlugins"]> = (cwd) =>
    provideFs(
      Effect.gen(function* () {
        const platform = yield* HostProcess.Platform;
        const configDirPath = yield* resolveClaudeConfigDirPath(config, environment, cwd);
        const installedJson = yield* readLenientJsonFile(
          fileSystem,
          path.join(configDirPath, "plugins", "installed_plugins.json"),
        );
        const installedMap = asRecord(installedJson.plugins);
        const userSettings = yield* readLenientJsonFile(
          fileSystem,
          path.join(configDirPath, "settings.json"),
        );
        const userSwitches = readPluginSwitches(userSettings);

        const resolvedCwd = cwd ? path.resolve(cwd) : undefined;
        const hasDistinctProjectDir =
          resolvedCwd !== undefined && path.join(resolvedCwd, ".claude") !== configDirPath;
        const projectSettings = hasDistinctProjectDir
          ? yield* readLenientJsonFile(
              fileSystem,
              path.join(resolvedCwd, ".claude", "settings.json"),
            )
          : {};
        const localSettings = hasDistinctProjectDir
          ? yield* readLenientJsonFile(
              fileSystem,
              path.join(resolvedCwd, ".claude", "settings.local.json"),
            )
          : {};
        const projectSwitches = readPluginSwitches(projectSettings);
        const localSwitches = readPluginSwitches(localSettings);

        const managedIds = new Set<string>();
        for (const managedPath of claudeManagedSettingsPaths(path, platform, environment)) {
          const managedObj = yield* readLenientJsonFile(fileSystem, managedPath);
          for (const key of readManagedPluginNames(managedObj)) {
            managedIds.add(key);
          }
        }

        const plugins: DeskLocalPlugin[] = [];
        for (const [id, rawInstalls] of Object.entries(installedMap)) {
          const entries: ClaudePluginInstallEntry[] = Array.isArray(rawInstalls)
            ? rawInstalls.filter(
                (item): item is ClaudePluginInstallEntry =>
                  Boolean(item) &&
                  typeof item === "object" &&
                  typeof (item as { installPath?: unknown }).installPath === "string",
              )
            : [];
          const install =
            entries.find(
              (entry) =>
                resolvedCwd !== undefined &&
                typeof entry.projectPath === "string" &&
                path.resolve(entry.projectPath) === resolvedCwd,
            ) ??
            entries.find((entry) => entry.scope === "user") ??
            entries[0];
          if (!install) continue;

          const manifest = yield* readLenientJsonFile(
            fileSystem,
            path.join(install.installPath, ".claude-plugin", "plugin.json"),
          );
          const [fallbackName, marketplace] = id.split("@");
          const name =
            typeof manifest.name === "string" && manifest.name.trim().length > 0
              ? manifest.name.trim()
              : (fallbackName ?? id);
          const version =
            typeof install.version === "string" && install.version.trim().length > 0
              ? install.version.trim()
              : typeof manifest.version === "string" && manifest.version.trim().length > 0
                ? manifest.version.trim()
                : undefined;
          const description =
            typeof manifest.description === "string" && manifest.description.trim().length > 0
              ? manifest.description.trim()
              : undefined;

          const hasLocalOverride = Object.hasOwn(localSwitches, id);
          const hasProjectOverride = Object.hasOwn(projectSwitches, id);
          const projectOverride = hasLocalOverride
            ? { enabled: localSwitches[id]!, file: ".claude/settings.local.json" }
            : hasProjectOverride
              ? { enabled: projectSwitches[id]!, file: ".claude/settings.json" }
              : undefined;
          const managed = managedIds.has(id);

          plugins.push({
            id,
            name,
            ...(marketplace ? { marketplace } : {}),
            ...(version ? { version } : {}),
            ...(description ? { description } : {}),
            path: install.installPath,
            enabled: userSwitches[id] === true,
            ...(projectOverride ? { projectOverride } : {}),
            ...(managed ? { managed: true } : {}),
          });
        }

        plugins.sort((left, right) => left.name.localeCompare(right.name));
        return plugins;
      }),
    );

  const setPluginEnabled: NonNullable<ProviderSkillsHost["setPluginEnabled"]> = (
    pluginId,
    enabled,
  ) =>
    provideFs(
      Effect.gen(function* () {
        const platform = yield* HostProcess.Platform;
        const configDirPath = yield* resolveClaudeConfigDirPath(config, environment, undefined);
        const settingsPath = path.join(configDirPath, "settings.json");
        const semaphore = getSettingsSemaphore(settingsPath);

        yield* semaphore.withPermits(1)(
          Effect.gen(function* () {
            const installedJson = yield* readLenientJsonFile(
              fileSystem,
              path.join(configDirPath, "plugins", "installed_plugins.json"),
            );
            const installedMap = asRecord(installedJson.plugins);
            if (!Object.hasOwn(installedMap, pluginId)) {
              return yield* new DeskSkillsError({
                reason: "not-found",
                detail: `Plugin ${pluginId} is not installed.`,
              });
            }

            for (const managedPath of claudeManagedSettingsPaths(path, platform, environment)) {
              const managedObj = yield* readLenientJsonFile(fileSystem, managedPath);
              if (readManagedPluginNames(managedObj).has(pluginId)) {
                return yield* new DeskSkillsError({
                  reason: "managed",
                  detail: `Plugin ${pluginId} is locked by managed settings.`,
                });
              }
            }

            const existingText = yield* fileSystem.readFileString(settingsPath).pipe(
              Effect.catchIf(
                (error) => error.reason._tag === "NotFound",
                () => Effect.succeed(""),
              ),
              Effect.mapError(
                (cause) =>
                  new DeskSkillsError({
                    reason: "io",
                    detail: "Could not read Claude settings.json.",
                    cause,
                  }),
              ),
            );

            const parsed =
              existingText.trim().length === 0
                ? {}
                : yield* decodeStrictJsonObject(existingText).pipe(
                    Effect.mapError(
                      (cause) =>
                        new DeskSkillsError({
                          reason: "settings-unparseable",
                          detail:
                            "Claude settings.json contains comments or invalid JSON and was not modified.",
                          cause,
                        }),
                    ),
                  );

            const nextSettings: Record<string, unknown> = {
              ...parsed,
              enabledPlugins: {
                ...asRecord(parsed.enabledPlugins),
                [pluginId]: enabled,
              },
            };

            const serialized = yield* encodePrettyJsonObject(nextSettings).pipe(
              Effect.mapError(
                (cause) =>
                  new DeskSkillsError({
                    reason: "io",
                    detail: "Could not encode Claude settings.json.",
                    cause,
                  }),
              ),
            );

            yield* writeFileStringAtomically({
              filePath: settingsPath,
              contents: `${serialized}\n`,
            }).pipe(
              Effect.mapError(
                (cause) =>
                  new DeskSkillsError({
                    reason: "io",
                    detail: "Could not save Claude settings.json.",
                    cause,
                  }),
              ),
            );
          }),
        );
      }),
    );

  return {
    locations,
    listPlugins,
    setPluginEnabled,
  };
}
