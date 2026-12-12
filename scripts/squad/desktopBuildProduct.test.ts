import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";

import { createBuildConfig, resolveDesktopBuildIconAssets } from "../build-desktop-artifact.ts";
import {
  resolveDesktopBuildProduct,
  SquadDesktopBuildOptionsError,
} from "./desktopBuildProduct.ts";

const options = { platform: "mac", target: "dir", signed: false, mockUpdates: false } as const;

const config = (enabled?: string) =>
  ConfigProvider.layer(
    ConfigProvider.fromEnv({
      env: {
        GITHUB_REPOSITORY: "pingdotgg/t3code",
        ...(enabled === undefined ? {} : { SQUAD_DESKTOP_BUILD: enabled }),
      },
    }),
  );

it.layer(NodeServices.layer)("desktop build product", (it) => {
  it.effect("applies Squad packaging overrides and preserves the upstream defaults", () =>
    Effect.gen(function* () {
      const version = "0.1.12";
      const upstreamProduct = yield* resolveDesktopBuildProduct(options);
      const squadProduct = yield* resolveDesktopBuildProduct(options).pipe(
        Effect.provide(config("true")),
      );
      assert.isUndefined(upstreamProduct);
      assert.deepEqual(squadProduct?.stagePackage, { name: "squad", productName: "Squad" });

      const build = (product: typeof squadProduct) =>
        createBuildConfig(
          options.platform,
          options.target,
          version,
          options.signed,
          options.mockUpdates,
          undefined,
          undefined,
          false,
          "arm64",
          product,
        );
      const upstream = yield* build(upstreamProduct);
      const squad = yield* build(squadProduct);

      assert.equal(squad.appId, "com.squad.desktop");
      assert.equal(squad.productName, "Squad");
      assert.isNull(squad.publish);
      assert.nestedPropertyVal(squad, "mac.identity", "-");
      assert.nestedPropertyVal(squad, "electronFuses.resetAdHocDarwinSignature", true);
      assert.deepNestedPropertyVal(squad, "mac.target", ["dir"]);
      assert.notNestedProperty(squad, "mac.sign");
      assert.nestedPropertyVal(squad, "mac.extendInfo.CFBundleDisplayName", "Squad");
      assert.notNestedProperty(squad, "mac.extendInfo.CFBundleDocumentTypes");
      assert.deepNestedPropertyVal(squad, "mac.protocols", [{ name: "Squad", schemes: ["squad"] }]);
      assert.equal(
        resolveDesktopBuildIconAssets(version, squadProduct).macIconPng,
        "assets/squad/mac-icon-1024.png",
      );

      assert.equal(upstream.appId, "com.t3tools.t3code");
      assert.equal(upstream.productName, "T3 Code (Beta)");
      assert.deepEqual(upstream.publish, [
        { provider: "github", owner: "pingdotgg", repo: "t3code", releaseType: "release" },
      ]);
      assert.notNestedProperty(upstream, "mac.identity");
      assert.notNestedProperty(upstream, "mac.extendInfo.CFBundleDisplayName");
      assert.nestedProperty(upstream, "mac.extendInfo.CFBundleDocumentTypes");
      assert.deepNestedPropertyVal(upstream, "mac.protocols", [
        { name: "T3 Code", schemes: ["t3code", "t3code-dev"] },
        { name: "Web site URL", schemes: ["http", "https"], role: "Viewer" },
      ]);
      assert.notEqual(resolveDesktopBuildIconAssets(version).macIconPng, squadProduct?.macIconPng);
    }).pipe(Effect.provide(config())),
  );

  it.effect.each([
    { platform: "linux" },
    { target: "dmg" },
    { signed: true },
    { mockUpdates: true },
  ])("rejects unsupported Squad builds (%j)", (override) =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(resolveDesktopBuildProduct({ ...options, ...override }));
      assert.instanceOf(failure, SquadDesktopBuildOptionsError);
    }).pipe(Effect.provide(config("true"))),
  );

  it.effect("keeps the default flow when the flag is explicitly disabled", () =>
    Effect.gen(function* () {
      const product = yield* resolveDesktopBuildProduct({
        ...options,
        target: "dmg",
        signed: true,
      });
      assert.isUndefined(product);
    }).pipe(Effect.provide(config("false"))),
  );

  it.effect("rejects a malformed product flag", () =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(resolveDesktopBuildProduct(options));
      assert.equal(failure._tag, "ConfigError");
    }).pipe(Effect.provide(config("unexpected"))),
  );
});
