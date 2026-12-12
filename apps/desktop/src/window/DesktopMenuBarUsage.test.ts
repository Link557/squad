import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";
import { vi } from "vite-plus/test";

vi.mock("electron", () => ({
  nativeImage: {
    createEmpty: () => ({ addRepresentation: vi.fn(), setTemplateImage: vi.fn() }),
  },
  screen: {
    getDisplayMatching: () => ({ workArea: { x: 0, y: 25, width: 1440, height: 875 } }),
  },
  systemPreferences: {
    getUserDefault: () => "Dark",
    subscribeNotification: vi.fn(),
    unsubscribeNotification: vi.fn(),
  },
  Tray: class {
    setToolTip() {}
    setIgnoreDoubleClickEvents() {}
    isDestroyed() {
      return false;
    }
    on = trayOn;
    destroy() {}
  },
}));

const trayOn = vi.hoisted(() => vi.fn());

import * as DesktopEnvironment from "../app/DesktopEnvironment.ts";
import * as DesktopState from "../app/DesktopState.ts";
import * as ElectronApp from "../electron/ElectronApp.ts";
import * as ElectronShell from "../electron/ElectronShell.ts";
import * as ElectronWindow from "../electron/ElectronWindow.ts";
import {
  MENU_BAR_USAGE_DARK_ARGUMENT,
  MENU_BAR_USAGE_PRELOAD_ARGUMENT,
} from "../ipc/menuBarUsageProtocol.ts";
import * as DesktopWindow from "./DesktopWindow.ts";

import { computePopoverBounds, make } from "./DesktopMenuBarUsage.ts";

describe("computePopoverBounds", () => {
  const workArea = { x: 0, y: 25, width: 1440, height: 875 };

  it("centers the popover directly below the tray icon when within screen bounds", () => {
    const bounds = computePopoverBounds({ x: 980, y: 0, width: 28, height: 25 }, workArea, {
      width: 368,
      height: 520,
    });

    assert.deepEqual(bounds, {
      x: 810,
      y: 29,
      width: 368,
      height: 520,
    });
  });

  it("clamps to the right edge of the display work area", () => {
    const bounds = computePopoverBounds({ x: 1400, y: 0, width: 28, height: 25 }, workArea, {
      width: 368,
      height: 520,
    });

    assert.deepEqual(bounds, {
      x: 1064,
      y: 29,
      width: 368,
      height: 520,
    });
  });

  it("clamps to the left edge on secondary monitors with non-zero origins", () => {
    const bounds = computePopoverBounds(
      { x: 1450, y: 0, width: 24, height: 25 },
      { x: 1440, y: 25, width: 1280, height: 775 },
      { width: 368, height: 520 },
    );

    assert.deepEqual(bounds, {
      x: 1448,
      y: 29,
      width: 368,
      height: 520,
    });
  });

  it("places the popover below a notched menu bar workArea.y", () => {
    const bounds = computePopoverBounds(
      { x: 1100, y: 0, width: 24, height: 24 },
      { x: 0, y: 38, width: 1512, height: 944 },
      { width: 368, height: 520 },
    );

    assert.deepEqual(bounds, {
      x: 928,
      y: 42,
      width: 368,
      height: 520,
    });
  });
});

it.effect("blocks external navigation and popups before loading the usage popover", () =>
  Effect.gen(function* () {
    trayOn.mockClear();
    type NavigationEvent = { preventDefault(): void; url: string; isMainFrame?: boolean };
    const navigations = new Map<string, (event: NavigationEvent) => void>();
    const setWindowOpenHandler = vi.fn<Electron.WebContents["setWindowOpenHandler"]>();
    const loaded = yield* Deferred.make<{ url: string; guarded: boolean }>();
    const loadURL = (url: string) => {
      Deferred.doneUnsafe(
        loaded,
        Effect.succeed({
          url,
          guarded:
            navigations.has("will-navigate") &&
            navigations.has("will-redirect") &&
            setWindowOpenHandler.mock.calls.length === 1,
        }),
      );
      return Promise.resolve();
    };
    const window = {
      loadURL,
      setVisibleOnAllWorkspaces: vi.fn(),
      setBackgroundColor: vi.fn(),
      setBounds: vi.fn(),
      on: vi.fn(),
      show: vi.fn(),
      focus: vi.fn(),
      isDestroyed: () => false,
      destroy: vi.fn(),
      webContents: {
        on: (event: string, listener: (event: NavigationEvent) => void) =>
          navigations.set(event, listener),
        session: { setPermissionRequestHandler: vi.fn() },
        send: vi.fn(),
        setWindowOpenHandler,
      },
    } as unknown as Electron.BrowserWindow;
    const openExternal = vi.fn((_url: unknown) => Effect.succeed(true));
    const createWindow = vi.fn<ElectronWindow.ElectronWindow["Service"]["create"]>(() =>
      Effect.succeed(window),
    );
    const dependencies = Layer.mergeAll(
      Layer.mock(DesktopEnvironment.DesktopEnvironment, {
        platform: "darwin",
        displayName: "T3 Code",
        isDevelopment: true,
        preloadPath: "/app/preload.cjs",
      } as DesktopEnvironment.DesktopEnvironment["Service"]),
      DesktopState.layer,
      Layer.mock(DesktopWindow.DesktopWindow, {
        dispatchMenuAction: () => Effect.void,
        revealOrCreateMain: Effect.succeed(window),
      }),
      Layer.mock(ElectronApp.ElectronApp, {}),
      Layer.mock(ElectronShell.ElectronShell, { openExternal }),
      Layer.mock(ElectronWindow.ElectronWindow, { create: createWindow }),
    );
    const menuBarUsage = yield* make.pipe(Effect.provide(dependencies));

    yield* menuBarUsage.initialize;
    const click = trayOn.mock.calls.find(([event]) => event === "click")?.[1];
    assert.isFunction(click);
    yield* TestClock.adjust("1 second");
    click({}, { x: 1200, y: 0, width: 28, height: 25 });
    assert.deepEqual(yield* Deferred.await(loaded), {
      url: "t3code-dev://app/#/menubar-usage",
      guarded: true,
    });
    const [options, behavior] = createWindow.mock.calls[0]!;
    assert.deepEqual(behavior, { auxiliary: true, ipcRole: "menu-bar-usage" });
    assert.deepEqual(options.webPreferences?.additionalArguments, [
      MENU_BAR_USAGE_PRELOAD_ARGUMENT,
      MENU_BAR_USAGE_DARK_ARGUMENT,
    ]);

    const preventDefault = vi.fn();
    const willNavigate = navigations.get("will-navigate")!;
    willNavigate({ preventDefault, url: "t3code-dev://app/#/menubar-usage" });
    assert.equal(preventDefault.mock.calls.length, 0);
    willNavigate({ preventDefault, url: "https://example.com/usage" });
    assert.equal(preventDefault.mock.calls.length, 1);

    navigations.get("will-redirect")!({
      preventDefault,
      isMainFrame: true,
      url: "https://example.com/redirect",
    });
    assert.equal(preventDefault.mock.calls.length, 2);

    const openWindow = setWindowOpenHandler.mock.calls[0]![0];
    assert.deepEqual(openWindow({ url: "https://example.com/docs" } as Electron.HandlerDetails), {
      action: "deny",
    });
    assert.deepEqual(openWindow({ url: "file:///tmp/test.html" } as Electron.HandlerDetails), {
      action: "deny",
    });
    assert.deepEqual(openExternal.mock.calls, [
      ["https://example.com/usage"],
      ["https://example.com/docs"],
    ]);
  }),
);
