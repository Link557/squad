import { assert, it, vi } from "vite-plus/test";

import {
  MENU_BAR_USAGE_DARK_ARGUMENT,
  MENU_BAR_USAGE_PRELOAD_ARGUMENT,
  menuBarUsageIpcMethods,
} from "./ipc/menuBarUsageProtocol.ts";

const { exposeInMainWorld, exposeClerkBridge, invoke, sendSync } = vi.hoisted(() => ({
  exposeInMainWorld: vi.fn<(name: string, bridge: object) => void>(),
  exposeClerkBridge: vi.fn(),
  invoke: vi.fn(() => Promise.resolve()),
  sendSync: vi.fn(),
}));

vi.mock("electron", () => ({
  contextBridge: { exposeInMainWorld },
  ipcRenderer: { invoke, sendSync },
}));
vi.mock("@clerk/electron/preload", () => ({ exposeClerkBridge }));

it("exposes only the menu bar bridge and sends only its allowed channels", async () => {
  process.argv.push(MENU_BAR_USAGE_PRELOAD_ARGUMENT, MENU_BAR_USAGE_DARK_ARGUMENT);
  try {
    await import("./preload.ts");
  } finally {
    process.argv.pop();
    process.argv.pop();
  }

  assert.isEmpty(exposeClerkBridge.mock.calls);
  assert.isEmpty(invoke.mock.calls);
  assert.isEmpty(sendSync.mock.calls);
  assert.equal(exposeInMainWorld.mock.calls.length, 1);

  const [name, exposed] = exposeInMainWorld.mock.calls[0]!;
  assert.equal(name, "desktopBridge");
  assert.sameMembers(Object.keys(exposed), [
    ...Object.keys(menuBarUsageIpcMethods),
    "getClientPlatform",
    "isMenuBarUsagePopover",
    "menuBarUsagePrefersDark",
    "onMenuBarUsageAppearanceChanged",
  ]);
  assert.propertyVal(exposed, "menuBarUsagePrefersDark", true);
  const bridge = exposed as Record<string, () => unknown>;
  for (const [method, channel] of Object.entries(menuBarUsageIpcMethods)) {
    invoke.mockClear();
    sendSync.mockClear();
    await bridge[method]!();
    assert.deepEqual([...invoke.mock.calls, ...sendSync.mock.calls], [[channel]], method);
  }
});
