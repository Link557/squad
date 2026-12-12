import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { assert, it } from "@effect/vitest";
import { vi } from "vite-plus/test";

vi.mock("electron", () => ({}));

import { GET_APP_BRANDING_CHANNEL, OPEN_USAGE_PAGE_CHANNEL } from "./channels.ts";
import * as ElectronWindow from "../electron/ElectronWindow.ts";
import * as DesktopIpc from "./DesktopIpc.ts";

it.effect("requires the app origin and restricts the usage popover to its allowed channels", () =>
  Effect.gen(function* () {
    const mainFrame = { origin: "t3code://app", url: "t3code://app/" };
    const popoverFrame = { origin: "t3code://app", url: "t3code://app/#/menubar-usage" };
    const invoke = new Map<string, DesktopIpc.DesktopIpcHandleListener>();
    const sync = new Map<string, DesktopIpc.DesktopIpcSyncListener>();
    const ipc = yield* DesktopIpc.DesktopIpc.pipe(
      Effect.provide(
        DesktopIpc.layer(
          {
            removeHandler: (channel) => void invoke.delete(channel),
            handle: (channel, listener) => void invoke.set(channel, listener),
            removeAllListeners: (channel) => void sync.delete(channel),
            on: (channel, listener) => void sync.set(channel, listener),
          },
          "t3code://app",
        ).pipe(
          Layer.provide(
            Layer.mock(ElectronWindow.ElectronWindow, {
              main: Effect.succeedSome({
                webContents: { id: 1, mainFrame },
              } as unknown as Electron.BrowserWindow),
              menuBarUsageWindows: Effect.succeed([
                {
                  webContents: { id: 3, mainFrame: popoverFrame },
                } as unknown as Electron.BrowserWindow,
              ]),
            }),
          ),
        ),
      ),
    );
    yield* ipc.handle(
      DesktopIpc.makeIpcMethod({
        channel: "token",
        payload: Schema.Void,
        result: Schema.String,
        handler: () => Effect.succeed("secret"),
      }),
    );
    yield* ipc.handleSync({ channel: "token-sync", handler: () => Effect.succeed("secret") });

    yield* ipc.handle({
      channel: OPEN_USAGE_PAGE_CHANNEL,
      handler: () => Effect.succeed("opened"),
    });
    yield* ipc.handleSync({
      channel: GET_APP_BRANDING_CHANNEL,
      handler: () => Effect.succeed("brand"),
    });

    const senders = {
      app: { sender: { id: 1 }, senderFrame: mainFrame },
      appSubframe: { sender: { id: 1 }, senderFrame: {} },
      popover: { sender: { id: 3 }, senderFrame: popoverFrame },
      popoverSubframe: { sender: { id: 3 }, senderFrame: {} },
      previewGuest: { sender: { id: 2 }, senderFrame: {} },
    };
    const call = (channel: string, sender: DesktopIpc.DesktopIpcInvokeEvent) =>
      Effect.promise(() =>
        Promise.resolve(invoke.get(channel)!(sender, undefined)).catch(() => "rejected"),
      );
    const callSync = (channel: string, sender: DesktopIpc.DesktopIpcInvokeEvent) => {
      const event = { ...sender, returnValue: "unset" as unknown };
      sync.get(channel)!(event);
      return event.returnValue;
    };
    const results: Record<string, unknown> = {};
    for (const [name, sender] of Object.entries(senders)) {
      results[name] = [
        yield* call("token", sender),
        callSync("token-sync", sender),
        yield* call(OPEN_USAGE_PAGE_CHANNEL, sender),
        callSync(GET_APP_BRANDING_CHANNEL, sender),
      ];
    }
    assert.deepEqual(results, {
      app: ["secret", "secret", "opened", "brand"],
      appSubframe: ["rejected", undefined, "rejected", undefined],
      popover: ["rejected", undefined, "opened", "brand"],
      popoverSubframe: ["rejected", undefined, "rejected", undefined],
      previewGuest: ["rejected", undefined, "rejected", undefined],
    });

    for (const url of ["https://example.com/", "t3code://other/", "about:blank"]) {
      mainFrame.url = url;
      popoverFrame.url = url;
      assert.equal(yield* call("token", senders.app), "rejected", url);
      assert.isUndefined(callSync("token-sync", senders.app), url);
      assert.equal(yield* call(OPEN_USAGE_PAGE_CHANNEL, senders.popover), "rejected", url);
      assert.isUndefined(callSync(GET_APP_BRANDING_CHANNEL, senders.popover), url);
    }
    popoverFrame.url = "t3code://app/#/menubar-usage";
    popoverFrame.origin = "null";
    assert.equal(yield* call(OPEN_USAGE_PAGE_CHANNEL, senders.popover), "rejected");
  }),
);
