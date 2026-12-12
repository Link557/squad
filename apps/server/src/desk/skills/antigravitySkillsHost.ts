import type { ProviderSkillsHost } from "@t3tools/provider-core/server/driver";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { antigravityUserSkillDirectories } from "../../provider/Drivers/AntigravitySkills.ts";

export function makeAntigravitySkillsHost(input: {
  readonly userHome: string;
  readonly fileSystem: FileSystem.FileSystem;
  readonly path: Path.Path;
}): ProviderSkillsHost {
  const { userHome, fileSystem, path } = input;

  const locations: ProviderSkillsHost["locations"] = Effect.fn("antigravitySkillsHost.locations")(
    function* (cwd?: string) {
      const [userDirectory] = antigravityUserSkillDirectories(path, path.join(userHome, ".gemini"));
      const userDirectoryExists = yield* fileSystem
        .exists(userDirectory)
        .pipe(Effect.orElseSucceed(() => false));

      if (!cwd) {
        return {
          supported: true,
          userDirectory,
          userDirectoryExists,
          plugins: null,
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
        plugins: null,
      };
    },
  );

  return {
    locations,
  };
}
