import type { EnvironmentId, ResolvedKeybindingsConfig } from "@t3tools/contracts";

import { openCommandPalette } from "../commandPaletteBus";
import { resolveScopedNewThreadProjectRef } from "../components/Sidebar.logic";
import { useScratchProject } from "../hooks/useScratchProject";
import { shortcutLabelForCommand } from "../keybindings";
import { startNewThreadFromContext, type ChatThreadActionContext } from "../lib/chatThreadActions";
import type { SidebarProjectSnapshot } from "../sidebarProjectGrouping";

export function useDeskSidebarNewThread(input: {
  readonly context: ChatThreadActionContext;
  readonly scopedProjectGroups: readonly SidebarProjectSnapshot[];
  readonly primaryEnvironmentId: EnvironmentId | null;
  readonly hasProjects: boolean;
  readonly keybindings: ResolvedKeybindingsConfig;
  readonly onStart: () => void;
}) {
  const { scratchEnvironmentId, startScratchThread } = useScratchProject();
  const scratchTarget = scratchEnvironmentId(input.primaryEnvironmentId);
  const { context } = input;

  const startNewThread = async () => {
    input.onStart();
    const scopedProjectRef = resolveScopedNewThreadProjectRef({
      shiftKey: false,
      scopedProjectGroups: input.scopedProjectGroups,
      viewed: context.activeThread ?? context.activeDraftThread,
    });
    if (scopedProjectRef) {
      await context.handleNewThread(scopedProjectRef);
      return;
    }
    if (await startNewThreadFromContext(context)) return;
    if (scratchTarget !== null) {
      await startScratchThread(scratchTarget);
      return;
    }
    openCommandPalette({ open: "new-thread-in" });
  };

  return {
    onNewThread: () => void startNewThread(),
    newThreadDisabled: !input.hasProjects && scratchTarget === null,
    newThreadShortcutLabel:
      shortcutLabelForCommand(input.keybindings, "chat.newLocal") ??
      shortcutLabelForCommand(input.keybindings, "chat.new"),
  };
}
