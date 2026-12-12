/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese create skill dialog */
import { useState } from "react";
import type {
  DeskSkillsLocationsResult,
  EnvironmentId,
  ProviderInstanceId,
} from "@t3tools/contracts";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";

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
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { useAtomCommand } from "../../state/use-atom-command";
import { validateDeskSkillName } from "./skills.logic";
import { deskSkillsEnvironment } from "./skillsState";

export interface CreateSkillAgentOption {
  readonly instanceId: ProviderInstanceId;
  readonly displayName: string;
  readonly locations: DeskSkillsLocationsResult | null;
}

const DEFAULT_SKILL_BODY = `## 使用步骤

1. 先阅读相关文件并确认上下文。
2. 按步骤执行并核对结果。
`;

function formatCreateSkillError(cause: unknown): string {
  if (cause && typeof cause === "object" && "reason" in cause) {
    const reason = (cause as { reason?: unknown }).reason;
    if (reason === "exists") return "已经有同名技能，换个名称再试。";
    if (reason === "invalid-name") return "只能用小写字母、数字和连字符，最多 64 个字符。";
    if (reason === "invalid-project") return "选中的项目目录不可用，请重新选择项目后再试。";
    if (reason === "unsupported") return "当前 Agent 暂不支持在这里新建技能。";
  }
  return `创建技能失败：${String(cause)}`;
}

export function CreateSkillDialog(props: {
  readonly environmentId: EnvironmentId;
  readonly agents: ReadonlyArray<CreateSkillAgentOption>;
  readonly initialInstanceId: ProviderInstanceId;
  readonly onCreated: (input: { readonly instanceId: ProviderInstanceId }) => Promise<void>;
  readonly onClose: () => void;
}) {
  const { environmentId, agents, initialInstanceId, onCreated, onClose } = props;

  const [instanceId, setInstanceId] = useState<ProviderInstanceId>(initialInstanceId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState(DEFAULT_SKILL_BODY);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createSkill = useAtomCommand(deskSkillsEnvironment.createSkill, {
    label: "create desk skill",
    reportFailure: false,
  });

  const selectedAgent = agents.find((agent) => agent.instanceId === instanceId) ?? agents[0];
  const nameError = validateDeskSkillName(name);
  const trimmedName = name.trim();
  const trimmedDescription = description.trim();

  const targetRoot = selectedAgent?.locations?.userDirectory;
  const previewPath =
    targetRoot && trimmedName
      ? `${targetRoot}/${trimmedName}/SKILL.md`
      : targetRoot
        ? `${targetRoot}/<技能名称>/SKILL.md`
        : null;

  const canSubmit =
    !submitting &&
    selectedAgent !== undefined &&
    trimmedName.length > 0 &&
    nameError === null &&
    trimmedDescription.length > 0;

  const handleSubmit = async () => {
    if (!canSubmit || !selectedAgent) return;
    setSubmitting(true);
    setErrorMessage(null);
    const result = await createSkill({
      environmentId,
      input: {
        instanceId: selectedAgent.instanceId,
        scope: "user",
        name: trimmedName,
        description: trimmedDescription,
        body,
      },
    });
    setSubmitting(false);
    if (result._tag === "Failure") {
      if (!isAtomCommandInterrupted(result)) {
        setErrorMessage(formatCreateSkillError(squashAtomCommandFailure(result)));
      }
      return;
    }
    await onCreated({
      instanceId: selectedAgent.instanceId,
    });
    onClose();
  };

  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !submitting) onClose();
      }}
    >
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>新建技能</DialogTitle>
          <DialogDescription>
            在所选 Agent 的本地全局技能目录中生成一份新的 SKILL.md 文件。
          </DialogDescription>
        </DialogHeader>

        <DialogPanel>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="desk-skill-agent">所属 Agent</Label>
              <Select
                value={selectedAgent?.instanceId ?? ""}
                onValueChange={(value) => {
                  if (value) setInstanceId(value as ProviderInstanceId);
                }}
              >
                <SelectTrigger id="desk-skill-agent" size="sm">
                  <SelectValue>{selectedAgent?.displayName ?? "选择 Agent"}</SelectValue>
                </SelectTrigger>
                <SelectPopup>
                  {agents.map((agent) => (
                    <SelectItem
                      key={agent.instanceId}
                      value={agent.instanceId}
                      label={agent.displayName}
                    >
                      {agent.displayName}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desk-skill-name">技能名称</Label>
              <Input
                id="desk-skill-name"
                placeholder="例如：release-check"
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setErrorMessage(null);
                }}
              />
              {nameError ? (
                <p className="text-sm text-destructive" role="alert">
                  {nameError}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  只能用小写字母、数字和连字符，创建后在输入框中用 ${trimmedName || "技能名"} 调用。
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desk-skill-description">技能描述</Label>
              <Input
                id="desk-skill-description"
                placeholder="用一句话说明这个技能做什么、什么时候使用"
                value={description}
                onChange={(event) => {
                  setDescription(event.currentTarget.value);
                  setErrorMessage(null);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desk-skill-body">操作说明（Markdown）</Label>
              <Textarea
                id="desk-skill-body"
                rows={7}
                value={body}
                onChange={(event) => setBody(event.currentTarget.value)}
              />
            </div>

            {previewPath ? (
              <p className="text-sm text-muted-foreground">
                将写入 <span className="font-mono break-all text-foreground">{previewPath}</span>
              </p>
            ) : null}

            {errorMessage ? (
              <p className="text-sm text-destructive" role="alert">
                {errorMessage}
              </p>
            ) : null}
          </div>
        </DialogPanel>

        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="sm" disabled={submitting} />}>
            取消
          </DialogClose>
          <Button type="button" size="sm" disabled={!canSubmit} onClick={() => void handleSubmit()}>
            {submitting ? "正在创建…" : "创建技能"}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
