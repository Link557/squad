import type {
  EnvironmentId,
  OrchestrationV2PendingBackgroundTask,
  ThreadId,
} from "@t3tools/contracts";
import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { backgroundWorkHoldsCompletion } from "@t3tools/shared/orchestrationV2PendingBackgroundWork";
import { T, useGT } from "gt-react";
import { ArrowUpRightIcon, CircleDashedIcon, TerminalIcon } from "lucide-react";
import { useState } from "react";

import { BackgroundWorkMascotStack, PixelMascotBadge, useSubagentMascot } from "../SubagentMascot";
import { cn } from "~/lib/utils";
import {
  Dialog,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog";
import {
  CommandOutputPanel,
  useCommandOutputStreaming,
} from "../../components/chat/CommandOutputPanel";
import { ShellCommandBlock } from "../../components/chat/ShellCommandBlock";

export function BackgroundWorkPillIcon(props: {
  readonly environmentId: EnvironmentId;
  readonly tasks: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
  readonly turnItems: ThreadStructure["turnItems"];
  readonly allCommands: boolean;
}) {
  if (props.tasks.some((task) => task.kind === "subagent")) {
    return (
      <BackgroundWorkMascotStack
        environmentId={props.environmentId}
        tasks={props.tasks}
        turnItems={props.turnItems}
      />
    );
  }
  return props.allCommands ? (
    <TerminalIcon className="size-3.5 text-muted-foreground" />
  ) : (
    <CircleDashedIcon className="size-3.5 text-muted-foreground" />
  );
}

export function BackgroundWorkStopButton(props: {
  readonly disabled: boolean;
  readonly stopping: boolean;
  readonly onStop: () => Promise<void>;
}) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={() => void props.onStop()}
      className="inline-flex cursor-pointer items-center rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-destructive/15 hover:text-destructive disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
    >
      {props.stopping ? <T>Stopping...</T> : <T context="verb, stops background work">Stop</T>}
    </button>
  );
}

function SubagentTaskBubble(props: {
  readonly environmentId: EnvironmentId;
  readonly task: Extract<OrchestrationV2PendingBackgroundTask, { readonly kind: "subagent" }>;
  readonly item: ThreadStructure["turnItems"][number] | undefined;
  readonly fallbackTitle: string;
  readonly statusLabel: string;
  readonly onOpen: (childThreadId: ThreadId) => void;
}) {
  const { environmentId, task, item, fallbackTitle, statusLabel, onOpen } = props;
  const { mascot, childThreadTitle } = useSubagentMascot({
    environmentId,
    childThreadId: task.childThreadId,
    providerInstanceId: task.providerInstanceId,
    fallbackDriver: item?.nativeItemRef?.driver,
  });
  const title = task.description?.trim() || childThreadTitle || fallbackTitle;
  const subagentItem = item?.type === "subagent" ? item : undefined;
  const activity = subagentItem?.progress?.replace(/\s+/gu, " ").trim() || null;
  const childThreadId = task.childThreadId;

  const content = (
    <>
      <div className="flex h-10 w-[54px] shrink-0 items-center justify-center transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-105">
        <PixelMascotBadge mascot={mascot} pose="thinking" size="md" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <span className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {title}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-warning animate-pulse" />
            <span>{statusLabel}</span>
          </span>
          {activity ? (
            <span className="min-w-0 whitespace-normal break-words text-sm text-muted-foreground/90">
              · {activity}
            </span>
          ) : null}
        </div>
      </div>

      {childThreadId ? (
        <ArrowUpRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground/50 transition-all duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
        />
      ) : null}
    </>
  );

  if (childThreadId) {
    return (
      <button
        type="button"
        data-subagent-bubble="true"
        onClick={() => onOpen(childThreadId)}
        className={cn(
          "group relative flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-muted/45 px-4 py-3 text-left",
          "transition-all duration-200 ease-out",
          "hover:-translate-y-0.5 hover:bg-muted/80 hover:shadow-lg",
          "active:translate-y-0",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70",
        )}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      data-subagent-bubble="true"
      className="flex w-full items-center gap-3.5 rounded-2xl bg-muted/40 px-4 py-3 text-left"
    >
      {content}
    </div>
  );
}

export function BackgroundWorkDetails(props: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly tasks: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
  readonly turnItems: ThreadStructure["turnItems"];
  readonly onOpenThread: (threadId: ThreadId) => void;
}) {
  const gt = useGT();
  const kindLabel = (kind: string) => {
    switch (kind) {
      case "subagent":
        return gt("subagent", { $context: "kind of background work" });
      case "command":
        return gt("command", { $context: "kind of background work" });
      case "monitor":
        return gt("monitor", { $context: "kind of background work" });
      case "background_task":
        return gt("background task", { $context: "kind of background work" });
      default:
        return kind.replaceAll("_", " ");
    }
  };
  const [open, setOpen] = useState(false);
  const streamsOutput = useCommandOutputStreaming(props.environmentId);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="inline-flex cursor-pointer items-center rounded-lg bg-background/70 px-2.5 py-1 text-xs font-medium text-foreground shadow-xs transition-all duration-150 hover:-translate-y-px hover:bg-background active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
          />
        }
      >
        <T>Details</T>
      </DialogTrigger>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <T>Background work</T>
          </DialogTitle>
        </DialogHeader>
        <DialogPanel>
          <div className="space-y-2.5">
            {props.tasks.map((task) => {
              const item = props.turnItems.findLast((candidate) =>
                task.itemId === undefined
                  ? (candidate.nativeItemRef?.nativeId || candidate.id) === task.taskId
                  : candidate.id === task.itemId,
              );
              const statusLabel = backgroundWorkHoldsCompletion([task])
                ? gt("Waiting", { $context: "status of background work" })
                : gt("Running", { $context: "status of background work" });

              if (task.kind === "subagent") {
                return (
                  <SubagentTaskBubble
                    key={task.taskId}
                    environmentId={props.environmentId}
                    task={task}
                    item={item}
                    fallbackTitle={kindLabel(task.kind)}
                    statusLabel={statusLabel}
                    onOpen={(childThreadId) => {
                      setOpen(false);
                      props.onOpenThread(childThreadId);
                    }}
                  />
                );
              }

              const command =
                task.command ?? (item?.type === "command_execution" ? item.input : undefined);
              const description = task.description?.trim();
              const title =
                description && description !== command?.trim()
                  ? description
                  : command
                    ? gt("Command", { $context: "title of a background shell command" })
                    : kindLabel(task.kind);
              const itemId =
                task.itemId ?? (item?.type === "command_execution" ? item.id : undefined);
              return (
                <section
                  key={task.taskId}
                  className="space-y-2.5 rounded-2xl bg-muted/40 p-4 text-sm"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-medium text-foreground">{title}</h3>
                    <span className="shrink-0 text-xs text-muted-foreground">{statusLabel}</span>
                  </div>
                  {command ? (
                    <div className="rounded-xl bg-background/60 p-3 font-mono text-xs whitespace-pre-wrap break-words">
                      <ShellCommandBlock command={command} />
                    </div>
                  ) : null}
                  {itemId && streamsOutput && item?.status === "running" ? (
                    <div className="font-mono text-xs whitespace-pre-wrap break-words">
                      <CommandOutputPanel
                        environmentId={props.environmentId}
                        threadId={task.sourceThreadId ?? item?.threadId ?? props.threadId}
                        itemId={itemId}
                      />
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
