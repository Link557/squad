import { type CodexSettings, type DeskLocalPlugin, DeskSkillsError } from "@t3tools/contracts";
import type { ProviderSkillsHost } from "@t3tools/provider-core/server/driver";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { ChildProcessSpawner } from "effect/process";

import { withCodexAppServerClient } from "../../provider/CodexProvider.ts";
import type { CodexHomeLayout } from "../../provider/Drivers/CodexHomeLayout.ts";

export function makeCodexSkillsHost(input: {
  readonly config: Pick<CodexSettings, "binaryPath" | "homePath">;
  readonly launchArgs: string;
  readonly homeLayout: CodexHomeLayout;
  readonly environment: NodeJS.ProcessEnv;
  readonly fileSystem: FileSystem.FileSystem;
  readonly path: Path.Path;
  readonly spawner: ChildProcessSpawner.ChildProcessSpawner["Service"];
}): ProviderSkillsHost {
  const { config, launchArgs, homeLayout, environment, fileSystem, path, spawner } = input;

  const locations: ProviderSkillsHost["locations"] = Effect.fn("codexSkillsHost.locations")(
    function* (cwd?: string) {
      const userDirectory = path.join(homeLayout.sharedHomePath, "skills");
      const userDirectoryExists = yield* fileSystem
        .exists(userDirectory)
        .pipe(Effect.orElseSucceed(() => false));

      if (!cwd) {
        return {
          supported: true,
          userDirectory,
          userDirectoryExists,
          plugins: "codex" as const,
        };
      }

      const projectDirectory = path.join(path.resolve(cwd), ".agents", "skills");
      const projectDirectoryExists = yield* fileSystem
        .exists(projectDirectory)
        .pipe(Effect.orElseSucceed(() => false));

      return {
        supported: true,
        userDirectory,
        userDirectoryExists,
        projectDirectory,
        projectDirectoryExists,
        plugins: "codex" as const,
      };
    },
  );

  const listPlugins: NonNullable<ProviderSkillsHost["listPlugins"]> = Effect.fn(
    "codexSkillsHost.listPlugins",
  )(
    function* (cwd?: string) {
      const { client } = yield* withCodexAppServerClient({
        binaryPath: config.binaryPath,
        homePath: config.homePath,
        launchArgs,
        cwd: cwd ?? process.cwd(),
        environment,
      });
      const response = yield* client.request("plugin/list", cwd ? { cwds: [cwd] } : {});
      const plugins: DeskLocalPlugin[] = [];
      const pluginsRoot = path.join(homeLayout.sharedHomePath, "plugins");

      for (const marketplace of response.marketplaces) {
        const marketplaceDisplay = marketplace.interface?.displayName?.trim() || marketplace.name;
        for (const plugin of marketplace.plugins) {
          if (!plugin.installed) continue;

          const version = plugin.localVersion?.trim() || plugin.version?.trim() || undefined;
          const versionedCachePath = version
            ? path.join(pluginsRoot, "cache", marketplace.name, plugin.name, version)
            : undefined;
          const unversionedCachePath = path.join(
            pluginsRoot,
            "cache",
            marketplace.name,
            plugin.name,
          );

          let resolvedPath = marketplace.path ?? pluginsRoot;
          if (
            versionedCachePath &&
            (yield* fileSystem.exists(versionedCachePath).pipe(Effect.orElseSucceed(() => false)))
          ) {
            resolvedPath = versionedCachePath;
          } else if (
            yield* fileSystem.exists(unversionedCachePath).pipe(Effect.orElseSucceed(() => false))
          ) {
            resolvedPath = unversionedCachePath;
          }

          const description =
            plugin.interface?.shortDescription?.trim() ||
            plugin.interface?.longDescription?.trim() ||
            undefined;
          const name = plugin.interface?.displayName?.trim() || plugin.name;

          plugins.push({
            id: plugin.id,
            name,
            ...(marketplaceDisplay ? { marketplace: marketplaceDisplay } : {}),
            ...(version ? { version } : {}),
            ...(description ? { description } : {}),
            path: resolvedPath,
            enabled: plugin.enabled,
          });
        }
      }

      plugins.sort((left, right) => left.name.localeCompare(right.name));
      return plugins;
    },
    Effect.scoped,
    Effect.timeout("15 seconds"),
    Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
    Effect.mapError(
      (cause) =>
        new DeskSkillsError({
          reason: "io",
          detail: "Could not read installed Codex plugins.",
          cause,
        }),
    ),
  );

  return {
    locations,
    listPlugins,
  };
}
