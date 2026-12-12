import { RegistryContext } from "@effect/atom-react";
import { Atom, AtomRegistry } from "effect/reactivity";
import {
  DEFAULT_UNIFIED_SETTINGS,
  EnvironmentId,
  ProjectId,
  ProviderInstanceId,
  type ServerProvider,
  ScheduledTaskId,
  ThreadId,
  type ScheduledTask,
} from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "~/index.css";
import { render } from "../../../test/render";
import { SidebarProvider } from "../../components/ui/sidebar";
import { ScheduledTasksPage } from "./ScheduledTasksPage";

const environmentId = EnvironmentId.make("laptop");
const projectId = ProjectId.make("project");
const linkedTask: ScheduledTask = {
  id: ScheduledTaskId.make("nightly"),
  title: "Review issues",
  prompt: "Review open issues",
  enabled: true,
  schedule: { type: "interval", everyMs: 60_000 },
  projectId,
  threadId: ThreadId.make("older-thread"),
  workspaceStrategy: { type: "root" },
  modelSelection: { instanceId: ProviderInstanceId.make("codex"), model: "gpt-5.4" },
  runtimeMode: "full-access",
  interactionMode: "default",
  createdBy: "user",
  creationSource: "web",
  createdAt: "2026-09-17T00:00:00.000Z",
  updatedAt: "2026-09-17T00:00:00.000Z",
  nextRunAt: null,
  lastRunAt: null,
  lastRunStatus: "never",
  lastRunError: null,
  runCount: 0,
};

const navigateMock = vi.hoisted(() => vi.fn());
const permissionAtom = Atom.make(true);
const providersAtom = Atom.make<ReadonlyArray<ServerProvider>>([]);

vi.mock(import("@tanstack/react-router"), async (original) => ({
  ...(await original()),
  useNavigate: () => navigateMock as never,
}));

vi.mock(import("../../state/session"), async (original) => ({
  ...(await original()),
  readEnvironmentScope: () => true,
}));

vi.mock(import("../../components/settings/SettingsScopeContext"), async (original) => ({
  ...(await original()),
  SettingsScopeProvider: ({ children }: { readonly children: React.ReactNode }) => children,
  useSettingsScope: () => {
    const entry = {
      environmentId,
      label: "Laptop",
      entry: { target: { _tag: "PrimaryConnectionTarget" } },
      connection: { phase: "connected" },
      serverConfig: {
        environment: { platform: "linux", capabilities: { oneTimeSchedules: true } },
      },
    };
    return {
      scope: { kind: "all", label: "All", members: [], environmentIds: [environmentId] },
      environments: [entry],
      connectedEnvironments: [entry],
      environment: entry,
      target: null,
      targets: [],
    } as never;
  },
}));

vi.mock(import("../../state/server"), async (original) => {
  const actual = await original();
  return {
    ...actual,
    serverEnvironment: {
      ...actual.serverEnvironment,
      providersValueAtom: () => providersAtom,
      scheduledTasksLive: () => ({ id: "scheduled-tasks-live" }),
      upsertScheduledTask: {
        ...actual.serverEnvironment.upsertScheduledTask,
        permissionAtom: () => permissionAtom,
      },
      deleteScheduledTask: {
        ...actual.serverEnvironment.deleteScheduledTask,
        permissionAtom: () => permissionAtom,
      },
      runScheduledTaskNow: {
        ...actual.serverEnvironment.runScheduledTaskNow,
        permissionAtom: () => permissionAtom,
      },
    } as never,
  };
});

vi.mock(import("../../state/query"), async (original) => ({
  ...(await original()),
  useEnvironmentQuery: (query: unknown) =>
    query === null
      ? { data: null, error: null, isLoading: false }
      : { data: { tasks: [linkedTask], timeZone: "UTC" }, error: null, isLoading: false },
}));

vi.mock(import("../../state/entities"), async (original) => ({
  ...(await original()),
  useProjects: () => [{ id: projectId, environmentId, name: "Squad", workspaceRoot: "/tmp/squad" }],
  useVisibleThreadShells: () => [],
  useThreadShell: () => undefined,
  useQuietThreadShell: () => undefined,
}));

vi.mock(import("../../hooks/useSettings"), async (original) => ({
  ...(await original()),
  useClientSettings: () => ({ settings: DEFAULT_UNIFIED_SETTINGS }),
  useEnvironmentSettings: () => DEFAULT_UNIFIED_SETTINGS,
}));

describe("ScheduledTasksPage", () => {
  it("creates from the desk header and clears only taskId when closing a deep-linked task", async () => {
    navigateMock.mockReset();
    const registry = AtomRegistry.make();

    await using screen = await render(
      <RegistryContext.Provider value={registry}>
        <SidebarProvider>
          <ScheduledTasksPage
            search={{
              environmentId,
              taskId: linkedTask.id,
              project: "project-filter",
              machine: "laptop",
              checkout: "main",
            }}
          />
        </SidebarProvider>
      </RegistryContext.Provider>,
    );

    const dialog = page.getByRole("dialog");
    await expect.element(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    expect(navigateMock).toHaveBeenCalledTimes(1);
    const navCall = navigateMock.mock.calls[0]?.[0] as {
      readonly to: string;
      readonly replace: boolean;
      readonly search: () => Record<string, unknown>;
    };
    expect(navCall.to).toBe("/scheduled-tasks");
    expect(navCall.replace).toBe(true);
    expect(navCall.search()).toEqual({
      environmentId,
      project: "project-filter",
      machine: "laptop",
      checkout: "main",
    });

    await screen.getByRole("button", { name: "New task" }).click();
    await expect.element(page.getByRole("dialog")).toBeVisible();
  });
});
