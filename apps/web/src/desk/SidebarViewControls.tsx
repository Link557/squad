import { useGT, useLocale } from "gt-react";
import { CheckIcon, ListFilterIcon } from "lucide-react";
import { useState } from "react";

import { SidebarHeaderIconButton } from "../components/sidebar/SidebarThreadHeader";
import { ComboboxTrigger } from "../components/ui/combobox";
import { cn } from "../lib/utils";

export function useRetainedProjectFilter({
  routeKey,
  projectScopeKey,
  widensScope,
  onChange,
}: {
  readonly routeKey: string | null;
  readonly projectScopeKey: string | null;
  readonly widensScope: boolean;
  readonly onChange: (keys: readonly string[]) => void;
}) {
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
  return {
    revealWidensScope: widensScope || sameReveal,
    changeScope: (keys: readonly string[]) => {
      setRevealedOutsideScope(null);
      onChange(keys);
    },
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
              ? gt`Projects: ${{ projects: props.selectedNames.join(", ") }}`
              : gt`Filter projects`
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
