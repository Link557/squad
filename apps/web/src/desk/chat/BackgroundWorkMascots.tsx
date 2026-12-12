import type {
  EnvironmentId,
  OrchestrationV2PendingBackgroundTask,
  ThreadId,
} from "@t3tools/contracts";
import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { ArrowUpRightIcon, CircleDashedIcon, TerminalIcon } from "lucide-react";
import type { SideThreadOpenIntent } from "@t3tools/client-runtime/side-thread";
import { useSideThreadTrigger } from "../../hooks/useSideThreadTrigger";

import { BackgroundWorkMascotStack, PixelMascotBadge, useSubagentMascot } from "../SubagentMascot";
import { cn } from "~/lib/utils";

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

export function SubagentTaskBubble(props: {
  readonly environmentId: EnvironmentId;
  readonly task: Extract<OrchestrationV2PendingBackgroundTask, { readonly kind: "subagent" }>;
  readonly item: ThreadStructure["turnItems"][number] | undefined;
  readonly fallbackTitle: string;
  readonly statusLabel: string;
  readonly onOpen: (childThreadId: ThreadId, intent: SideThreadOpenIntent) => void;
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
  const trigger = useSideThreadTrigger();
  const open = childThreadId ? trigger((intent) => onOpen(childThreadId, intent)) : {};

  const content = (
    <>
      <div className="flex h-10 w-14 shrink-0 items-center justify-center transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-105">
        <PixelMascotBadge mascot={mascot} pose="thinking" size="md" />
      </div>

      <div className="min-w-0 flex-1 space-y-1">
        <span className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {title}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground">
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
            <span>{statusLabel}</span>
          </span>
          {activity && activity !== title && activity !== statusLabel ? (
            <span className="min-w-0 break-words">{activity}</span>
          ) : null}
        </div>
      </div>

      {open.onClick ? (
        <ArrowUpRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground/50 transition-all duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
        />
      ) : null}
    </>
  );

  if (open.onClick) {
    return (
      <button
        type="button"
        data-subagent-bubble="true"
        {...open}
        className={cn(
          "group relative flex w-full cursor-pointer items-center gap-3.5 rounded-xl bg-muted/45 px-4 py-3 text-left",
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
      className="flex w-full items-center gap-3.5 rounded-xl bg-muted/40 px-4 py-3 text-left"
    >
      {content}
    </div>
  );
}
