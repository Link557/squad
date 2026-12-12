import { AuthProvidersManageScope } from "@t3tools/contracts";
import { resolveProviderInstanceDisplayName } from "@t3tools/client-runtime/state/provider-instance-display";
import { deepSeekClient } from "@t3tools/provider-deepseek/client";
import { DEEPSEEK_API_KEY } from "@t3tools/provider-deepseek/settings";
import { Link } from "@tanstack/react-router";
import { T, useGT } from "gt-react";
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

export function DeepSeekWelcomeRow({
  environmentId,
  provider,
  state,
  terminalDisabled,
  onOpenTerminal,
  fallbackAction,
}: WelcomeRowProps) {
  const gt = useGT();
  const name = resolveProviderInstanceDisplayName(provider);
  const apiKeyLabel = gt`DeepSeek API key`;
  const canManage = useEnvironmentScope(environmentId, AuthProvidersManageScope);
  const persist = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const refresh = useAtomCommand(serverEnvironment.refreshProviders, { reportFailure: false });
  const [editing, setEditing] = useState(false);
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const keyButton = useRef<HTMLButtonElement>(null);
  const upgrade = state !== "disabled" && isBrokenVersion(provider);
  const signingIn = state === "signIn" && !upgrade;
  const keyField = deepSeekClient.environmentFields.find(
    (field) => field.name === DEEPSEEK_API_KEY,
  );
  const balanceReading = readDeepSeekBalance(provider);
  const balance = describeDeepSeekBalance(balanceReading, "quota");

  const closeEditor = () => {
    setEditing(false);
    setKey("");
    setSaveFailed(false);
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
      setSaveFailed(true);
      return;
    }
    const instance = config.settings.providerInstances[provider.instanceId] ?? {
      driver: provider.driver,
    };
    setSaveFailed(false);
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
      setSaveFailed(true);
    }
  };

  let detail: ReactNode;
  let action = fallbackAction;
  if (upgrade) {
    detail = gt`Update DeepSeek Harness to use ACP.`;
    const update = gt({ context: "verb, updates an agent CLI" })`Update`;
    action = (
      <Button
        size="sm"
        variant="outline"
        aria-label={gt`${{ action: update }}: ${{ agent: name }}`}
        render={
          <Link
            to="/settings/providers"
            search={{ environmentId, instanceId: provider.instanceId }}
          />
        }
      >
        {update}
      </Button>
    );
  } else if (state === "install") {
    detail = gt`Not set up`;
    action = (
      <Button size="sm" variant="outline" disabled={terminalDisabled} onClick={onOpenTerminal}>
        <TerminalIcon className="size-4" />
        <T>Install</T>
      </Button>
    );
  } else if (signingIn) {
    detail = balanceReading.status === "error" ? balance.failure : null;
    action = (
      <>
        <Button size="sm" variant="outline" disabled={terminalDisabled} onClick={onOpenTerminal}>
          <TerminalIcon className="size-4" />
          <T>Sign in with account</T>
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
            <T>Enter API key</T>
          </Button>
        ) : null}
      </>
    );
  } else if (state === "ready") {
    detail = (
      <>
        {balance.amount
          ? gt`Balance ${{ amount: balance.amount }}`
          : balance.failure
            ? null
            : gt`Checking…`}
        {balance.failure ? <span className="block">{balance.failure}</span> : null}
        {balance.tier === "out" ? (
          <span className="block">
            <T>Insufficient balance.</T>
          </span>
        ) : null}
      </>
    );
    action = (
      <span
        className={`inline-flex items-center gap-1.5 font-medium text-success-foreground ${bodyText}`}
      >
        <CheckIcon className="size-4" />
        <T context="agent status">Ready</T>
      </span>
    );
  } else if (state === "checking") {
    detail = gt`Checking…`;
  } else {
    detail = provider.unavailableReason ?? provider.message;
  }

  return (
    <div data-deepseek-welcome className="py-1">
      <div className="flex min-h-10 flex-wrap items-center gap-3">
        <ProviderInstanceIcon
          driverKind={provider.driver}
          displayName={name}
          className="size-5"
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
          <T>The API key field is missing. Sign in with your account or update Squad.</T>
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
                aria-label={apiKeyLabel}
                placeholder={apiKeyLabel}
                value={key}
                onValueChange={setKey}
                disabled={saving}
                required
              />
            </div>
            <Button type="submit" size="sm" disabled={!key.trim() || saving}>
              {saving ? gt`Saving…` : gt`Save`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost-muted"
              onClick={closeEditor}
              disabled={saving}
            >
              <T>Cancel</T>
            </Button>
          </div>
          {saveFailed ? (
            <p role="alert" className={`text-destructive ${bodyText}`}>
              <T>Could not save the DeepSeek API key. Try again.</T>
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
