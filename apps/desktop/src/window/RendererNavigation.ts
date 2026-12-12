import * as Option from "effect/Option";

import { parseSafeExternalUrl, parseWebExternalUrl } from "../electron/ElectronShell.ts";

export function isSameOriginRendererNavigation(input: {
  readonly applicationUrl: string;
  readonly navigationUrl: string;
}): boolean {
  try {
    const applicationUrl = new URL(input.applicationUrl);
    const navigationUrl = new URL(input.navigationUrl);
    // Node serializes custom-scheme origins as "null", even for different hosts and schemes.
    return (
      applicationUrl.host !== "" &&
      navigationUrl.protocol === applicationUrl.protocol &&
      navigationUrl.host === applicationUrl.host
    );
  } catch {
    return false;
  }
}

export function installRendererNavigationPolicy(
  contents: Electron.WebContents,
  applicationUrl: string,
  openExternal: (url: string) => void,
  options?: { readonly blockExternalRedirects: boolean },
): void {
  // Popups from every frame arrive without a caller. Only web links can reach the OS.
  contents.setWindowOpenHandler(({ url }) => {
    if (Option.isSome(parseWebExternalUrl(url))) openExternal(url);
    return { action: "deny" };
  });
  // Chromium would otherwise hand external protocols to the OS without going through ElectronShell.
  contents.session.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(permission !== "openExternal"),
  );
  contents.on("will-navigate", (event) => {
    if (isSameOriginRendererNavigation({ applicationUrl, navigationUrl: event.url })) return;

    event.preventDefault();
    if (Option.isSome(parseSafeExternalUrl(event.url))) openExternal(event.url);
  });
  if (options?.blockExternalRedirects) {
    contents.on("will-redirect", (event) => {
      if (
        event.isMainFrame &&
        !isSameOriginRendererNavigation({ applicationUrl, navigationUrl: event.url })
      ) {
        event.preventDefault();
      }
    });
  }
}
