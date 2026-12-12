/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese agent selector bar */
import type {
  DeskSkillsLocationsResult,
  ProviderInstanceId,
  ServerProvider,
} from "@t3tools/contracts";
import { FolderOpenIcon } from "lucide-react";

import { ProviderInstanceIcon } from "../../components/chat/ProviderInstanceIcon";
import { Button } from "../../components/ui/button";
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";

export interface SkillsAgentTabEntry {
  readonly provider: ServerProvider;
  readonly displayName: string;
  readonly skillCount: number;
}

export function SkillsAgentBar(props: {
  readonly agents: ReadonlyArray<SkillsAgentTabEntry>;
  readonly selectedInstanceId: ProviderInstanceId | null;
  readonly onSelectAgent: (instanceId: ProviderInstanceId) => void;
  readonly locations: DeskSkillsLocationsResult | null;
  readonly locationsPending: boolean;
  readonly canRevealInFinder: boolean;
  readonly onRevealDirectory: (directory: string) => void;
}) {
  const {
    agents,
    selectedInstanceId,
    onSelectAgent,
    locations,
    locationsPending,
    canRevealInFinder,
    onRevealDirectory,
  } = props;

  const renderDirectoryLink = (directory: string, exists: boolean) => {
    const disabled = !exists || !canRevealInFinder;
    const reason = !canRevealInFinder
      ? "只能在运行这个环境的电脑上用访达打开。"
      : !exists
        ? "目录还没创建，新建第一个技能时会自动创建。"
        : undefined;

    const button = (
      <Button
        type="button"
        variant="link"
        size="sm"
        disabled={disabled}
        onClick={() => onRevealDirectory(directory)}
      >
        <FolderOpenIcon />
        <span className="font-mono break-all">{directory}</span>
      </Button>
    );

    if (!reason) return button;
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex">{button}</span>} />
        <TooltipPopup>{reason}</TooltipPopup>
      </Tooltip>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <ToggleGroup
          variant="segmented"
          value={selectedInstanceId ? [selectedInstanceId] : []}
          onValueChange={(values) => {
            const next = values[0];
            if (next) {
              onSelectAgent(next as ProviderInstanceId);
            }
          }}
          aria-label="选择 Agent"
        >
          {agents.map((entry) => (
            <Toggle key={entry.provider.instanceId} value={entry.provider.instanceId}>
              <ProviderInstanceIcon
                driverKind={entry.provider.driver}
                displayName={entry.displayName}
                accentColor={entry.provider.accentColor}
                size="compact"
                showBadge={false}
              />
              <span>{entry.displayName}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{entry.skillCount}</span>
            </Toggle>
          ))}
        </ToggleGroup>
      </div>

      {locationsPending && locations === null ? (
        <p className="text-sm text-muted-foreground">正在读取技能目录信息…</p>
      ) : locations && locations.supported ? (
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm text-muted-foreground">
          <span>全局技能目录：</span>
          {locations.userDirectory ? (
            renderDirectoryLink(locations.userDirectory, locations.userDirectoryExists)
          ) : (
            <span>未配置</span>
          )}
          {locations.userDirectory && !locations.userDirectoryExists ? (
            <span>（目录还没创建，新建第一个技能时会自动创建。）</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
