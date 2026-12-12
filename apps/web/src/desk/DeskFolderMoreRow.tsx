import { useGT } from "gt-react";
import { ChevronDownIcon } from "lucide-react";

import { sidebarFolderRowId } from "../components/sidebar/SidebarProjectFolderHeader";

export function DeskFolderMoreRow(props: {
  readonly projectKey: string;
  readonly count: number;
  readonly onShowAll: (projectKey: string) => void;
}) {
  const gt = useGT();
  return (
    <li className="list-none">
      <button
        type="button"
        data-sidebar-row={`folder-more:${props.projectKey}`}
        data-sidebar-parent={sidebarFolderRowId(props.projectKey)}
        onClick={() => props.onShowAll(props.projectKey)}
        className="flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-left text-sm text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
      >
        <ChevronDownIcon aria-hidden className="size-4 shrink-0" />
        {gt("{count, plural, one {Show {count} more} other {Show {count} more}}", {
          count: props.count,
        })}
      </button>
    </li>
  );
}
