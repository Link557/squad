import { createFileRoute } from "@tanstack/react-router";

import { MenuBarUsagePopover } from "../desk/MenuBarUsagePopover";

export const Route = createFileRoute("/menubar-usage")({
  component: MenuBarUsagePopover,
});
