import { RegistryContext } from "@effect/atom-react";
import { AtomRegistry, type Atom } from "effect/reactivity";
import { EnvironmentId, USAGE_CONTRACT_VERSION, type ServerConfig } from "@t3tools/contracts";
import { mergeUsage } from "@t3tools/shared/usageMerge";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { commands, page, userEvent } from "vite-plus/test/browser";
import { describe, expect, it, vi } from "vite-plus/test";

import "~/index.css";
import "./theme.css";
import { act, render } from "../../test/render";
import { saveUsagePagePreferences } from "../components/usage/usagePagePreferences";
import { SharedTooltipProvider } from "../components/ui/shared-tooltip";
import { Route as UsageRoute } from "../routes/_chat.usage";
import { primaryServerConfigAtom } from "../state/server";
import { SidebarProvider } from "../components/ui/sidebar";
import { UsageNav } from "./UsageNav";
import { MenuBarUsagePopover } from "./MenuBarUsagePopover";
import { UsageVisibilitySettings } from "./UsageVisibilitySettings";
import { setUsageAgentShown, setUsageStackEnabled } from "./usageVisibility";

const fixture = vi.hoisted(() => {
  const checkedAt = "2026-11-27T00:00:00.000Z";
  const deepseek = {
    driver: "deepseek",
    enabled: true,
    installed: true,
    status: "ready",
    auth: { status: "authenticated" },
    instanceId: "deepseek",
    displayName: "DeepSeek",
    usageLimits: {
      checkedAt,
      windows: [],
      balance: { currency: "CNY", total: 48.2, available: true, granted: 8.2, toppedUp: 40 },
      unavailable: { reason: "probeFailed", message: "查询超时，请刷新余额。" },
    },
  };
  const presentations = new Map([
    [
      "local",
      {
        entry: { target: { label: "本机" } },
        connection: { phase: "available" },
        serverConfig: { providers: [deepseek] },
      },
    ],
    [
      "remote",
      {
        entry: { target: { label: "工作站" } },
        connection: { phase: "available" },
        serverConfig: {
          providers: [
            {
              ...deepseek,
              instanceId: "deepseek-usd",
              displayName: "DeepSeek USD",
              usageLimits: {
                checkedAt: "2026-11-27T01:00:00.000Z",
                windows: [
                  {
                    id: "seven_day",
                    kind: "weekly",
                    label: "Native balance window",
                    usedPercent: 50,
                  },
                ],
                balance: { currency: "USD", total: 7.3, available: true },
              },
            },
          ],
        },
      },
    ],
  ]);
  return { checkedAt, deepseek, presentations };
});

vi.mock(import("../state/presentation"), async (original) => {
  const actual = await original();
  const { Atom } = await import("effect/reactivity");
  const presentationsAtom = Atom.make(fixture.presentations);
  return {
    ...actual,
    environmentPresentations: {
      ...actual.environmentPresentations,
      presentationsAtom: presentationsAtom as never,
      presentationsWithProvidersAtom: presentationsAtom as never,
    },
  };
});

vi.mock(import("../state/usage"), async (original) => ({
  ...(await original()),
  useUsage: (window, ids) => {
    const merged = mergeUsage([], USAGE_CONTRACT_VERSION);
    const environments = [...fixture.presentations].map(([id, presentation]) => ({
      environmentId: EnvironmentId.make(id),
      label: presentation.entry.target.label,
      pinned: false,
      accessRequests: [],
      isConnected: true,
      isPending: false,
      canReadDiagnostics: true,
      error: null,
      summary: {
        ...window,
        contractVersion: USAGE_CONTRACT_VERSION,
        readAt: fixture.checkedAt,
        buckets: [],
        sources: [],
        pricing: {
          status: "unavailable" as const,
          source: "test",
          fetchedAt: null,
          knownModels: 0,
        },
        scanDurationMs: 0,
      },
    }));
    return {
      merged,
      environments,
      selectedEnvironments: environments.filter(
        ({ environmentId }) => ids == null || ids.has(environmentId),
      ),
      shown: { window, merged, environments },
      isPartial: false,
      isPending: false,
      refresh: async () => {},
    };
  },
}));

vi.mock(import("../components/chat/GlobalVoiceInputIndicator"), () => ({
  GlobalVoiceInputIndicator: () => null,
}));

vi.mock("../state/server", async (original) => {
  const actual = await original<typeof import("../state/server")>();
  const { Atom } = await import("effect/reactivity");
  const { checkedAt } = fixture;
  const provider = (driver: string, windows: ReadonlyArray<Record<string, unknown>>) => ({
    driver,
    enabled: true,
    instanceId: driver,
    usageLimits: { checkedAt, windows },
  });
  return {
    ...actual,
    primaryServerConfigAtom: Atom.make({
      providers: [
        provider("claudeAgent", [
          { id: "five_hour", kind: "session", label: "5 小时", usedPercent: 20 },
          { id: "seven_day", kind: "weekly", label: "本周", usedPercent: 40 },
        ]),
        // Codex reports a weekly window only.
        provider("codex", [{ id: "secondary", kind: "weekly", label: "本周", usedPercent: 55 }]),
        provider("antigravity", [
          { id: "five_hour", kind: "session", label: "5 小时", usedPercent: 30 },
          { id: "seven_day", kind: "weekly", label: "本周", usedPercent: 25 },
        ]),
        { ...fixture.deepseek, instanceId: "deepseek-pending", usageLimits: undefined },
        fixture.deepseek,
      ],
    }),
  };
});

const LAYOUT_KEY = "squad:usage-layout";

function stage(saved?: unknown, realPointer = false): Disposable & { readonly host: HTMLElement } {
  const resetVisibility = () => {
    setUsageStackEnabled(true);
    for (const agent of ["claudeAgent", "codex", "antigravity", "deepseek"])
      setUsageAgentShown(agent, true);
  };
  resetVisibility();
  if (saved === undefined) window.localStorage.removeItem(LAYOUT_KEY);
  else window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(saved));
  const capture = realPointer
    ? undefined
    : vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(() => {});
  const host = document.createElement("div");
  host.style.cssText = "width: 256px; padding: 40px 8px;";
  document.body.append(host);
  return {
    host,
    [Symbol.dispose]() {
      host.remove();
      capture?.mockRestore();
      window.localStorage.removeItem(LAYOUT_KEY);
      resetVisibility();
    },
  };
}

function pointer(target: Element, type: string, x: number, y: number): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 7, button: 0, clientX: x, clientY: y }),
  );
}

const rows = () => [...document.querySelectorAll<HTMLElement>("[data-usage-row]")];
const block = (agent: string) =>
  document.querySelector<HTMLElement>(`[data-usage-block="${agent}"]:not([data-usage-preview])`)!;
const center = (element: Element) => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

describe("UsageNav assembly", () => {
  it("shows one row per agent, renders mascot dual-meters, and links each to its provider usage view", async () => {
    using s = stage();
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    expect(rows()).toHaveLength(4);
    expect(block("claudeAgent").textContent).toContain("5h 80% · 周 60%");
    expect(block("codex").textContent).toContain("周 45%");
    expect(block("codex").textContent).not.toContain("5h");
    expect(block("antigravity").textContent).toContain("5h 70% · 周 75%");

    const agIcon = block("antigravity").querySelector("[data-quota-antigravity]");
    expect(agIcon).not.toBeNull();
    expect(agIcon?.getAttribute("data-five-hour")).toBe("70");
    expect(agIcon?.getAttribute("data-weekly")).toBe("75");

    expect(block("claudeAgent").getAttribute("href")).toContain("provider=claude");
    expect(block("codex").getAttribute("href")).toContain("provider=codex");
    expect(block("antigravity").getAttribute("href")).toContain("provider=antigravity");
  });

  it("persists the previewed order when the left block is dragged past a hidden block to the right", async () => {
    using s = stage([["codex", "claudeAgent", "deepseek"]], true);
    setUsageAgentShown("claudeAgent", false);
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    const firstRowOrder = () =>
      [...rows()[0]!.querySelectorAll<HTMLElement>("[data-usage-block]")].map(
        (element) => element.dataset.usageBlock,
      );
    const codex = page.getByRole("link", { name: "查看 Codex 使用情况" });
    const deepseek = page.getByRole("link", { name: "查看 DeepSeek 使用情况" });
    await codex.hover();
    await commands.pointerDown();
    try {
      await deepseek.hover();
      expect(firstRowOrder()).toEqual(["deepseek", "codex"]);
    } finally {
      await commands.pointerUp();
    }
    expect(firstRowOrder()).toEqual(["deepseek", "codex"]);
    expect(JSON.parse(window.localStorage.getItem(LAYOUT_KEY)!)[0]).toEqual([
      "deepseek",
      "claudeAgent",
      "codex",
    ]);
    await act(() => setUsageAgentShown("claudeAgent", true));
    expect(firstRowOrder()).toEqual(["deepseek", "claudeAgent", "codex"]);
  });

  it("merges after resting on a row, then splits back out", async () => {
    using s = stage();
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    const deepseek = block("deepseek");
    const from = center(deepseek);
    const target = center(rows()[0]!);
    await act(() => {
      pointer(deepseek, "pointerdown", from.x, from.y);
      pointer(deepseek, "pointermove", from.x, from.y - 10);
      pointer(deepseek, "pointermove", target.x + 60, target.y);
    });
    expect(rows()[0]!.hasAttribute("data-merge-pending")).toBe(true);
    // The merge preview arms after the pointer rests on the row.
    await vi.waitFor(() => expect(rows()[0]!.hasAttribute("data-merge-armed")).toBe(true), {
      timeout: 2000,
    });
    await act(() => pointer(deepseek, "pointerup", target.x + 60, target.y));

    expect(rows()).toHaveLength(3);
    expect(rows()[0]!.dataset.usageDensity).toBe("quota");
    // A shared row drops the four-character status words.
    expect(rows()[0]!.querySelector(".desk-usage-label")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(LAYOUT_KEY)!)).toEqual([
      ["claudeAgent", "deepseek"],
      ["codex"],
      ["antigravity"],
    ]);

    // Drag it below the row to give it its own line again.
    const merged = block("deepseek");
    const start = center(merged);
    const below = rows().at(-1)!.getBoundingClientRect().bottom + 6;
    await act(() => {
      pointer(merged, "pointerdown", start.x, start.y);
      pointer(merged, "pointermove", start.x, start.y + 10);
      pointer(merged, "pointermove", start.x, below);
    });
    expect(document.querySelector(".desk-usage-gap")).not.toBeNull();
    await act(() => pointer(merged, "pointerup", start.x, below));
    expect(rows()).toHaveLength(4);
    expect(JSON.parse(window.localStorage.getItem(LAYOUT_KEY)!)).toEqual([
      ["claudeAgent"],
      ["codex"],
      ["antigravity"],
      ["deepseek"],
    ]);
  });

  it("does not merge on a quick pass and reorders rows through the gap", async () => {
    using s = stage();
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    const codex = block("codex");
    const from = center(codex);
    const top = rows()[0]!.getBoundingClientRect().top + 2;
    await act(() => {
      pointer(codex, "pointerdown", from.x, from.y);
      pointer(codex, "pointermove", from.x, from.y - 10);
      pointer(codex, "pointermove", from.x, top);
      pointer(codex, "pointerup", from.x, top);
    });
    expect(
      rows().map((row) =>
        row.querySelector("[data-usage-block]")!.getAttribute("data-usage-block"),
      ),
    ).toEqual(["codex", "claudeAgent", "antigravity", "deepseek"]);
  });

  it("goes from icon and quota to the tightest share to icons as a row fills", async () => {
    using s = stage([["claudeAgent", "codex"]]);
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    expect(rows()[0]!.dataset.usageDensity).toBe("quota");
    expect(block("claudeAgent").getBoundingClientRect().right).toBeLessThanOrEqual(
      block("codex").getBoundingClientRect().left + 1,
    );
  });

  it("follows Settings → Sidebar: untick an agent, or switch the whole stack off", async () => {
    using s = stage();
    await using screen = await render(
      <SidebarProvider>
        <div style={{ display: "flex", flexDirection: "column", gap: 24, width: 560 }}>
          <UsageVisibilitySettings />
          <UsageNav />
        </div>
      </SidebarProvider>,
      { container: s.host },
    );
    const agents = () =>
      [...document.querySelectorAll("[data-usage-agent]")].map((row) =>
        row.getAttribute("data-usage-agent"),
      );
    expect(agents()).toEqual(["claudeAgent", "codex", "antigravity", "deepseek"]);

    await screen.getByRole("checkbox", { name: "在侧栏显示 DeepSeek 的额度" }).click();
    await vi.waitFor(() => expect(rows()).toHaveLength(3));
    expect(document.querySelector('[data-usage-block="deepseek"]')).toBeNull();

    await screen.getByRole("switch", { name: "侧栏额度" }).click();
    await vi.waitFor(() => expect(rows()).toHaveLength(0));
    expect(agents()).toEqual([]);

    // Back on: the stack returns with DeepSeek still unticked.
    await screen.getByRole("switch", { name: "侧栏额度" }).click();
    await vi.waitFor(() => expect(rows()).toHaveLength(3));
    expect(agents()).toEqual(["claudeAgent", "codex", "antigravity", "deepseek"]);
  });
});

it.each([
  ["deepseek", "DeepSeek"],
  ["antigravity", "Antigravity"],
  [null, null],
] as const)("transitions from loading to a config with %s", async (driver, name) => {
  using s = stage();
  const atom = primaryServerConfigAtom as Atom.Writable<ServerConfig | null>;
  const registry = AtomRegistry.make();
  const configured = registry.get(atom)!;
  registry.set(atom, null);
  const view = (
    <RegistryContext.Provider value={registry}>
      <SidebarProvider>
        <UsageVisibilitySettings />
        <UsageNav />
      </SidebarProvider>
    </RegistryContext.Provider>
  );
  await using screen = await render(view, { container: s.host });
  const stack = () => s.host.querySelector(".desk-usage-stack");
  const idsFor = (selector: string, attribute: string) =>
    [...s.host.querySelectorAll(selector)].map((element) => element.getAttribute(attribute));

  expect(stack()?.querySelector('[role="status"]')?.textContent).toBe("读取中…");
  expect(stack()?.querySelector("a, [data-usage-block], [draggable]")).toBeNull();
  expect(idsFor("[data-usage-agent]", "data-usage-agent")).toEqual([]);

  await act(() =>
    registry.set(atom, {
      ...configured,
      providers: configured.providers.filter((provider) => provider.driver === driver),
    }),
  );
  const expected = driver === null ? [] : [driver];
  expect(idsFor("[data-usage-block]", "data-usage-block")).toEqual(expected);
  expect(idsFor("[data-usage-agent]", "data-usage-agent")).toEqual(expected);
  if (name === null) {
    expect(stack()).toBeNull();
    return;
  }

  const checkbox = screen.getByRole("checkbox", { name: `在侧栏显示 ${name} 的额度` });
  await expect.element(checkbox).toBeChecked();
  await checkbox.click();
  await expect.element(checkbox).not.toBeChecked();
  expect(stack()).toBeNull();
});

const densityCases = [
  { agents: ["deepseek"], density: "full", content: "声呐失联余额 ¥48.20" },
  { agents: ["codex", "deepseek"], density: "quota", content: "¥48.20" },
  { agents: ["claudeAgent", "codex", "deepseek"], density: "tightest", content: "¥48" },
  { agents: ["claudeAgent", "codex", "antigravity", "deepseek"], density: "icon", content: "" },
];

it.each(densityCases)(
  "renders DeepSeek at $density density",
  async ({ agents, density, content }) => {
    using s = stage([agents]);
    await using _screen = await render(
      <SidebarProvider>
        <UsageNav />
      </SidebarProvider>,
      { container: s.host },
    );
    const link = block("deepseek");
    expect(link.dataset.usageDensity).toBe(density);
    expect(link.textContent).toBe(content);
    expect(link.querySelector("[data-quota-ring]")?.hasAttribute("stroke-dasharray")).toBe(false);
  },
);

function QuotaRouteLayout() {
  return (
    <SidebarProvider>
      <SharedTooltipProvider>
        <UsageNav />
        <Outlet />
      </SharedTooltipProvider>
    </SidebarProvider>
  );
}

function quotaRouter() {
  const root = createRootRoute({ component: QuotaRouteLayout });
  const index = createRoute({ path: "/", getParentRoute: () => root });
  const usage = UsageRoute.update({ path: "/usage", getParentRoute: () => root } as never);
  return createRouter({
    routeTree: root.addChildren([index, usage]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    disableGlobalCatchBoundary: true,
  });
}

it("shows balance details on hover and focus and navigates to filtered DeepSeek usage", async () => {
  using s = stage();
  saveUsagePagePreferences({ metric: "cost", windowDays: 30 });
  using _preferences = {
    [Symbol.dispose]: () => localStorage.removeItem("t3code:usage-page-preferences:v1"),
  };
  const router = quotaRouter();
  await using screen = await render(<RouterProvider router={router} />, {
    container: s.host,
    router: false,
  });
  const whaleLink = screen.getByRole("link", { name: "查看 DeepSeek 使用情况" });
  const tooltip = page.getByText(/查询超时，请刷新余额。/);
  await commands.resetPointer();
  await userEvent.keyboard("{Tab}");
  block("deepseek").focus();
  await expect.element(whaleLink).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
  expect(tooltip.element().textContent?.split("\n")).toContain("赠送 ¥8.20");
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(whaleLink).not.toHaveAttribute("aria-describedby");
  await whaleLink.hover();
  await expect.element(tooltip).toBeVisible();
  await whaleLink.click();
  expect(router.state.location.href).toBe("/usage?provider=deepseek");
  const dialog = page.getByRole("dialog", { name: "Usage" });
  await expect.element(dialog.getByText("余额 ¥48.20")).toBeVisible();
  await expect.element(dialog.getByText("余额 $7.30")).toBeVisible();
  await expect.element(dialog.getByText("Native balance window")).not.toBeInTheDocument();
  await expect
    .element(
      dialog.getByText("No provider on the selected environments reports subscription limits."),
    )
    .not.toBeInTheDocument();
  expect(
    document.querySelectorAll('[data-agent-balance="deepseek"] [data-provider-package-icon]'),
  ).toHaveLength(2);
  await dialog.getByRole("button", { name: "All environments" }).click();
  await page.getByRole("menuitemcheckbox", { name: "工作站" }).click();
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog.getByText("余额 $7.30")).not.toBeInTheDocument();
  for (const metric of ["Cost", "Tokens"]) {
    const option = dialog.getByRole("button", { name: metric, exact: true });
    if (option.query()) await option.click();
    else {
      await dialog.getByRole("combobox", { name: "Usage metric" }).click();
      await page.getByRole("option", { name: metric, exact: true }).click();
    }
    await expect.element(dialog.getByText("所选时段内还没有 DeepSeek 的用量记录。")).toBeVisible();
  }
});

it("omits DeepSeek balance and quota rows from menu bar limits", async () => {
  await using screen = await render(<MenuBarUsagePopover />);
  await expect.element(screen.getByText("暂无订阅额度。")).toBeVisible();
  await expect.element(screen.getByText(/DeepSeek/)).not.toBeInTheDocument();
  await expect.element(screen.getByText("查询超时，请刷新余额。")).not.toBeInTheDocument();
  await expect.element(screen.getByText("Native balance window")).not.toBeInTheDocument();
});
