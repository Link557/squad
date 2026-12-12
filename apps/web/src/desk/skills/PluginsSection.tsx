/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese plugins section */
import { useState } from "react";
import type {
  DeskLocalPlugin,
  DeskPluginSupportKind,
  EnvironmentId,
  ProviderInstanceId,
} from "@t3tools/contracts";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import { FolderOpenIcon } from "lucide-react";

import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Switch } from "../../components/ui/switch";
import { toastManager } from "../../components/ui/toast";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../../components/ui/tooltip";
import { useAtomCommand } from "../../state/use-atom-command";
import { deskSkillsEnvironment } from "./skillsState";

function formatTogglePluginError(cause: unknown): string {
  if (cause && typeof cause === "object" && "reason" in cause) {
    const reason = (cause as { reason?: unknown }).reason;
    if (reason === "settings-unparseable") {
      return "settings.json 含注释或格式有误，没有修改。";
    }
    if (reason === "managed") {
      return "管理员已锁定这个插件，无法在这里开关。";
    }
    if (reason === "not-found") {
      return "这个插件已不在本机安装列表里，请刷新后查看。";
    }
  }
  return String(cause);
}

export function PluginsSection(props: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly pluginKind: DeskPluginSupportKind;
  readonly plugins: ReadonlyArray<DeskLocalPlugin>;
  readonly isPending: boolean;
  readonly error: string | null;
  readonly canRevealInFinder: boolean;
  readonly onRevealPath: (path: string) => void;
  readonly onToggled: () => Promise<void>;
}) {
  const {
    environmentId,
    instanceId,
    pluginKind,
    plugins,
    isPending,
    error,
    canRevealInFinder,
    onRevealPath,
    onToggled,
  } = props;

  const [pendingPluginId, setPendingPluginId] = useState<string | null>(null);
  const setPluginEnabled = useAtomCommand(deskSkillsEnvironment.setPluginEnabled, {
    label: "toggle claude plugin",
    reportFailure: false,
  });

  const handleToggle = async (plugin: DeskLocalPlugin, nextEnabled: boolean) => {
    if (pendingPluginId !== null) return;
    setPendingPluginId(plugin.id);
    const result = await setPluginEnabled({
      environmentId,
      input: {
        instanceId,
        pluginId: plugin.id,
        enabled: nextEnabled,
      },
    });
    setPendingPluginId(null);
    if (result._tag === "Failure") {
      if (!isAtomCommandInterrupted(result)) {
        toastManager.add({
          type: "error",
          title: "切换插件状态失败",
          description: formatTogglePluginError(squashAtomCommandFailure(result)),
        });
      }
      return;
    }
    await onToggled();
  };

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-medium text-foreground">
          插件{plugins.length > 0 ? `（${plugins.length}）` : ""}
        </h2>
        {pluginKind === "codex" ? (
          <p className="text-sm text-muted-foreground">
            Codex 插件在 Codex 里安装和开关，这里只显示本机已安装的插件。
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            关闭插件后，Claude 将不再加载这个插件提供的技能。
          </p>
        )}
      </div>

      {isPending && plugins.length === 0 ? (
        <p className="text-sm text-muted-foreground" role="status">
          正在读取已安装的插件…
        </p>
      ) : error ? (
        <p className="text-sm text-destructive" role="alert">
          读取插件失败：{error}
        </p>
      ) : plugins.length === 0 ? (
        <p className="text-sm text-muted-foreground">本机还没有安装这个 Agent 的插件。</p>
      ) : (
        <div className="flex flex-col gap-3">
          {plugins.map((plugin) => {
            const metaParts = [
              plugin.version ? `版本 ${plugin.version}` : null,
              plugin.marketplace ? `来源 ${plugin.marketplace}` : null,
            ].filter((part): part is string => part !== null);

            const revealButton = (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canRevealInFinder}
                onClick={() => onRevealPath(plugin.path)}
              >
                <FolderOpenIcon />
                <span>在访达中打开</span>
              </Button>
            );

            return (
              <article
                key={plugin.id}
                className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-medium text-foreground">{plugin.name}</h3>
                    {metaParts.length > 0 ? (
                      <span className="text-xs text-muted-foreground">{metaParts.join(" · ")}</span>
                    ) : null}
                    {pluginKind === "codex" ? (
                      <Badge variant={plugin.enabled ? "secondary" : "outline"}>
                        {plugin.enabled ? "已启用" : "未启用"}
                      </Badge>
                    ) : null}
                  </div>

                  {plugin.description ? (
                    <p className="text-pretty text-sm leading-relaxed text-foreground">
                      {plugin.description}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">这个插件没有写描述。</p>
                  )}

                  {plugin.projectOverride ? (
                    <p className="text-sm text-muted-foreground">
                      当前项目的{" "}
                      <span className="font-mono text-foreground">
                        {plugin.projectOverride.file}
                      </span>{" "}
                      把它设为{plugin.projectOverride.enabled ? "启用" : "停用"}
                      ，在这个项目里以该设置为准。
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  {canRevealInFinder ? (
                    revealButton
                  ) : (
                    <Tooltip>
                      <TooltipTrigger
                        render={<span className="inline-flex">{revealButton}</span>}
                      />
                      <TooltipPopup>只能在运行这个环境的电脑上用访达打开。</TooltipPopup>
                    </Tooltip>
                  )}

                  {pluginKind === "claude" ? (
                    plugin.managed ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <span className="inline-flex">
                              <Switch
                                checked={plugin.enabled}
                                disabled
                                aria-label={`切换插件 ${plugin.name}`}
                              />
                            </span>
                          }
                        />
                        <TooltipPopup>管理员已锁定这个插件。</TooltipPopup>
                      </Tooltip>
                    ) : (
                      <Switch
                        checked={plugin.enabled}
                        disabled={pendingPluginId !== null}
                        aria-label={`切换插件 ${plugin.name}`}
                        onCheckedChange={(checked) => void handleToggle(plugin, checked)}
                      />
                    )
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
