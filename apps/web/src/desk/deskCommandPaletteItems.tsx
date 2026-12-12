/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese command palette actions */
import type { ReactNode } from "react";
import { CalendarClockIcon, PuzzleIcon } from "lucide-react";

export interface DeskCommandPaletteActionItem {
  readonly kind: "action";
  readonly value: string;
  readonly searchTerms: ReadonlyArray<string>;
  readonly title: string;
  readonly icon: ReactNode;
  readonly run: () => Promise<void>;
}

export function buildDeskCommandPaletteActions(options: {
  readonly iconClassName: string;
  readonly navigateTo: (to: "/scheduled-tasks" | "/skills") => Promise<void>;
}): ReadonlyArray<DeskCommandPaletteActionItem> {
  return [
    {
      kind: "action",
      value: "action:scheduled-tasks",
      searchTerms: [
        "scheduled tasks",
        "schedule",
        "automation",
        "cron",
        "webhook",
        "定时任务",
        "自动化",
      ],
      title: "打开定时任务",
      icon: <CalendarClockIcon className={options.iconClassName} />,
      run: async () => {
        await options.navigateTo("/scheduled-tasks");
      },
    },
    {
      kind: "action",
      value: "action:skills",
      searchTerms: ["skills", "plugins", "extensions", "agent", "技能", "插件", "技能与插件"],
      title: "打开技能与插件",
      icon: <PuzzleIcon className={options.iconClassName} />,
      run: async () => {
        await options.navigateTo("/skills");
      },
    },
  ];
}
