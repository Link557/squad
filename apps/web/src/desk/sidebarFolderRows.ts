import { threadRuntimeIsActive } from "@t3tools/client-runtime/state/models";

import { resolveSidebarFolderDot, resolveThreadLastVisitedAt } from "../components/Sidebar.logic";

/** An open folder lists this many threads before "Show more". */
export const DESK_FOLDER_PREVIEW_COUNT = 5;
const NO_HIDDEN_ROWS: readonly never[] = [];

type FolderDotInput = Parameters<typeof resolveSidebarFolderDot>[0][number];

/**
 * Whether a thread stays listed while its folder is closed: it is running, needs
 * you, or failed or finished since you last opened it.
 */
export function deskThreadStaysVisible(
  thread: FolderDotInput,
  localLastVisitedAt: string | undefined,
): boolean {
  return (
    threadRuntimeIsActive(thread.runtime) ||
    resolveSidebarFolderDot([
      {
        ...thread,
        lastVisitedAt: resolveThreadLastVisitedAt(thread.lastVisitedAt, localLastVisitedAt),
      },
    ]) !== null
  );
}

export interface DeskFolderRows<T> {
  /** Rows drawn under the folder header, in folder order. */
  readonly visible: readonly T[];
  /** Rows a closed folder hides; its header counts them and dots their state. */
  readonly hidden: readonly T[];
  /** Rows an open folder holds back behind "Show more". */
  readonly moreCount: number;
}

/**
 * Splits a folder's threads into what the sidebar draws. Threads that stay
 * visible (and the open thread) always show; a closed folder hides the rest, an
 * open one shows the first few until "Show more" lists them all.
 */
export function resolveDeskFolderRows<T>(input: {
  readonly threads: readonly T[];
  readonly collapsed: boolean;
  readonly showAll: boolean;
  readonly isPinnedVisible: (thread: T) => boolean;
}): DeskFolderRows<T> {
  const { threads, collapsed, showAll, isPinnedVisible } = input;
  if (collapsed) {
    const visible: T[] = [];
    const hidden: T[] = [];
    for (const thread of threads) (isPinnedVisible(thread) ? visible : hidden).push(thread);
    return { visible, hidden, moreCount: 0 };
  }
  if (showAll || threads.length <= DESK_FOLDER_PREVIEW_COUNT) {
    return { visible: threads, hidden: NO_HIDDEN_ROWS, moreCount: 0 };
  }
  let ordinaryCount = 0;
  const visible = threads.filter((thread) => {
    if (isPinnedVisible(thread)) return true;
    ordinaryCount += 1;
    return ordinaryCount <= DESK_FOLDER_PREVIEW_COUNT;
  });
  return { visible, hidden: NO_HIDDEN_ROWS, moreCount: threads.length - visible.length };
}
