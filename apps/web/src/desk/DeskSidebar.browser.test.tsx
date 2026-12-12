import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import {
  DEFAULT_CLIENT_SETTINGS,
  EnvironmentId,
  ProjectId,
  RunId,
  ThreadId,
} from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { act, render } from "../../test/render";
import { openCommandPalette } from "../commandPaletteBus";
import Sidebar from "../components/Sidebar";
import type { SidebarRouteReveal } from "../components/sidebar/routeReveal";
import { SidebarProvider } from "../components/ui/sidebar";
import { useHandleNewThread } from "../hooks/useHandleNewThread";
import { useScratchProject } from "../hooks/useScratchProject";
import { __setClientSettingsForTests, getClientSettings } from "../hooks/useSettings";
import { useThreadRouteTarget } from "../hooks/useThreadRouteTarget";
import appCss from "../index.css?inline";
import { useProjects, useQuietThreadShells } from "../state/entities";
import { usePrimaryEnvironmentId } from "../state/environments";
import { makeThreadFixture, type ThreadFixtureOverrides } from "../test-fixtures";
import type { Project } from "../types";
import { useUiStateStore } from "../uiStateStore";

vi.mock("../state/entities", { spy: true });
vi.mock("../state/environments", { spy: true });
vi.mock("../hooks/useHandleNewThread", { spy: true });
vi.mock("../hooks/useThreadRouteTarget", { spy: true });
vi.mock("../hooks/useScratchProject", { spy: true });
vi.mock("../commandPaletteBus", () => ({
  openCommandPalette: vi.fn(),
  isCommandPaletteOpen: () => false,
}));
vi.mock("../components/sidebar/SidebarChrome", () => ({
  SidebarChromeHeader: () => null,
  SidebarChromeFooter: () => null,
}));

const environmentId = EnvironmentId.make("local");
const createdAt = "2026-01-01T00:00:00.000Z";
const completedAt = "2026-01-02T00:00:00.000Z";
const workingExpandedKey = "t3code:sidebar:working-expanded";
const startScratchThread = vi.fn<ReturnType<typeof useScratchProject>["startScratchThread"]>();

function project(title: string): Project {
  return {
    id: ProjectId.make(title),
    environmentId,
    title,
    workspaceRoot: `/projects/${title}`,
    repositoryIdentity: null,
    defaultModelSelection: null,
    createdAt,
    updatedAt: createdAt,
    scripts: [],
  };
}

function thread(project: Project, title: string, overrides?: ThreadFixtureOverrides) {
  return makeThreadFixture({
    ...overrides,
    environmentId: project.environmentId,
    projectId: project.id,
    id: ThreadId.make(title),
    title,
  });
}

function runningThread(
  project: Project,
  title: string,
  status: "running" | "idle" | "failed" = "running",
) {
  const shell = thread(project, title);
  return {
    ...shell,
    runtime: {
      status,
      activeRunId: null,
      providerInstanceId: shell.providerInstanceId,
      providerName: null,
      lastError: status === "failed" ? "Run failed" : null,
      updatedAt: createdAt,
    },
  };
}

function sidebar(reveal: SidebarRouteReveal) {
  return (
    <SidebarProvider defaultOpen>
      <style>{appCss}</style>
      <Sidebar routeReveal={reveal} />
    </SidebarProvider>
  );
}

function newReveal(): SidebarRouteReveal {
  return { observedKey: null, pendingKey: null };
}

async function setupSidebar(): Promise<Disposable> {
  await page.viewport(1200, 900);
  const settings = getClientSettings();
  const { projectExpandedById, sidebarProjectScopeKeys, threadLastVisitedAtById } =
    useUiStateStore.getState();
  const workingExpanded = localStorage.getItem(workingExpandedKey);
  __setClientSettingsForTests({ ...DEFAULT_CLIENT_SETTINGS, boringSidebarEnabled: true });
  useUiStateStore.setState({
    projectExpandedById: {},
    sidebarProjectScopeKeys: [],
    threadLastVisitedAtById: {},
  });
  vi.mocked(useProjects).mockReturnValue([]);
  vi.mocked(useQuietThreadShells).mockReturnValue([]);
  vi.mocked(useThreadRouteTarget).mockReturnValue(null);
  vi.mocked(usePrimaryEnvironmentId).mockReturnValue(environmentId);
  vi.mocked(useHandleNewThread).mockReturnValue({
    activeDraftThread: null,
    activeThread: null,
    defaultProjectFallbackReady: true,
    defaultProjectRef: null,
    handleNewThread: vi.fn().mockResolvedValue(null),
    routeDraftId: null,
    routeThreadRef: null,
  });
  vi.mocked(useScratchProject).mockReturnValue({
    scratchWorkspaceRootFor: () => null,
    scratchEnvironmentId: () => null,
    startScratchThread: startScratchThread.mockReset().mockResolvedValue(undefined),
    openScratchProject: vi.fn().mockResolvedValue(null),
  });
  vi.mocked(openCommandPalette).mockClear();
  return {
    [Symbol.dispose]: () => {
      __setClientSettingsForTests(settings);
      useUiStateStore.setState({
        projectExpandedById,
        sidebarProjectScopeKeys,
        threadLastVisitedAtById,
      });
      if (workingExpanded === null) localStorage.removeItem(workingExpandedKey);
      else localStorage.setItem(workingExpandedKey, workingExpanded);
    },
  };
}

describe("Squad sidebar", () => {
  it("keeps the device icon on a remote project when its folder is closed", async () => {
    using _setup = await setupSidebar();
    const local = project("Local workspace");
    const remote = { ...project("Remote workspace"), environmentId: EnvironmentId.make("peer") };
    vi.mocked(useProjects).mockReturnValue([local, remote]);
    vi.mocked(useQuietThreadShells).mockReturnValue([
      thread(local, "Local conversation"),
      thread(remote, "Remote conversation"),
    ]);
    await using screen = await render(sidebar(newReveal()));

    const localFolder = screen.getByRole("button", { name: /^Local workspace/ });
    const remoteFolder = screen.getByRole("button", { name: /^Remote workspace/ });
    const deviceIcon = remoteFolder.getByRole("img", { name: "Remote" });
    await expect.element(localFolder.getByRole("img", { name: "Remote" })).not.toBeInTheDocument();
    await expect.element(deviceIcon).toBeVisible();

    await userEvent.click(remoteFolder);
    await expect.element(remoteFolder).toHaveAttribute("aria-expanded", "false");
    await expect.element(deviceIcon).toBeVisible();
  });

  it("keeps live and unseen rows in a closed folder and resets the ordinary preview after Show more", async () => {
    using _setup = await setupSidebar();
    const alpha = project("Alpha");
    const working = runningThread(alpha, "A running");
    const needsInput = thread(alpha, "B needs input", { hasPendingUserInput: true });
    const failed = runningThread(alpha, "C failed", "failed");
    const done = thread(alpha, "D finished", {
      runtime: null,
      latestRun: {
        runId: RunId.make("completed-run"),
        status: "completed",
        requestedAt: createdAt,
        startedAt: createdAt,
        completedAt,
        assistantMessageId: null,
      },
    });
    const doneRef = scopeThreadRef(environmentId, done.id);
    useUiStateStore.getState().markThreadVisited(scopedThreadKey(doneRef), createdAt);
    const ordinary = Array.from({ length: 8 }, (_, index) =>
      thread(alpha, `Ordinary ${index + 1}`),
    );
    const routeRef = scopeThreadRef(environmentId, ordinary[7]!.id);
    vi.mocked(useProjects).mockReturnValue([alpha]);
    vi.mocked(useQuietThreadShells).mockReturnValue([
      working,
      needsInput,
      failed,
      done,
      ...ordinary,
    ]);
    vi.mocked(useThreadRouteTarget).mockReturnValue({ kind: "server", threadRef: routeRef });
    const reveal = newReveal();
    await using screen = await render(sidebar(reveal));

    const folder = screen
      .getByTestId("sidebar-project-folder")
      .getByRole("button", { name: /^Alpha/ });
    const row = (title: string) =>
      screen.getByTestId("sidebar-row-folder").filter({ hasText: title });
    folder.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(folder).toHaveAttribute("aria-expanded", "false");
    for (const title of [
      working.title,
      needsInput.title,
      failed.title,
      done.title,
      ordinary[7]!.title,
    ]) {
      await expect.element(row(title)).toBeVisible();
    }
    await expect.element(row(ordinary[0]!.title)).not.toBeInTheDocument();

    vi.mocked(useThreadRouteTarget).mockReturnValue({ kind: "server", threadRef: doneRef });
    await screen.rerender(sidebar(reveal));
    await act(() =>
      useUiStateStore.getState().markThreadVisited(scopedThreadKey(doneRef), completedAt),
    );
    await expect.element(row(done.title)).toBeVisible();
    vi.mocked(useThreadRouteTarget).mockReturnValue({ kind: "server", threadRef: routeRef });
    await screen.rerender(sidebar(reveal));
    await expect.element(row(done.title)).not.toBeInTheDocument();

    folder.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(folder).toHaveAttribute("aria-expanded", "true");
    for (const title of [
      done.title,
      ...ordinary.slice(0, 4).map((item) => item.title),
      ordinary[7]!.title,
    ]) {
      await expect.element(row(title)).toBeVisible();
    }
    await expect.element(row(ordinary[4]!.title)).not.toBeInTheDocument();
    const showAll = screen.getByRole("button", { name: "Show 3 more", exact: true });
    showAll.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(showAll).not.toBeInTheDocument();
    for (const item of ordinary) await expect.element(row(item.title)).toBeVisible();
    await expect.element(folder).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    await expect.element(folder).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("{Enter}");
    await expect.element(showAll).toBeVisible();
    await expect.element(row(ordinary[4]!.title)).not.toBeInTheDocument();
  });

  it("keeps running and current rows in the collapsed Working shelf", async () => {
    using _setup = await setupSidebar();
    __setClientSettingsForTests({
      ...DEFAULT_CLIENT_SETTINGS,
      boringSidebarEnabled: false,
      sidebarWorkingShelfEnabled: true,
    });
    localStorage.setItem(workingExpandedKey, "true");
    const alpha = project("Alpha");
    const working = runningThread(alpha, "Running");
    const idleRoute = runningThread(alpha, "Current idle", "idle");
    const idle = runningThread(alpha, "Other idle", "idle");
    vi.mocked(useProjects).mockReturnValue([alpha]);
    vi.mocked(useQuietThreadShells).mockReturnValue([working, idleRoute, idle]);
    vi.mocked(useThreadRouteTarget).mockReturnValue({
      kind: "server",
      threadRef: scopeThreadRef(environmentId, idleRoute.id),
    });
    await using screen = await render(sidebar(newReveal()));

    const shelf = screen.getByRole("button", { name: /^Working/ });
    const row = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}`) });
    await expect.element(row(idle.title)).toBeVisible();
    await userEvent.click(shelf);
    await expect.element(shelf).toHaveAttribute("aria-expanded", "false");
    await expect.element(row(working.title)).toBeVisible();
    await expect.element(row(idleRoute.title)).toBeVisible();
    await expect.element(row(idle.title)).not.toBeInTheDocument();
  });

  it("multi-selects projects, keeps the selected filter during an outside route, and clears it", async () => {
    using _setup = await setupSidebar();
    const alpha = project("Alpha");
    const beta = project("Beta");
    const gamma = project("Gamma");
    const [first, second, third] = [
      thread(alpha, "Thread A"),
      thread(beta, "Thread B"),
      thread(gamma, "Thread C"),
    ];
    vi.mocked(useProjects).mockReturnValue([alpha, beta, gamma]);
    vi.mocked(useQuietThreadShells).mockReturnValue([first, second, third]);
    const reveal = newReveal();
    await using screen = await render(sidebar(reveal));

    const row = (title: string) =>
      screen.getByTestId("sidebar-row-folder").filter({ hasText: title });
    const option = (name: string) => page.getByRole("option", { name, exact: true });
    await userEvent.click(screen.getByRole("combobox", { name: "Filter projects" }));
    await userEvent.click(option("Alpha"));
    await expect.element(option("Alpha")).toHaveAttribute("aria-selected", "true");
    await userEvent.click(option("Beta"));
    await expect.element(option("Beta")).toHaveAttribute("aria-selected", "true");
    const chosenScope = useUiStateStore.getState().sidebarProjectScopeKeys;
    expect(chosenScope).toHaveLength(2);
    await userEvent.keyboard("{Escape}");
    await expect.element(row(first.title)).toBeVisible();
    await expect.element(row(second.title)).toBeVisible();
    await expect.element(row(third.title)).not.toBeInTheDocument();

    vi.mocked(useThreadRouteTarget).mockReturnValue({
      kind: "server",
      threadRef: scopeThreadRef(environmentId, third.id),
    });
    await screen.rerender(sidebar(reveal));
    await expect.element(row(third.title)).toBeVisible();
    await vi.waitFor(() => expect(reveal.pendingKey).toBeNull());
    await screen.rerender(sidebar(reveal));
    const notice = screen.getByText("Current thread is outside the active filter");
    await expect.element(notice).toBeVisible();
    await expect.element(row(third.title)).toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Projects: Alpha, Beta" }))
      .toBeVisible();
    expect(useUiStateStore.getState().sidebarProjectScopeKeys).toEqual(chosenScope);

    vi.mocked(useThreadRouteTarget).mockReturnValue({
      kind: "server",
      threadRef: scopeThreadRef(environmentId, first.id),
    });
    await screen.rerender(sidebar(reveal));
    await expect.element(notice).not.toBeInTheDocument();
    await expect.element(row(third.title)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear", exact: true }));
    expect(useUiStateStore.getState().sidebarProjectScopeKeys).toEqual([]);
    await expect.element(row(third.title)).toBeVisible();
  });

  it("starts directly in the single filtered project ahead of the default project", async () => {
    using _setup = await setupSidebar();
    const [alpha, beta] = [project("Alpha"), project("Beta")];
    vi.mocked(useProjects).mockReturnValue([alpha, beta]);
    const context = vi.mocked(useHandleNewThread)();
    vi.mocked(useHandleNewThread).mockReturnValue({
      ...context,
      defaultProjectRef: { environmentId, projectId: alpha.id },
    });
    await using screen = await render(sidebar(newReveal()));

    await userEvent.click(screen.getByRole("combobox", { name: "Filter projects" }));
    await userEvent.click(page.getByRole("option", { name: "Beta", exact: true }));
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: /^New thread(?:$| \()/ }));
    expect(context.handleNewThread).toHaveBeenCalledExactlyOnceWith({
      environmentId,
      projectId: beta.id,
    });
    expect(startScratchThread).not.toHaveBeenCalled();
    expect(openCommandPalette).not.toHaveBeenCalled();
  });

  it("uses Scratch when starting a thread without a project", async () => {
    using _setup = await setupSidebar();
    vi.mocked(useScratchProject).mockReturnValue({
      ...vi.mocked(useScratchProject)(),
      scratchEnvironmentId: () => environmentId,
    });
    await using screen = await render(sidebar(newReveal()));

    const newThread = screen.getByRole("button", { name: /^New thread(?:$| \()/ });
    await expect.element(newThread).toBeEnabled();
    await userEvent.click(newThread);
    expect(startScratchThread).toHaveBeenCalledExactlyOnceWith(environmentId);
    expect(openCommandPalette).not.toHaveBeenCalled();
  });
});
