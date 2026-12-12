import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";

import * as Electron from "electron";
import { msg } from "gt-i18n";

import * as DesktopEnvironment from "../app/DesktopEnvironment.ts";
import { makeComponentLogger } from "../app/DesktopObservability.ts";
import * as DesktopState from "../app/DesktopState.ts";
import * as ElectronApp from "../electron/ElectronApp.ts";
import { getDesktopUrl } from "../electron/ElectronProtocol.ts";
import * as ElectronShell from "../electron/ElectronShell.ts";
import * as ElectronWindow from "../electron/ElectronWindow.ts";
import { m } from "../i18n/messages.ts";
import {
  MENU_BAR_USAGE_APPEARANCE_CHANNEL,
  MENU_BAR_USAGE_DARK_ARGUMENT,
  MENU_BAR_USAGE_PRELOAD_ARGUMENT,
} from "../ipc/menuBarUsageProtocol.ts";
import * as DesktopWindow from "./DesktopWindow.ts";
import { installRendererNavigationPolicy } from "./RendererNavigation.ts";

const POPOVER_WIDTH = 368;
const POPOVER_HEIGHT = 520;
const POPOVER_SCREEN_MARGIN = 8;
const POPOVER_TOP_GAP = 4;
const BLUR_TOGGLE_SUPPRESS_MS = 220;

function systemPrefersDark(): boolean {
  return Electron.systemPreferences.getUserDefault("AppleInterfaceStyle", "string") === "Dark";
}

function popoverBackground(dark: boolean): string {
  return dark ? "#000000" : "#ffffff";
}

function syncPopoverAppearance(window: Electron.BrowserWindow) {
  const dark = systemPrefersDark();
  window.setBackgroundColor(popoverBackground(dark));
  window.webContents.send(MENU_BAR_USAGE_APPEARANCE_CHANNEL, dark);
}

// Variant A Squad interlocking two-piece puzzle glyph rendered as a macOS template icon (18×18 @1x, 36×36 @2x).
const SQUAD_TRAY_ICON_1X_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAABIAAAASCAYAAABWzo5XAAAABmJLR0QA/wD/AP+gvaeTAAABL0lEQVQ4jc3SPSuFYRgH8J/jCAODjAwSOz4Bs0V8AZl8BkwU6mzKN0BMBgMDRcjbIJPoZLIIidLxbnhuuXvyeiz+dXU//+u6r/99vTz8N5QWkVODHlzg5i+Pr+AFR+lAG/K4TNk5+pDBWuR/CkIvgefRCuNRIG1TqP4i/mZjGcXNKY1sJiKXeA7fF5H/Fr2hhU0M4u4jtVworw4zIQFOUcBE4E04QD1acOK9tVxc0V1ILAReQDn6kcUxatGFfWzF1cRCw2hHA0ZDhVcYwqNkM0uYxgIm0YjOdGufba0MAzgLgtchtow5ya+Ry340tBQqMRLxqnB2RL6dDO4jxy5WfyCexj00YwPbkqGWYBGH6A4XZyXbzOPBe+t5rEs2+mvMB5G9YpJjVEjmU/XdxaLwChwnY0H/1dF4AAAAAElFTkSuQmCC";
const SQUAD_TRAY_ICON_2X_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAACQAAAAkCAYAAADhAJiYAAAABmJLR0QA/wD/AP+gvaeTAAACa0lEQVRYhe3XS4jNURwH8M+9GTMxIZrNSLKQPIqFpEhTHo0QJRFFWVAWNpJsWNOUxRgbj7KQzSQxrOSRhUdJKHYksvCYRDQP41qc82/+/vOfO9y5ZkrzrdO/8z3n/M73nPt7nMsYxjCGirAWHbiJfSiOpphm/EQp1Y6OpqArGTElfBhsciF+p+I4lqPmDzbpQhtOpbjdOIjxmbnTUZtj41UU14u7OITOZPBazimGaj8xJ66fiJ4KbKRbRyKmHn0VGlkfbcwYpphS1FBfxCSVe31h6Cl/jCImjWr45eG/FfQFJ/Eiw7/FVfz4G2ONfneuTtzG1wz/GM8y3IaMrQL2CqFcwoLIL8NrQzt2Y56gpmhka4q7m9owLeqNkI8mZ4QdjuMbU9xUXK5E0LxooCnFtacM38gxlB6HOuFn7MYB/dFYwJFygqrlQ5uE5JigC0+FrN2CnZEv4Vj85qJagnqFTJ1GreCHO3A+cjU4oUz+GpfDLcbz+E0wV7iBGszOWdMaRSVowEKsEQIEZuIinmB1am4Re7A5IbI+VMK3HK7bwHp1C7tyTnwuji+J/U1C9JYwJedAi5Rx6r9p2bCfhrOp8c94mFlzOt7cqtia9Udf1QQ14F68xeEU2MY8H6oEdVhaDUP/bS2rGor4ZGAOISS27UKEXB9kfV8VtXTjY9Jp87tzvRdqT4IiHmTmfBejQsjInYbn0K30J8b9wo2sEJLfI6kHt/B+bsGW2O/CGbyL/R6sE/5zZR/0KzOHS9AehfTiTrQ3Irhg4G28HKnN8zBfqPyJmD5sG2xyNR/p5TBLKDETcAn3R2jfMfx7/AKvvDOnF+VtdAAAAABJRU5ErkJggg==";

export interface MenuBarBoundsRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function computePopoverBounds(
  trayBounds: MenuBarBoundsRect,
  workArea: MenuBarBoundsRect,
  size: { readonly width: number; readonly height: number } = {
    width: POPOVER_WIDTH,
    height: POPOVER_HEIGHT,
  },
): MenuBarBoundsRect {
  const minX = workArea.x + POPOVER_SCREEN_MARGIN;
  const maxX = Math.max(minX, workArea.x + workArea.width - size.width - POPOVER_SCREEN_MARGIN);
  const centeredX = Math.round(trayBounds.x + trayBounds.width / 2 - size.width / 2);
  const x = Math.min(Math.max(centeredX, minX), maxX);

  const rawY = Math.round(Math.max(workArea.y, trayBounds.y + trayBounds.height) + POPOVER_TOP_GAP);
  const maxY = Math.max(
    workArea.y,
    workArea.y + workArea.height - size.height - POPOVER_SCREEN_MARGIN,
  );
  const y = Math.min(Math.max(rawY, workArea.y), maxY);

  return { x, y, width: size.width, height: size.height };
}

function buildTrayIcon(): Electron.NativeImage {
  const icon = Electron.nativeImage.createEmpty();
  icon.addRepresentation({
    scaleFactor: 1,
    width: 18,
    height: 18,
    dataURL: `data:image/png;base64,${SQUAD_TRAY_ICON_1X_BASE64}`,
  });
  icon.addRepresentation({
    scaleFactor: 2,
    width: 36,
    height: 36,
    dataURL: `data:image/png;base64,${SQUAD_TRAY_ICON_2X_BASE64}`,
  });
  icon.setTemplateImage(true);
  return icon;
}

export class DesktopMenuBarUsage extends Context.Service<
  DesktopMenuBarUsage,
  {
    readonly initialize: Effect.Effect<void>;
    readonly hide: Effect.Effect<void>;
  }
>()("@t3tools/desktop/window/DesktopMenuBarUsage") {}

const { logWarning: logMenuBarWarning } = makeComponentLogger("desktop-menubar-usage");

type DesktopMenuBarUsageRuntimeServices =
  | DesktopEnvironment.DesktopEnvironment
  | DesktopState.DesktopState
  | DesktopWindow.DesktopWindow
  | ElectronApp.ElectronApp
  | ElectronShell.ElectronShell
  | ElectronWindow.ElectronWindow;

/** @public */
export const make = Effect.gen(function* () {
  const environment = yield* DesktopEnvironment.DesktopEnvironment;
  const desktopState = yield* DesktopState.DesktopState;
  const desktopWindow = yield* DesktopWindow.DesktopWindow;
  const electronApp = yield* ElectronApp.ElectronApp;
  const electronShell = yield* ElectronShell.ElectronShell;
  const electronWindow = yield* ElectronWindow.ElectronWindow;
  const context = yield* Effect.context<DesktopMenuBarUsageRuntimeServices>();
  const runFork = Effect.runForkWith(context);
  const runPromise = Effect.runPromiseWith(context);
  const runSync = Effect.runSyncWith(context);

  let tray: Electron.Tray | null = null;
  let popoverWindow: Electron.BrowserWindow | null = null;
  let appearanceSubscription: number | undefined;
  let lastBlurAt = 0;
  let disposing = false;

  const hidePopover = Effect.sync(() => {
    if (popoverWindow && !popoverWindow.isDestroyed() && popoverWindow.isVisible()) {
      popoverWindow.hide();
    }
  });

  const ensurePopoverWindow = Effect.gen(function* () {
    if (popoverWindow && !popoverWindow.isDestroyed()) {
      return popoverWindow;
    }
    const dark = systemPrefersDark();
    const window = yield* electronWindow.create(
      {
        width: POPOVER_WIDTH,
        height: POPOVER_HEIGHT,
        frame: false,
        resizable: false,
        movable: true,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        show: false,
        roundedCorners: true,
        hasShadow: true,
        backgroundColor: popoverBackground(dark),
        webPreferences: {
          preload: environment.preloadPath,
          additionalArguments: [
            MENU_BAR_USAGE_PRELOAD_ARGUMENT,
            ...(dark ? [MENU_BAR_USAGE_DARK_ARGUMENT] : []),
          ],
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      },
      { auxiliary: true, ipcRole: "menu-bar-usage" },
    );

    window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    window.on("blur", () => {
      lastBlurAt = runSync(Clock.currentTimeMillis);
      if (!window.isDestroyed() && window.isVisible()) {
        window.hide();
      }
    });
    window.on("close", (event) => {
      if (disposing || runSync(Ref.get(desktopState.quitting))) return;
      event.preventDefault();
      if (!window.isDestroyed()) {
        window.hide();
      }
    });
    window.on("closed", () => {
      if (popoverWindow === window) {
        popoverWindow = null;
      }
    });
    window.webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown" && input.key === "Escape") {
        event.preventDefault();
        if (!window.isDestroyed()) {
          window.hide();
        }
      }
    });

    const applicationUrl = getDesktopUrl(environment.isDevelopment);
    installRendererNavigationPolicy(
      window.webContents,
      applicationUrl,
      (url) => {
        void runPromise(electronShell.openExternal(url));
      },
      { blockExternalRedirects: true },
    );
    const popoverUrl = `${applicationUrl}#/menubar-usage`;
    window.webContents.on("did-finish-load", () => syncPopoverAppearance(window));
    void window.loadURL(popoverUrl).catch(() => undefined);
    popoverWindow = window;
    return window;
  });

  const togglePopover = Effect.fn("desktop.menubarUsage.togglePopover")(function* (
    trayBounds: Electron.Rectangle,
  ) {
    if (yield* Ref.get(desktopState.quitting)) return;
    if (popoverWindow && !popoverWindow.isDestroyed() && popoverWindow.isVisible()) {
      popoverWindow.hide();
      return;
    }
    // Clicking the tray icon while open blurs the popover first; avoid immediately reopening it.
    const now = yield* Clock.currentTimeMillis;
    if (now - lastBlurAt < BLUR_TOGGLE_SUPPRESS_MS) {
      return;
    }
    const window = yield* ensurePopoverWindow;
    syncPopoverAppearance(window);
    const display = Electron.screen.getDisplayMatching(trayBounds);
    const bounds = computePopoverBounds(trayBounds, display.workArea, {
      width: POPOVER_WIDTH,
      height: POPOVER_HEIGHT,
    });
    window.setBounds(bounds, false);
    window.show();
    window.focus();
  });

  const handleTrayClick = (trayBounds: Electron.Rectangle) => {
    runFork(
      togglePopover(trayBounds).pipe(
        Effect.catchCause((cause) =>
          logMenuBarWarning("failed to toggle menu bar usage popover", { cause }),
        ),
      ),
    );
  };

  const openUsageFromTray = hidePopover.pipe(
    Effect.andThen(desktopWindow.dispatchMenuAction("open-usage", { reveal: true })),
    Effect.catchCause((cause) =>
      logMenuBarWarning("failed to open usage page from tray", { cause }),
    ),
  );

  const revealMainFromTray = hidePopover.pipe(
    Effect.andThen(desktopWindow.revealOrCreateMain),
    Effect.asVoid,
    Effect.catchCause((cause) =>
      logMenuBarWarning("failed to reveal main window from tray", { cause }),
    ),
  );

  const showContextMenu = () => {
    if (!tray || tray.isDestroyed()) return;
    const menu = Electron.Menu.buildFromTemplate([
      {
        label: m(msg("Open {appName}"), { appName: environment.displayName }),
        click: () => runFork(revealMainFromTray),
      },
      {
        label: m(msg("Open Usage")),
        click: () => runFork(openUsageFromTray),
      },
      { type: "separator" },
      {
        label: m(msg("Quit {appName}"), { appName: environment.displayName }),
        click: () => runFork(electronApp.quit),
      },
    ]);
    tray.popUpContextMenu(menu);
  };

  yield* Effect.addFinalizer(() =>
    Effect.sync(() => {
      disposing = true;
      if (appearanceSubscription !== undefined) {
        Electron.systemPreferences.unsubscribeNotification(appearanceSubscription);
        appearanceSubscription = undefined;
      }
      if (popoverWindow && !popoverWindow.isDestroyed()) {
        popoverWindow.destroy();
      }
      popoverWindow = null;
      if (tray && !tray.isDestroyed()) {
        tray.destroy();
      }
      tray = null;
    }),
  );

  const initialize = Effect.sync(() => {
    if (environment.platform !== "darwin") return;
    if (tray !== null && !tray.isDestroyed()) return;

    const createdTray = new Electron.Tray(buildTrayIcon());
    createdTray.setToolTip(environment.displayName);
    createdTray.setIgnoreDoubleClickEvents(true);
    createdTray.on("click", (_event, bounds) => {
      handleTrayClick(bounds);
    });
    createdTray.on("right-click", () => {
      showContextMenu();
    });
    tray = createdTray;
    appearanceSubscription = Electron.systemPreferences.subscribeNotification(
      "AppleInterfaceThemeChangedNotification",
      () => {
        if (popoverWindow && !popoverWindow.isDestroyed()) syncPopoverAppearance(popoverWindow);
      },
    );
  });

  return DesktopMenuBarUsage.of({
    initialize,
    hide: hidePopover,
  });
});

export const layer = Layer.effect(DesktopMenuBarUsage, make);
