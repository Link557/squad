/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese skill row copy */
import type { ServerProviderSkill } from "@t3tools/contracts";
import { isProviderSkillUserInvocable } from "@t3tools/client-runtime/providerSkills";
import { FileTextIcon, FolderOpenIcon, MessageSquarePlusIcon } from "lucide-react";

import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { classifyDeskSkill, deskSkillBadgeLabel } from "./skills.logic";

export function SkillCard(props: {
  readonly skill: ServerProviderSkill;
  readonly canRevealInFinder: boolean;
  readonly onUse: (skill: ServerProviderSkill) => void;
  readonly onViewDetail: (skill: ServerProviderSkill) => void;
  readonly onRevealInFinder: (skill: ServerProviderSkill) => void;
}) {
  const { skill, canRevealInFinder, onUse, onViewDetail, onRevealInFinder } = props;
  const badgeKind = classifyDeskSkill(skill);
  const userInvocable = isProviderSkillUserInvocable(skill);
  const title = skill.displayName?.trim() || skill.name;
  const description = skill.description?.trim() || skill.shortDescription?.trim();

  const useButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={!userInvocable}
      onClick={() => onUse(skill)}
    >
      <MessageSquarePlusIcon />
      <span>使用</span>
    </Button>
  );

  const revealButton = (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={!canRevealInFinder}
      onClick={() => onRevealInFinder(skill)}
    >
      <FolderOpenIcon />
      <span>在访达中打开</span>
    </Button>
  );

  return (
    <article className="flex flex-col gap-2 px-4 py-2.5 transition-colors hover:bg-accent/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="truncate text-sm font-medium text-foreground">
            {title === skill.name ? `$${skill.name}` : title}
          </h3>
          {title !== skill.name ? (
            <span className="truncate font-mono text-sm text-muted-foreground">${skill.name}</span>
          ) : null}
          <Badge variant="secondary">{deskSkillBadgeLabel(badgeKind)}</Badge>
          {!skill.enabled ? <Badge variant="outline">已停用</Badge> : null}
        </div>
        {description && description !== title ? (
          <p className="truncate text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {userInvocable ? (
          useButton
        ) : (
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex">{useButton}</span>} />
            <TooltipPopup>
              {skill.enabled ? "这个技能只能由 Agent 自动调用。" : "这个技能当前已停用。"}
            </TooltipPopup>
          </Tooltip>
        )}

        <Button type="button" size="sm" variant="ghost" onClick={() => onViewDetail(skill)}>
          <FileTextIcon />
          <span>查看说明</span>
        </Button>

        {canRevealInFinder ? (
          revealButton
        ) : (
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex">{revealButton}</span>} />
            <TooltipPopup>只能在运行这个环境的电脑上用访达打开。</TooltipPopup>
          </Tooltip>
        )}
      </div>
    </article>
  );
}
