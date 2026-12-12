/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese onboarding copy */
import { AuthProvidersManageScope } from "@t3tools/contracts";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import { deepSeekClient } from "@t3tools/provider-deepseek/client";
import { DEEPSEEK_API_KEY } from "@t3tools/provider-deepseek/settings";
import { Link } from "@tanstack/react-router";
import { CheckIcon, TerminalIcon } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { ProviderInstanceIcon } from "../components/chat/ProviderInstanceIcon";
import { nextProviderEnvironmentWithFieldValue } from "../components/settings/providerEnvironment.logic";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { usePersistEnvironmentProviderInstanceMutation } from "../hooks/useSettings";
import { isBrokenVersion } from "../onboarding/welcomePage.logic";
import { appAtomRegistry } from "../rpc/atomRegistry";
import { serverEnvironment } from "../state/server";
import { readEnvironmentScope, useEnvironmentScope } from "../state/session";
import { useAtomCommand } from "../state/use-atom-command";
import type { WelcomeRowProps } from "./agents/registry";
import { describeDeepSeekBalance, readDeepSeekBalance } from "./deepseekBalance";

const bodyText = "text-(length:--desk-body-size) leading-(--desk-body-leading)";
const saveError = "未能保存 DeepSeek API Key，请重试。";

export function DeepSeekWelcomeRow({
  environmentId,
  provider,
  state,
  terminalDisabled,
  onOpenTerminal,
  fallbackAction,
}: WelcomeRowProps) {
  const name = resolveProviderInstanceDisplayName(provider);
  const canManage = useEnvironmentScope(environmentId, AuthProvidersManageScope);
  const persist = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const refresh = useAtomCommand(serverEnvironment.refreshProviders, { reportFailure: false });
  const [editing, setEditing] = useState(false);
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyButton = useRef<HTMLButtonElement>(null);
  const upgrade = state !== "disabled" && isBrokenVersion(provider);
  const signingIn = state === "signIn" && !upgrade;
  const keyField = deepSeekClient.environmentFields.find(
    (field) => field.name === DEEPSEEK_API_KEY,
  );
  const balanceReading = readDeepSeekBalance(provider);
  const balance = describeDeepSeekBalance(balanceReading, "full");

  const closeEditor = () => {
    setEditing(false);
    setKey("");
    setError(null);
    keyButton.current?.focus();
  };

  const saveKey = async () => {
    if (
      !keyField ||
      saving ||
      !key.trim() ||
      !readEnvironmentScope(environmentId, AuthProvidersManageScope)
    )
      return;
    const config = appAtomRegistry.get(serverEnvironment.configValueAtom(environmentId));
    if (config === null) {
      setError(saveError);
      return;
    }
    const instance = config.settings.providerInstances[provider.instanceId] ?? {
      driver: provider.driver,
    };
    setError(null);
    setSaving(true);
    const result = await persist({
      operation: "upsert",
      instanceId: provider.instanceId,
      instance: {
        ...instance,
        environment: nextProviderEnvironmentWithFieldValue(instance.environment, keyField, key),
      },
    });
    setSaving(false);
    if (result._tag === "Success") {
      closeEditor();
      void refresh({ environmentId, input: { instanceId: provider.instanceId } });
    } else {
      setError(saveError);
    }
  };

  let detail: ReactNode;
  let action = fallbackAction;
  if (upgrade) {
    detail = "当前版本不支持 ACP，请升级 DeepSeek Harness 后重试。";
    action = (
      <Button
        size="sm"
        variant="outline"
        aria-label={`升级 ${name}`}
        render={
          <Link
            to="/settings/providers"
            search={{ environmentId, instanceId: provider.instanceId }}
          />
        }
      >
        升级
      </Button>
    );
  } else if (state === "install") {
    detail = "请先安装 DeepSeek Harness。";
    action = (
      <Button size="sm" variant="outline" disabled={terminalDisabled} onClick={onOpenTerminal}>
        <TerminalIcon className="size-4" />
        安装
      </Button>
    );
  } else if (signingIn) {
    detail =
      (balanceReading.status === "error" ? balance.failure : null) ??
      "请登录 DeepSeek 或填写 API Key。";
    action = (
      <>
        <Button size="sm" variant="outline" disabled={terminalDisabled} onClick={onOpenTerminal}>
          <TerminalIcon className="size-4" />
          用账号登录
        </Button>
        {keyField ? (
          <Button
            ref={keyButton}
            size="sm"
            variant="outline"
            aria-expanded={editing}
            disabled={!canManage || saving}
            onClick={() => (editing ? closeEditor() : setEditing(true))}
          >
            填写 API Key
          </Button>
        ) : null}
      </>
    );
  } else if (state === "ready") {
    detail = (
      <>
        {balance.amount ?? (balance.failure ? null : "正在读取余额…")}
        {balance.failure ? <span className="block">{balance.failure}</span> : null}
        {balance.tier === "out" ? <span className="block">已经搁浅。</span> : null}
      </>
    );
    action = (
      <span
        className={`inline-flex items-center gap-1.5 font-medium text-success-foreground ${bodyText}`}
      >
        <CheckIcon className="size-4" />
        已就绪
      </span>
    );
  } else if (state === "checking") {
    detail = "正在检查 DeepSeek Harness…";
  } else {
    detail = provider.unavailableReason ?? provider.message;
  }

  return (
    <div data-deepseek-welcome className="py-2">
      <div className="flex flex-wrap items-start gap-3">
        <ProviderInstanceIcon
          driverKind={provider.driver}
          displayName={name}
          className="mt-1 size-5"
          iconClassName="size-4"
        />
        <div className="min-w-0 flex-1">
          <span className={`block break-words font-medium ${bodyText}`}>{name}</span>
          {detail ? (
            <p className={`break-words text-muted-foreground ${bodyText}`}>{detail}</p>
          ) : null}
        </div>
        {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
      </div>
      {signingIn && !keyField ? (
        <p role="alert" className={`mt-2 pl-8 text-destructive ${bodyText}`}>
          找不到 DeepSeek API Key 的设置字段。请用账号登录，或更新 Squad 后重试。
        </p>
      ) : null}
      {signingIn && keyField && editing && canManage ? (
        <form
          className="mt-2 space-y-2 pl-8"
          onSubmit={(event) => {
            event.preventDefault();
            void saveKey();
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-36 flex-1">
              <Input
                ref={focusKeyInput}
                size="compact"
                type="password"
                autoComplete="off"
                aria-label="DeepSeek API Key"
                placeholder="DeepSeek API Key"
                value={key}
                onValueChange={setKey}
                disabled={saving}
                required
              />
            </div>
            <Button type="submit" size="sm" disabled={!key.trim() || saving}>
              {saving ? "保存中…" : "保存"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost-muted"
              onClick={closeEditor}
              disabled={saving}
            >
              取消
            </Button>
          </div>
          {error ? (
            <p role="alert" className={`text-destructive ${bodyText}`}>
              {error}
            </p>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

function focusKeyInput(input: HTMLInputElement | null) {
  input?.focus();
}
