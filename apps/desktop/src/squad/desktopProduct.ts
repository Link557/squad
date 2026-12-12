import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import * as DesktopCliCommand from "../app/DesktopCliCommand.ts";

const name = "Squad";
const PRESERVED_TOKEN_PATTERN = /(https?:\/\/\S+|t3code:\/\/\S+|@t3tools\/\S+)/gi;

function brandDesktopCopy(text: string): string {
  if (!/t3\s*code/i.test(text)) return text;
  return text
    .split(PRESERVED_TOKEN_PATTERN)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/T3\s+Code\s*\((?:Beta|Nightly|Dev)\)/gi, name)
        .replace(/T3\s+Code/gi, name)
        .replace(/T3Code/gi, name);
    })
    .join("");
}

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
  brandCopy: brandDesktopCopy,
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
