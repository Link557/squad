import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Redacted from "effect/Redacted";
import { parseDocument } from "yaml";

import { DEEPSEEK_API_KEY } from "../settings.ts";

export interface DeepSeekCredentials {
  readonly apiKey?: Redacted.Redacted<string>;
  readonly apiKeySource?: "file" | "env";
  readonly credentialsPath?: string;
  readonly envApiKeyOverridden?: boolean;
  readonly hasAccount: boolean;
  readonly unreadable: boolean;
}

export const readDeepSeekCredentials = Effect.fn("DeepSeek.readCredentials")(function* (
  environment: NodeJS.ProcessEnv,
  home: string,
  hostCwd: string,
): Effect.fn.Return<DeepSeekCredentials, never, FileSystem.FileSystem | Path.Path> {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dshHome = environment.DSH_HOME?.trim();
  const configuredHome = dshHome
    ? path.resolve(hostCwd, expandHomePath(dshHome, home))
    : path.join(home, ".dsh");
  const credentialsPath = path.join(configuredHome, ".credentials.yaml");
  const file = yield* fs.readFileString(credentialsPath).pipe(
    Effect.map((contents) => ({ contents, unreadable: false })),
    Effect.catch((error) =>
      Effect.succeed({ contents: undefined, unreadable: error.reason._tag !== "NotFound" }),
    ),
  );
  const document = file.contents === undefined ? undefined : parseDocument(file.contents);
  const readable = document !== undefined && document.errors.length === 0;
  const rawFileKey: unknown = readable ? document.getIn(["refs", DEEPSEEK_API_KEY]) : undefined;
  const account = ["records", "deepseek-account-platform/default"];
  const hasAccount =
    readable &&
    document.getIn([...account, "kind"]) === "grant" &&
    document.hasIn([...account, "payload"]);
  const fileKey = typeof rawFileKey === "string" ? rawFileKey.trim() : "";
  const envKey = environment[DEEPSEEK_API_KEY]?.trim() ?? "";
  // DeepSeek Harness reads refs.DEEPSEEK_API_KEY from .credentials.yaml before process env.
  const apiKey = fileKey || envKey;
  const apiKeySource = fileKey ? "file" : envKey ? "env" : undefined;
  return {
    ...(apiKey ? { apiKey: Redacted.make(apiKey) } : {}),
    ...(apiKeySource ? { apiKeySource } : {}),
    credentialsPath,
    envApiKeyOverridden: Boolean(fileKey && envKey && fileKey !== envKey),
    hasAccount,
    unreadable: file.unreadable || (document !== undefined && !readable),
  };
});
