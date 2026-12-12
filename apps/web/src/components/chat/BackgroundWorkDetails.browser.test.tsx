import "~/index.css";
import {
  EnvironmentId,
  NodeId,
  ProviderDriverKind,
  ProviderInstanceId,
  ThreadId,
  TurnItemId,
} from "@t3tools/contracts";
import type { CommandOutputView } from "@t3tools/client-runtime/state/command-output";
import { EMPTY_TERMINAL_OUTPUT } from "@t3tools/shared/terminalOutput";
import * as DateTime from "effect/DateTime";
import { AsyncResult, Atom } from "effect/reactivity";
import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
vi.mock(import("./CommandOutputPanel"), () => ({
  useCommandOutputStreaming: () => true,
  CommandOutputPanel: () => <div>Command output stream</div>,
}));
const commandOutput = (text: string) =>
  Atom.make(
    AsyncResult.success<CommandOutputView, never>({
      output: { ...EMPTY_TERMINAL_OUTPUT, text },
      running: true,
    }),
  );
let commandOutputAtom = commandOutput("");
vi.mock(import("../../state/orchestration"), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    orchestrationEnvironment: {
      ...actual.orchestrationEnvironment,
      v2: { ...actual.orchestrationEnvironment.v2, commandOutput: () => commandOutputAtom },
    },
  };
});

import { render } from "../../../test/render";
import { backgroundWorkNowItem } from "./ThreadActivityBanners";
import { ThreadNow } from "./ThreadNow";

it("offers to open a subagent running in a linked environment", async () => {
  const remoteItemId = TurnItemId.make("subagent-item-1");
  await using screen = await render(
    <ThreadNow
      attention={null}
      goal={null}
      work={backgroundWorkNowItem({
        environmentId: EnvironmentId.make("mac"),
        threadId: ThreadId.make("parent"),
        tasks: [
          {
            taskId: "remote-task",
            itemId: remoteItemId,
            kind: "subagent",
            description: "Implement Anzen",
          },
        ],
        turnItems: [
          {
            id: remoteItemId,
            threadId: ThreadId.make("parent"),
            runId: null,
            nodeId: null,
            providerThreadId: null,
            providerTurnId: null,
            nativeItemRef: null,
            parentItemId: null,
            ordinal: 1,
            status: "running",
            title: "Implement Anzen",
            startedAt: null,
            completedAt: null,
            updatedAt: DateTime.makeUnsafe("2026-11-09T00:00:00Z"),
            type: "subagent",
            subagentId: NodeId.make("subagent-1"),
            origin: "app_owned",
            driver: ProviderDriverKind.make("remote"),
            providerInstanceId: ProviderInstanceId.make("remote"),
            childThreadId: null,
            remoteChild: {
              environmentId: EnvironmentId.make("boat"),
              threadId: ThreadId.make("remote-child"),
              label: "Boat",
            },
            prompt: "",
            result: null,
          },
        ],
        stopDisabled: false,
        stopping: false,
        onStop: async () => undefined,
        onOpenThread: () => undefined,
      })}
    />,
  );
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  await expect
    .element(page.getByRole("dialog").getByRole("button", { name: "Open subagent" }))
    .toBeVisible();
});

it("offers Details for a task the line already shows only when the line is cut off", async () => {
  const view = (width: number) => (
    <div style={{ width }}>
      <ThreadNow
        attention={null}
        goal={null}
        work={backgroundWorkNowItem({
          environmentId: EnvironmentId.make("test"),
          threadId: ThreadId.make("thread"),
          tasks: [
            {
              taskId: "shell-task",
              itemId: TurnItemId.make("shell-item"),
              kind: "command",
              description: "sleep 600 && echo done",
              command: "sleep 600 && echo done",
              awaited: true,
            },
          ],
          // A running command whose output can stream, as OpenCode reports a background shell.
          turnItems: [
            {
              id: TurnItemId.make("shell-item"),
              threadId: ThreadId.make("thread"),
              runId: null,
              nodeId: null,
              providerThreadId: null,
              providerTurnId: null,
              nativeItemRef: null,
              parentItemId: null,
              ordinal: 1,
              status: "running",
              title: null,
              startedAt: null,
              completedAt: null,
              updatedAt: DateTime.makeUnsafe("2026-11-09T00:00:00Z"),
              type: "command_execution",
              input: "sleep 600 && echo done",
            },
          ],
          stopDisabled: false,
          stopping: false,
          onStop: async () => undefined,
          onOpenThread: () => undefined,
        })}
      />
    </div>
  );
  await using screen = await render(view(600));
  await expect.element(page.getByText("Waiting · sleep 600 && echo done")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Details", exact: true }))
    .not.toBeInTheDocument();

  await screen.rerender(view(160));
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  await expect.element(page.getByRole("dialog").getByText("sleep 600 && echo done")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();

  // Once the command prints, Details shows its output even when the line fits.
  commandOutputAtom = commandOutput("ready\n");
  await screen.rerender(view(600));
  commandOutputAtom = commandOutput("");
  await screen.rerender(view(601));
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  await expect.element(page.getByText("Command output stream")).toBeVisible();
});

it("gives a subagent the same status as the background work line and jumps on bubble click", async () => {
  const onOpenThread = vi.fn();
  await using screen = await render(
    <ThreadNow
      attention={null}
      goal={null}
      work={backgroundWorkNowItem({
        environmentId: EnvironmentId.make("test"),
        threadId: ThreadId.make("thread"),
        tasks: [
          {
            taskId: "subagent-task-1",
            kind: "subagent",
            description: "Review refactor diffs",
            providerInstanceId: ProviderInstanceId.make("codex"),
            childThreadId: ThreadId.make("child-codex"),
          },
          {
            taskId: "subagent-task-2",
            kind: "subagent",
            description: "Polish star animation",
            providerInstanceId: ProviderInstanceId.make("antigravity"),
            childThreadId: ThreadId.make("child-antigravity"),
          },
        ],
        turnItems: [],
        stopDisabled: false,
        stopping: false,
        onStop: async () => undefined,
        onOpenThread,
      })}
    />,
  );
  await expect.element(page.getByText("Waiting on 2 subagents")).toBeVisible();
  await screen.getByRole("button", { name: "Details", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByText("Waiting", { exact: true }).first()).toBeVisible();
  const codexBubble = dialog.getByRole("button", { name: /Review refactor diffs/ });
  const antigravityBubble = dialog.getByRole("button", { name: /Polish star animation/ });
  await expect.element(codexBubble).toBeVisible();
  await expect.element(antigravityBubble).toBeVisible();
  expect(codexBubble.element().querySelector("[data-subagent-mascot='codex']")).not.toBeNull();
  expect(
    antigravityBubble.element().querySelector("[data-subagent-mascot='antigravity']"),
  ).not.toBeNull();

  await codexBubble.click();
  expect(onOpenThread.mock.calls[0]?.[0]).toBe(ThreadId.make("child-codex"));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
});
