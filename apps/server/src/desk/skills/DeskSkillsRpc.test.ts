import * as NodeServices from "@effect/platform-node/NodeServices";
import { it } from "@effect/vitest";
import { ProviderInstanceId, type ServerProviderSkill } from "@t3tools/contracts";
import type { ProviderInstance } from "@t3tools/provider-core/server/driver";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as PlatformError from "effect/PlatformError";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import { describe, expect } from "vite-plus/test";

import { makeClaudeSkillsHost } from "./claudeSkillsHost.ts";
import { createDeskSkillsRpcHandlers } from "./DeskSkillsRpc.ts";

const INSTANCE_ID = ProviderInstanceId.make("claudeAgent");

describe("DeskSkillsRpc & claudeSkillsHost", () => {
  it.effect(
    "creates valid SKILL.md, rejects duplicates/invalid names/unregistered projects, and restricts read to known skills",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const tempRoot = yield* fs.makeTempDirectoryScoped({ prefix: "squad-desk-skills-" });
          const claudeHome = path.join(tempRoot, "claude-home");
          const projectRoot = path.join(tempRoot, "project-a");
          const secretFile = path.join(tempRoot, "secret.txt");
          yield* fs.makeDirectory(claudeHome, { recursive: true });
          yield* fs.makeDirectory(projectRoot, { recursive: true });
          yield* fs.writeFileString(secretFile, "top-secret");

          const host = makeClaudeSkillsHost({
            config: { homePath: claudeHome },
            environment: {},
            fileSystem: fs,
            path,
          });

          const knownSkills: ServerProviderSkill[] = [];
          const instance = {
            instanceId: INSTANCE_ID,
            skillsHost: host,
          } as unknown as ProviderInstance;

          const handlers = createDeskSkillsRpcHandlers({
            providerInstances: {
              listInstances: Effect.succeed([instance]),
            } as never,
            providerRegistry: {
              getProviders: Effect.succeed([
                {
                  instanceId: INSTANCE_ID,
                  skills: knownSkills,
                },
              ]),
              refreshWorkspaceSnapshot: () => Effect.succeed([]),
            } as never,
            projectService: {
              getByWorkspaceRoot: (candidate: string) =>
                Effect.succeed(
                  path.resolve(candidate) === path.resolve(projectRoot)
                    ? Option.some({ workspaceRoot: projectRoot })
                    : Option.none(),
                ),
              workspaceScanDirectory: (cwd: string) => Effect.succeed(cwd),
            } as never,
          });

          const created = yield* handlers.create({
            instanceId: INSTANCE_ID,
            scope: "user",
            name: "my-skill",
            description: "Check release artifacts: version & signature",
            body: "## Steps\n\n1. Verify signing.",
          });
          expect(created.path).toBe(path.join(claudeHome, "skills", "my-skill", "SKILL.md"));
          const written = yield* fs.readFileString(created.path);
          expect(written).toContain("name: my-skill");
          expect(written).toContain("description:");
          expect(written).toContain("## Steps");

          const duplicateExit = yield* Effect.exit(
            handlers.create({
              instanceId: INSTANCE_ID,
              scope: "user",
              name: "my-skill",
              description: "Duplicate",
              body: "",
            }),
          );
          expect(Exit.isFailure(duplicateExit)).toBe(true);

          const invalidNameExit = yield* Effect.exit(
            handlers.create({
              instanceId: INSTANCE_ID,
              scope: "user",
              name: "../escape",
              description: "Invalid",
              body: "",
            }),
          );
          expect(Exit.isFailure(invalidNameExit)).toBe(true);

          const badProjectExit = yield* Effect.exit(
            handlers.create({
              instanceId: INSTANCE_ID,
              scope: "project",
              cwd: path.join(tempRoot, "unknown-project"),
              name: "proj-skill",
              description: "Not a project",
              body: "",
            }),
          );
          expect(Exit.isFailure(badProjectExit)).toBe(true);

          const secretReadExit = yield* Effect.exit(
            handlers.read({
              instanceId: INSTANCE_ID,
              path: secretFile,
            }),
          );
          expect(Exit.isFailure(secretReadExit)).toBe(true);

          const unknownSkillReadExit = yield* Effect.exit(
            handlers.read({
              instanceId: INSTANCE_ID,
              path: created.path,
            }),
          );
          expect(Exit.isFailure(unknownSkillReadExit)).toBe(true);

          knownSkills.push({
            name: "my-skill",
            path: created.path,
            enabled: true,
            scope: "user",
          });
          const readResult = yield* handlers.read({
            instanceId: INSTANCE_ID,
            path: created.path,
          });
          expect(readResult.truncated).toBe(false);
          expect(readResult.contents).toContain("## Steps");
        }),
      ).pipe(Effect.provide(NodeServices.layer)),
  );

  const createFixture = Effect.fnUntraced(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const homePath = yield* fs.makeTempDirectoryScoped({ prefix: "squad-desk-skills-create-" });
    const host = makeClaudeSkillsHost({
      config: { homePath },
      environment: {},
      fileSystem: fs,
      path,
    });
    const handlers = createDeskSkillsRpcHandlers({
      providerInstances: {
        listInstances: Effect.succeed([
          { instanceId: INSTANCE_ID, skillsHost: host } as ProviderInstance,
        ]),
      } as never,
      providerRegistry: {} as never,
      projectService: {} as never,
    });
    const skillDir = path.join(homePath, "skills", "new-skill");
    const create = handlers.create({
      instanceId: INSTANCE_ID,
      scope: "user",
      name: "new-skill",
      description: "Description",
      body: "Body",
    });
    return { fs, skillDir, create };
  });

  it.effect("allows exactly one concurrent creation of the same skill", () =>
    Effect.scoped(
      Effect.gen(function* () {
        const { fs, skillDir, create } = yield* createFixture();
        const bothReady = yield* Deferred.make<void>();
        const arrivals = yield* Ref.make(0);
        const concurrentFs = {
          ...fs,
          makeDirectory: (directory, options) =>
            directory === skillDir
              ? Effect.gen(function* () {
                  const count = yield* Ref.updateAndGet(arrivals, (value) => value + 1);
                  if (count === 2) yield* Deferred.succeed(bothReady, undefined);
                  yield* Deferred.await(bothReady);
                  yield* fs.makeDirectory(directory, options);
                })
              : fs.makeDirectory(directory, options),
        } satisfies FileSystem.FileSystem;
        const results = yield* Effect.all([Effect.result(create), Effect.result(create)], {
          concurrency: 2,
        }).pipe(Effect.provideService(FileSystem.FileSystem, concurrentFs));
        expect(results.filter(Result.isSuccess)).toHaveLength(1);
        expect(results.filter(Result.isFailure).map((result) => result.failure.reason)).toEqual([
          "exists",
        ]);
      }),
    ).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect(
    "removes the empty skill directory after a write failure so creation can be retried",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const { fs, skillDir, create } = yield* createFixture();
          const failingFs = {
            ...fs,
            makeTempDirectory: (options) =>
              options?.directory === skillDir
                ? Effect.fail(
                    PlatformError.systemError({
                      _tag: "PermissionDenied",
                      module: "FileSystem",
                      method: "makeTempDirectory",
                    }),
                  )
                : fs.makeTempDirectory(options),
          } satisfies FileSystem.FileSystem;
          const result = yield* create.pipe(
            Effect.provideService(FileSystem.FileSystem, failingFs),
            Effect.result,
          );
          expect(Result.isFailure(result) && result.failure.reason).toBe("io");
          expect(yield* fs.exists(skillDir)).toBe(false);
          expect(Result.isSuccess(yield* Effect.result(create))).toBe(true);
        }),
      ).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect(
    "lists Claude plugins with project overrides, preserves settings fields on toggle, and rejects JSON with comments",
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const tempRoot = yield* fs.makeTempDirectoryScoped({ prefix: "squad-claude-plugins-" });
          const claudeHome = path.join(tempRoot, "claude-home");
          const projectRoot = path.join(tempRoot, "project-a");
          const pluginDir = path.join(claudeHome, "plugins", "cache", "demo-plugin");

          yield* fs.makeDirectory(path.join(pluginDir, ".claude-plugin"), { recursive: true });
          yield* fs.makeDirectory(path.join(projectRoot, ".claude"), { recursive: true });
          yield* fs.writeFileString(
            path.join(pluginDir, ".claude-plugin", "plugin.json"),
            JSON.stringify({
              name: "Demo Plugin",
              version: "1.2.3",
              description: "A test plugin",
            }),
          );
          yield* fs.writeFileString(
            path.join(claudeHome, "plugins", "installed_plugins.json"),
            JSON.stringify({
              plugins: {
                "demo@official": [{ installPath: pluginDir, scope: "user", version: "1.2.3" }],
              },
            }),
          );
          yield* fs.writeFileString(
            path.join(claudeHome, "settings.json"),
            JSON.stringify({
              env: { CUSTOM_FLAG: "keep-me" },
              enabledPlugins: { "demo@official": false },
            }),
          );
          yield* fs.writeFileString(
            path.join(projectRoot, ".claude", "settings.local.json"),
            JSON.stringify({
              enabledPlugins: { "demo@official": true },
            }),
          );

          const host = makeClaudeSkillsHost({
            config: { homePath: claudeHome },
            environment: {},
            fileSystem: fs,
            path,
          });

          const listed = yield* host.listPlugins!(projectRoot);
          expect(listed).toHaveLength(1);
          expect(listed[0]).toMatchObject({
            id: "demo@official",
            name: "Demo Plugin",
            marketplace: "official",
            version: "1.2.3",
            description: "A test plugin",
            enabled: false,
            projectOverride: {
              enabled: true,
              file: ".claude/settings.local.json",
            },
          });

          yield* host.setPluginEnabled!("demo@official", true);
          const updatedSettings = JSON.parse(
            yield* fs.readFileString(path.join(claudeHome, "settings.json")),
          ) as { env?: Record<string, string>; enabledPlugins?: Record<string, boolean> };
          expect(updatedSettings.env?.CUSTOM_FLAG).toBe("keep-me");
          expect(updatedSettings.enabledPlugins?.["demo@official"]).toBe(true);

          const commentedSettings = '{\n  // user comment\n  "enabledPlugins": {}\n}\n';
          yield* fs.writeFileString(path.join(claudeHome, "settings.json"), commentedSettings);
          const toggleExit = yield* Effect.exit(host.setPluginEnabled!("demo@official", false));
          expect(Exit.isFailure(toggleExit)).toBe(true);
          expect(yield* fs.readFileString(path.join(claudeHome, "settings.json"))).toBe(
            commentedSettings,
          );
        }),
      ).pipe(Effect.provide(NodeServices.layer)),
  );
});
