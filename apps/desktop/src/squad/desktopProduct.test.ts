import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { afterEach } from "vite-plus/test";

import * as DesktopCliCommand from "../app/DesktopCliCommand.ts";
import { m, setDesktopCopyTransform } from "../i18n/messages.ts";
import { layerDisabledCliCommand, selectDesktopProduct } from "./desktopProduct.ts";

afterEach(() => setDesktopCopyTransform(undefined));

it("uses the original packaged app name to choose desktop branding", () => {
  assert.isUndefined(selectDesktopProduct({ isPackaged: false, appName: "Squad" }));
  assert.isUndefined(selectDesktopProduct({ isPackaged: true, appName: "T3 Code" }));
  const selected = selectDesktopProduct({ isPackaged: true, appName: "Squad" });
  assert.isDefined(selected);
  const message =
    "Open T3 Code (Beta) or T3Code with https://t3.codes/T3Code and t3code://app/T3Code.";
  assert.equal(
    m(message),
    "Open T3 Code (Beta) or T3Code with https://t3.codes/T3Code and t3code://app/T3Code.",
  );
  setDesktopCopyTransform(selected?.brandCopy);
  assert.equal(
    m(message),
    "Open Squad or Squad with https://t3.codes/T3Code and t3code://app/T3Code.",
  );
});

it.effect("disables CLI actions without acquiring filesystem or process services", () =>
  Effect.gen(function* () {
    const cli = yield* DesktopCliCommand.DesktopCliCommand;
    assert.deepEqual(yield* cli.state, {
      supported: false,
      onPath: false,
      installedPath: null,
      launcherPath: null,
    });
    yield* cli.installOnFirstLaunch;
    for (const action of [cli.install, cli.uninstall, cli.addToPath]) {
      const error = yield* Effect.flip(action);
      assert.equal(error.message, "CLI integration is disabled in Squad.");
    }
  }).pipe(Effect.provide(layerDisabledCliCommand)),
);
