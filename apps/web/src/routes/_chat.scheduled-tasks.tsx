import { createFileRoute } from "@tanstack/react-router";

import { validateScheduledTasksSearch } from "../components/settings/scheduledTasksSettings.logic";
import {
  retainSettingsScope,
  validateSettingsRouteSearch,
} from "../components/settings/settingsScopeNavigation";
import { ScheduledTasksPage } from "../desk/scheduled/ScheduledTasksPage";

function ScheduledTasksRoute() {
  const search = Route.useSearch();
  return <ScheduledTasksPage search={search} />;
}

export const Route = createFileRoute("/_chat/scheduled-tasks")({
  validateSearch: (raw) => ({
    ...validateSettingsRouteSearch(raw),
    ...validateScheduledTasksSearch(raw),
  }),
  search: { middlewares: [retainSettingsScope] },
  component: ScheduledTasksRoute,
});
