import { brandSquadCopy, SQUAD_APP_NAME as name } from "@t3tools/shared/squadBrand";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as DesktopCliCommand from "../app/DesktopCliCommand.ts";

export const squadDesktopProduct = {
  name,
  homeVariable: "SQUAD_HOME",
  homeDirectoryName: ".squad",
  electronProfileDirectoryName: "electron",
  backendStartPort: 43773,
  protocolScheme: "squad",
  skipLegacyLocalStorage: true,
  disableCli: true,
  disableAutoUpdate: true,
  localServerOnly: true,
  localClientLabel: `${name} Desktop`,
  brandCopy: brandSquadCopy,
} as const;

export type DesktopProduct = typeof squadDesktopProduct;

export function selectDesktopProduct(input: {
  readonly isPackaged: boolean;
  readonly appName: string;
}): DesktopProduct | undefined {
  return input.isPackaged && input.appName === squadDesktopProduct.name
    ? squadDesktopProduct
    : undefined;
}

const cliDisabled = Effect.fail(
  new DesktopCliCommand.DesktopCliCommandError({
    message: `CLI integration is disabled in ${name}.`,
  }),
);

export const layerDisabledCliCommand = Layer.succeed(
  DesktopCliCommand.DesktopCliCommand,
  DesktopCliCommand.DesktopCliCommand.of({
    state: Effect.succeed({
      supported: false,
      installedPath: null,
      onPath: false,
      launcherPath: null,
    }),
    install: cliDisabled,
    uninstall: cliDisabled,
    addToPath: cliDisabled,
    installOnFirstLaunch: Effect.void,
  }),
);
