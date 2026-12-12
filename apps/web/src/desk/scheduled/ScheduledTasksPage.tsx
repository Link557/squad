/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese page header */
import { useNavigate } from "@tanstack/react-router";
import type { EnvironmentId, ScheduledTaskId } from "@t3tools/contracts";
import { T } from "gt-react";
import { PlusIcon } from "lucide-react";

import { ScheduledTasksSettings } from "../../components/settings/ScheduledTasksSettings";
import { SettingsScopeProvider } from "../../components/settings/SettingsScopeContext";
import type { SettingsScopeSearch } from "../../components/settings/settingsScope";
import { Button } from "../../components/ui/button";
import { SidebarInset } from "../../components/ui/sidebar";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../../components/WorkspaceBreadcrumb";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { isElectron } from "../../env";

export function ScheduledTasksPage(props: {
  readonly search: SettingsScopeSearch & {
    readonly environmentId?: EnvironmentId;
    readonly taskId?: ScheduledTaskId | undefined;
  };
}) {
  const navigate = useNavigate();

  return (
    <SettingsScopeProvider
      search={props.search}
      onChange={(next) => {
        void navigate({
          to: "/scheduled-tasks",
          search: () => ({
            project: next.project,
            machine: next.machine,
            checkout: next.checkout,
          }),
          resetScroll: false,
        });
      }}
    >
      <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
          <ScheduledTasksSettings
            {...(props.search.environmentId !== undefined
              ? { environmentId: props.search.environmentId }
              : {})}
            taskId={props.search.taskId}
            onCloseLinkedTask={() => {
              void navigate({
                to: "/scheduled-tasks",
                search: () => ({
                  ...(props.search.environmentId !== undefined
                    ? { environmentId: props.search.environmentId }
                    : {}),
                  ...(props.search.project !== undefined ? { project: props.search.project } : {}),
                  ...(props.search.machine !== undefined ? { machine: props.search.machine } : {}),
                  ...(props.search.checkout !== undefined
                    ? { checkout: props.search.checkout }
                    : {}),
                }),
                replace: true,
              });
            }}
            renderHeader={({ disabled, onClick }) => (
              <WorkspacePageHeader electron={isElectron} className="border-b bg-background">
                <WorkspaceBreadcrumb ariaLabel="定时任务导航">
                  <WorkspaceBreadcrumbItem current>
                    <h1 className="truncate">定时任务</h1>
                  </WorkspaceBreadcrumbItem>
                </WorkspaceBreadcrumb>
                <div className="min-w-0 flex-1" />
                <div
                  className="flex items-center gap-2 [-webkit-app-region:no-drag]"
                  data-workspace-titlebar-controls
                >
                  <Button size="sm" disabled={disabled} onClick={onClick}>
                    <PlusIcon className="size-4" />
                    <T>New task</T>
                  </Button>
                </div>
              </WorkspacePageHeader>
            )}
          />
        </div>
      </SidebarInset>
    </SettingsScopeProvider>
  );
}
