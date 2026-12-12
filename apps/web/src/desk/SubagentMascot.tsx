import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type {
  EnvironmentId,
  OrchestrationV2PendingBackgroundTask,
  ProviderInstanceId,
  ThreadId,
} from "@t3tools/contracts";
import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";

import { cn } from "../lib/utils";
import { useQuietThreadShell } from "../state/entities";
import { providersIgnoringCheckedAtAtom } from "../state/server";
import type { CrabPose } from "./crabActivity";
import { mascotDefinition } from "./agents/registry";
import { resolveSubagentMascot, type ComposerMascot } from "./mascotSelection";

export function useSubagentMascot(input: {
  readonly environmentId: EnvironmentId;
  readonly childThreadId?: ThreadId | undefined;
  readonly providerInstanceId?: ProviderInstanceId | undefined;
  readonly fallbackDriver?: string | undefined;
}): {
  readonly mascot: ComposerMascot;
  readonly childThreadTitle: string | null;
} {
  const childThread = useQuietThreadShell(
    input.childThreadId ? scopeThreadRef(input.environmentId, input.childThreadId) : null,
  );
  const providers = useAtomValue(providersIgnoringCheckedAtAtom(input.environmentId));
  return {
    mascot: resolveSubagentMascot({
      providers,
      childThread,
      providerInstanceId: input.providerInstanceId,
      fallbackDriver: input.fallbackDriver,
    }),
    childThreadTitle: childThread?.title?.trim() || null,
  };
}

export function PixelMascotBadge(props: {
  readonly mascot: ComposerMascot;
  readonly pose?: CrabPose;
  readonly size?: "sm" | "md";
  readonly className?: string;
}) {
  const { mascot, pose = "thinking", size = "md", className } = props;
  const { Sprite } = mascotDefinition(mascot);
  const sizeClass = size === "sm" ? "h-5 w-[31px]" : "h-[34px] w-[52px]";
  return (
    <span
      aria-hidden="true"
      data-subagent-mascot={mascot}
      className={cn(
        "inline-flex shrink-0 items-center justify-center [&_svg]:h-full [&_svg]:w-full [&_svg]:flex-none [&_svg]:pointer-events-none",
        sizeClass,
        className,
      )}
    >
      <Sprite pose={pose} />
    </span>
  );
}

function SubagentStackMascotItem(props: {
  readonly environmentId: EnvironmentId;
  readonly task: Extract<OrchestrationV2PendingBackgroundTask, { readonly kind: "subagent" }>;
  readonly fallbackDriver?: string | undefined;
}) {
  const { mascot } = useSubagentMascot({
    environmentId: props.environmentId,
    childThreadId: props.task.childThreadId,
    providerInstanceId: props.task.providerInstanceId,
    fallbackDriver: props.fallbackDriver,
  });
  return <PixelMascotBadge mascot={mascot} pose="thinking" size="sm" />;
}

export function BackgroundWorkMascotStack(props: {
  readonly environmentId: EnvironmentId;
  readonly tasks: ReadonlyArray<OrchestrationV2PendingBackgroundTask>;
  readonly turnItems: ThreadStructure["turnItems"];
}) {
  const subagentTasks = props.tasks
    .filter(
      (
        task,
      ): task is Extract<OrchestrationV2PendingBackgroundTask, { readonly kind: "subagent" }> =>
        task.kind === "subagent",
    )
    .slice(0, 3);
  return (
    <span className="inline-flex shrink-0 items-center -space-x-2" aria-hidden="true">
      {subagentTasks.map((task) => {
        const item = props.turnItems.findLast((candidate) =>
          task.itemId === undefined
            ? (candidate.nativeItemRef?.nativeId || candidate.id) ===
              (task.nativeItemId ?? task.taskId)
            : candidate.id === task.itemId,
        );
        return (
          <SubagentStackMascotItem
            key={task.taskId}
            environmentId={props.environmentId}
            task={task}
            fallbackDriver={item?.nativeItemRef?.driver}
          />
        );
      })}
    </span>
  );
}
