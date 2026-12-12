/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese settings copy */
import { useAtomValue } from "@effect/atom-react";

import { ProviderInstanceIcon } from "../components/chat/ProviderInstanceIcon";
import { SettingsRow } from "../components/settings/settingsLayout";
import { Checkbox } from "../components/ui/checkbox";
import { Switch } from "../components/ui/switch";
import { primaryServerConfigAtom } from "../state/server";
import { selectUsageRows } from "./agents/usageRows";
import {
  isUsageAgentShown,
  setUsageAgentShown,
  setUsageStackEnabled,
  useUsageVisibility,
} from "./usageVisibility";

/**
 * Settings → Sidebar: a switch for the quota stack in the sidebar footer and, while it is on,
 * one row per connected agent to show or hide its quota. Controls sit on the right.
 */
export function UsageVisibilitySettings() {
  const config = useAtomValue(primaryServerConfigAtom);
  const visibility = useUsageVisibility();
  const { status, rows } = selectUsageRows(config);
  return (
    <SettingsRow
      title="侧栏额度"
      bodyText
      description="在侧栏左下角显示各个 Agent 的剩余额度。打开后，可以在下面逐个选择要显示哪些 Agent。"
      control={
        <Switch
          checked={visibility.enabled}
          onCheckedChange={(checked) => setUsageStackEnabled(Boolean(checked))}
          aria-label="侧栏额度"
        />
      }
    >
      {visibility.enabled ? (
        <div data-usage-agent-list className="mt-2 pb-2">
          {status === "loading" ? (
            <p
              role="status"
              className="py-2 text-(length:--desk-body-size) leading-(--desk-body-leading) text-muted-foreground"
            >
              读取中…
            </p>
          ) : rows.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              还没有接入任何 Agent。接入以后会出现在这里，默认显示。
            </p>
          ) : (
            rows.map(({ agent }) => {
              const shown = isUsageAgentShown(visibility, agent.driver);
              return (
                <label
                  key={agent.driver}
                  data-usage-agent={agent.driver}
                  className="-mx-2 flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-accent"
                >
                  <ProviderInstanceIcon
                    driverKind={agent.driver}
                    displayName={agent.label}
                    size="compact"
                    showBadge={false}
                  />
                  <span className="min-w-0 flex-1 text-sm text-foreground">{agent.label}</span>
                  <Checkbox
                    checked={shown}
                    onCheckedChange={(checked) =>
                      setUsageAgentShown(agent.driver, Boolean(checked))
                    }
                    aria-label={`在侧栏显示 ${agent.label} 的额度`}
                  />
                </label>
              );
            })
          )}
        </div>
      ) : null}
    </SettingsRow>
  );
}
