import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { sortThreads } from "@t3tools/client-runtime/state/thread-sort";
import { useState } from "react";

import {
  groupSidebarThreadsByProject,
  sidebarFolderExpansionKeys,
} from "../components/Sidebar.logic";
import { useClientSettings } from "../hooks/useSettings";
import type { SidebarProjectSnapshot } from "../sidebarProjectGrouping";
import { resolveProjectExpanded, useUiStateStore } from "../uiStateStore";
import { deskThreadStaysVisible, resolveDeskFolderRows } from "./sidebarFolderRows";

export function useDeskActiveThreadOrder() {
  const order = useClientSettings((settings) => settings.sidebarThreadSortOrder);
  return order === "created_at"
    ? (threads: readonly EnvironmentThreadShell[]) => sortThreads(threads, order)
    : undefined;
}

export function useDeskFolderRows(input: {
  readonly groups: readonly SidebarProjectSnapshot[] | null;
  readonly activeThreads: readonly EnvironmentThreadShell[];
  readonly keepEmpty: (group: SidebarProjectSnapshot) => boolean;
  readonly routeRowThreadKey: string | null;
  readonly workingThreads: readonly EnvironmentThreadShell[];
  readonly workingShelfExpanded: boolean;
}) {
  // Shared with the old per-project sidebar, so folders keep their open state.
  const projectExpandedById = useUiStateStore((store) => store.projectExpandedById);
  const setProjectExpanded = useUiStateStore((store) => store.setProjectExpanded);
  const localLastVisitedAtById = useUiStateStore((store) => store.threadLastVisitedAtById);
  const [showAllFolderKeys, setShowAllFolderKeys] = useState<ReadonlySet<string>>(() => new Set());

  const staysVisible = (thread: EnvironmentThreadShell) => {
    const key = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    return (
      key === input.routeRowThreadKey || deskThreadStaysVisible(thread, localLastVisitedAtById[key])
    );
  };

  const projectFolders =
    input.groups === null
      ? null
      : groupSidebarThreadsByProject(input.groups, input.activeThreads, input.keepEmpty).map(
          ({ group, threads }) => {
            const collapsed = !resolveProjectExpanded(
              projectExpandedById,
              sidebarFolderExpansionKeys(group),
            );
            const rows = resolveDeskFolderRows({
              threads,
              collapsed,
              showAll: showAllFolderKeys.has(group.projectKey),
              isPinnedVisible: staysVisible,
            });
            return {
              group,
              collapsed,
              threads: rows.visible,
              hiddenThreads: rows.hidden,
              moreCount: rows.moreCount,
            };
          },
        );

  return {
    projectFolders,
    visibleWorkingThreads: input.workingShelfExpanded
      ? input.workingThreads
      : input.workingThreads.filter(staysVisible),
    toggleProjectFolder: (group: SidebarProjectSnapshot) => {
      const keys = sidebarFolderExpansionKeys(group);
      const expanding = !resolveProjectExpanded(projectExpandedById, keys);
      setProjectExpanded(keys, expanding);
      if (!expanding) {
        setShowAllFolderKeys((current) => {
          if (!current.has(group.projectKey)) return current;
          const next = new Set(current);
          next.delete(group.projectKey);
          return next;
        });
      }
    },
    showAllInProjectFolder: (projectKey: string) =>
      setShowAllFolderKeys((current) => new Set(current).add(projectKey)),
  };
}
