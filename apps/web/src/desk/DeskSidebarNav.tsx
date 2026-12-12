import { useGT } from "gt-react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { CalendarClockIcon, PuzzleIcon } from "lucide-react";

import { Separator } from "../components/ui/separator";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "../components/ui/sidebar";
import { useEnabledScheduledTaskCount } from "./useEnabledScheduledTaskCount";

export function DeskSidebarNav() {
  const gt = useGT();
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const { isMobile, setOpenMobile } = useSidebar();
  const enabledTaskCount = useEnabledScheduledTaskCount();

  const openPage = (to: "/scheduled-tasks" | "/skills") => {
    if (isMobile) setOpenMobile(false);
    void navigate({ to });
  };

  return (
    <div className="pt-1.5">
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            isActive={pathname === "/scheduled-tasks"}
            onClick={() => openPage("/scheduled-tasks")}
          >
            <CalendarClockIcon />
            <span>{gt`Scheduled tasks`}</span>
            {enabledTaskCount > 0 ? (
              <span className="ms-auto text-xs tabular-nums text-muted-foreground">
                {enabledTaskCount}
              </span>
            ) : null}
          </SidebarMenuButton>
        </SidebarMenuItem>
        <SidebarMenuItem>
          <SidebarMenuButton isActive={pathname === "/skills"} onClick={() => openPage("/skills")}>
            <PuzzleIcon />
            <span>{gt`Skills & plugins`}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <div className="px-2 py-2">
        <Separator />
      </div>
    </div>
  );
}
