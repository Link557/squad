/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese skill detail modal */
import type { EnvironmentId, ProviderInstanceId, ServerProviderSkill } from "@t3tools/contracts";
import { FolderOpenIcon } from "lucide-react";

import ChatMarkdown from "../../components/ChatMarkdown";
import { Button } from "../../components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { useEnvironmentQuery } from "../../state/query";
import { stripSkillFrontmatter } from "./skills.logic";
import { deskSkillsEnvironment } from "./skillsState";

export function SkillDetailDialog(props: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly cwd: string | undefined;
  readonly skill: ServerProviderSkill;
  readonly canRevealInFinder: boolean;
  readonly onRevealInFinder: (skill: ServerProviderSkill) => void;
  readonly onClose: () => void;
}) {
  const { environmentId, instanceId, cwd, skill, canRevealInFinder, onRevealInFinder, onClose } =
    props;

  const query = useEnvironmentQuery(
    deskSkillsEnvironment.readSkill({
      environmentId,
      input: {
        instanceId,
        path: skill.path,
        ...(cwd ? { cwd } : {}),
      },
    }),
  );

  const title = skill.displayName?.trim() || skill.name;
  const description = skill.description?.trim() || skill.shortDescription?.trim();
  const markdownBody = query.data ? stripSkillFrontmatter(query.data.contents) : "";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPopup className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description || "这个技能没有写描述。"}</DialogDescription>
        </DialogHeader>

        <DialogPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
              <span className="font-mono break-all text-foreground">{skill.path}</span>
              {canRevealInFinder ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onRevealInFinder(skill)}
                >
                  <FolderOpenIcon />
                  <span>在访达中打开</span>
                </Button>
              ) : null}
            </div>

            {query.isPending && !query.data ? (
              <p className="text-sm text-muted-foreground" role="status">
                正在读取 SKILL.md…
              </p>
            ) : query.error ? (
              <p className="text-sm text-destructive" role="alert">
                读取技能说明失败：{query.error}
              </p>
            ) : query.data ? (
              <div className="space-y-3">
                {query.data.truncated ? (
                  <p className="text-sm text-muted-foreground">
                    文件内容超过 512 KB，仅显示前 512 KB。
                  </p>
                ) : null}
                {markdownBody.trim().length > 0 ? (
                  <ChatMarkdown text={markdownBody} cwd={cwd} environmentId={environmentId} />
                ) : (
                  <p className="text-sm text-muted-foreground">这个 SKILL.md 还没有正文内容。</p>
                )}
              </div>
            ) : null}
          </div>
        </DialogPanel>

        <DialogFooter>
          <DialogClose render={<Button size="sm" />}>关闭</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
