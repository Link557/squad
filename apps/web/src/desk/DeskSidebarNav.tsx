/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese navigation labels */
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
            <span>定时任务</span>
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
            <span>技能与插件</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <div className="px-2 py-2">
        <Separator />
      </div>
    </div>
  );
}
