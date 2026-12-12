import { SQUAD_APP_NAME as name } from "@t3tools/shared/squadBrand";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export class SquadDesktopBuildOptionsError extends Schema.TaggedError<SquadDesktopBuildOptionsError>()(
  "SquadDesktopBuildOptionsError",
  {},
) {
  override get message(): string {
    return "Squad requires an ad-hoc macOS dir build without mock updates.";
  }
}

const squadDesktopBuildProduct = {
  stagePackage: { name: "squad", productName: name },
  appId: "com.squad.desktop",
  publish: null,
  macIconPng: "assets/squad/mac-icon-1024.png",
  mac: {
    identity: "-",
    protocols: [{ name, schemes: ["squad"] }],
    extendInfo: { CFBundleDisplayName: name },
  },
} as const;

export type DesktopBuildProduct = typeof squadDesktopBuildProduct;

export const resolveDesktopBuildProduct = Effect.fn("resolveDesktopBuildProduct")(
  function* (options: {
    readonly platform: string;
    readonly target: string;
    readonly signed: boolean;
    readonly mockUpdates: boolean;
  }) {
    const enabled = yield* Config.Boolean("SQUAD_DESKTOP_BUILD").pipe(Config.withDefault(false));
    if (!enabled) return undefined;

    if (
      options.platform !== "mac" ||
      options.target !== "dir" ||
      options.signed ||
      options.mockUpdates
    ) {
      return yield* new SquadDesktopBuildOptionsError();
    }

    return squadDesktopBuildProduct;
  },
);
