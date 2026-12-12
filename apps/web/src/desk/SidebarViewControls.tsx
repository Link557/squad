import {
  pickableProjectGroups,
  type ProjectGroupingSettings,
} from "@t3tools/client-runtime/state/project-grouping";
import { useGT, useLocale } from "gt-react";
import { CheckIcon, ListFilterIcon } from "lucide-react";
import { useState } from "react";

import { SidebarHeaderIconButton } from "../components/sidebar/SidebarThreadHeader";
import { resolveSidebarRouteReveal } from "../components/sidebar/routeReveal";
import { ComboboxTrigger } from "../components/ui/combobox";
import { cn } from "../lib/utils";
import {
  resolveSidebarProjectScopeKeys,
  type SidebarProjectSnapshot,
} from "../sidebarProjectGrouping";

export function useDeskProjectScope<T extends { readonly value: string }>(input: {
  readonly groups: readonly SidebarProjectSnapshot[];
  readonly persistedKeys: readonly string[];
  readonly groupingSettings: ProjectGroupingSettings;
  readonly canClearMissingScope: boolean;
  readonly route: Omit<Parameters<typeof resolveSidebarRouteReveal>[0], "scopedProjectKeys">;
  readonly items: readonly T[];
  readonly onChange: (keys: readonly string[]) => void;
}) {
  const scopeGroups = pickableProjectGroups(input.groups);
  const archivedKeys = new Set(
    input.groups.filter((group) => group.archived).map((group) => group.projectKey),
  );
  // Missing or archived projects read as All, while their saved scope can return with the project.
  const projectScopeKeys = resolveSidebarProjectScopeKeys({
    groups: input.groups,
    keys: input.persistedKeys,
    settings: input.groupingSettings,
    canClearMissingScope: input.canClearMissingScope,
  }).filter((key) => !archivedKeys.has(key));
  const projectScopeKey = projectScopeKeys.length > 0 ? projectScopeKeys.join("\n") : null;
  const selectedGroups = scopeGroups.filter((group) => projectScopeKeys.includes(group.projectKey));
  const selectedNames = selectedGroups.map((group) => group.displayName);
  const projectRefs = selectedGroups.flatMap((group) => group.memberProjectRefs);
  const chosenScopeProjectKeys =
    selectedGroups.length === 0
      ? null
      : new Set(projectRefs.map((ref) => `${ref.environmentId}:${ref.projectId}`));

  const { widensScope } = resolveSidebarRouteReveal({
    ...input.route,
    scopedProjectKeys: chosenScopeProjectKeys,
  });
  const routeKey = input.route.routeKey;
  const [revealedOutsideScope, setRevealedOutsideScope] = useState<{
    readonly routeKey: string | null;
    readonly projectScopeKey: string | null;
  } | null>(null);
  const sameReveal =
    revealedOutsideScope !== null &&
    revealedOutsideScope.routeKey === routeKey &&
    revealedOutsideScope.projectScopeKey === projectScopeKey;

  // Scrolling to the row consumes the pending reveal. Keep the temporary scope until
  // the user leaves the thread or changes the filter.
  if (widensScope && !sameReveal) {
    setRevealedOutsideScope({ routeKey, projectScopeKey });
  } else if (revealedOutsideScope !== null && !sameReveal) {
    setRevealedOutsideScope(null);
  }
  const outOfScopeActiveThread = widensScope || sameReveal;
  const changeScope = (keys: readonly string[]) => {
    setRevealedOutsideScope(null);
    input.onChange(keys);
  };
  return {
    scopeGroups,
    projectScopeKeys,
    projectScopeKey,
    selectedGroups,
    selectedNames,
    outOfScopeActiveThread,
    scopedProjectGroups: outOfScopeActiveThread ? [] : selectedGroups,
    scopedProjectKeys: outOfScopeActiveThread ? null : chosenScopeProjectKeys,
    scopedProjectRefs: outOfScopeActiveThread ? [] : projectRefs,
    selectedProjectScopeItem:
      projectScopeKeys.length > 1
        ? null
        : (input.items.find((item) => item.value === (projectScopeKeys[0] ?? "all")) ??
          input.items.find((item) => item.value === "all") ??
          null),
    isSelected: (key: string) =>
      key === "all" ? projectScopeKeys.length === 0 : projectScopeKeys.includes(key),
    clear: () => changeScope([]),
    toggle: (key: string) =>
      changeScope(
        projectScopeKeys.includes(key)
          ? projectScopeKeys.filter((candidate) => candidate !== key)
          : [...projectScopeKeys, key],
      ),
  };
}

type Language = "zh" | "en";

function useDeskLanguage(): Language {
  return useLocale().startsWith("zh") ? "zh" : "en";
}

function filterCopy(lang: Language) {
  if (lang === "zh") {
    return {
      filterProjectsAll: "项目 · 全部",
      filterProjectsCount: (count: number) => `项目 · 已选 ${count}`,
      restoreAll: "恢复全部",
      clearFilters: "清除筛选",
      activeSingleProject: (name: string) => `项目 · ${name}`,
      activeProjectCount: (count: number) => `项目 ${count}`,
      outOfScopeNotice: "当前会话不在筛选范围内",
    };
  }
  return {
    filterProjectsAll: "Projects · All",
    filterProjectsCount: (count: number) => `Projects · ${count} selected`,
    restoreAll: "Show all",
    clearFilters: "Clear",
    activeSingleProject: (name: string) => `Project · ${name}`,
    activeProjectCount: (count: number) => `${count} projects`,
    outOfScopeNotice: "Current thread is outside the active filter",
  };
}

export function SidebarProjectFilterTrigger(props: { readonly selectedNames: readonly string[] }) {
  const gt = useGT();
  return (
    <ComboboxTrigger
      render={
        <SidebarHeaderIconButton
          label={
            props.selectedNames.length > 0
              ? gt("Projects: {projects}", { projects: props.selectedNames.join(", ") })
              : gt("Filter projects")
          }
          data-sidebar-filter-trigger
        />
      }
    >
      <SidebarFilterTriggerContent selectedCount={props.selectedNames.length} />
    </ComboboxTrigger>
  );
}

function SidebarFilterTriggerContent(props: { readonly selectedCount: number }) {
  return (
    <span className="relative inline-flex items-center justify-center">
      <ListFilterIcon className={cn("size-4", props.selectedCount > 0 && "text-primary")} />
      {props.selectedCount > 0 ? (
        <span
          aria-hidden="true"
          data-sidebar-filter-count=""
          className="absolute -top-1.5 -right-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-2xs leading-none font-semibold tabular-nums text-primary-foreground"
        >
          {props.selectedCount}
        </span>
      ) : null}
    </span>
  );
}

export function SidebarFilterRowCheckbox(props: { readonly checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors",
        props.checked
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-transparent text-transparent",
      )}
    >
      <CheckIcon className="size-3" strokeWidth={2.5} />
    </span>
  );
}

export function SidebarFilterPopupHeader(props: {
  readonly selectedCount: number;
  readonly onClear: () => void;
}) {
  const copy = filterCopy(useDeskLanguage());
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/60 px-2.5 py-2">
      <span className="text-sm font-medium text-foreground">
        {props.selectedCount > 0
          ? copy.filterProjectsCount(props.selectedCount)
          : copy.filterProjectsAll}
      </span>
      {props.selectedCount > 0 ? (
        <button
          type="button"
          onClick={props.onClear}
          className="cursor-pointer rounded-sm px-1 text-sm font-medium text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        >
          {copy.restoreAll}
        </button>
      ) : null}
    </div>
  );
}

export function SidebarActiveFilterBar(props: {
  readonly selectedProjectNames: readonly string[];
  readonly outOfScopeActiveThread: boolean;
  readonly onClear: () => void;
}) {
  const copy = filterCopy(useDeskLanguage());
  const count = props.selectedProjectNames.length;
  if (count === 0 && !props.outOfScopeActiveThread) return null;

  const summary = props.outOfScopeActiveThread
    ? copy.outOfScopeNotice
    : count === 1
      ? copy.activeSingleProject(props.selectedProjectNames[0] ?? "")
      : copy.activeProjectCount(count);

  return (
    <div
      data-sidebar-active-filter-bar
      className="mt-1.5 flex items-center justify-between gap-2 rounded-md bg-sidebar-row-hover/70 px-2 py-1 text-sm"
    >
      <span className="min-w-0 truncate text-sidebar-muted-foreground">{summary}</span>
      <button
        type="button"
        onClick={props.onClear}
        className="shrink-0 cursor-pointer rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {copy.clearFilters}
      </button>
    </div>
  );
}
