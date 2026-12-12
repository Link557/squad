/* oxlint-disable t3code/no-untranslated-copy -- Squad Chinese agent descriptions */
import {
  ClaudeSettings,
  CodexSettings,
  ProviderDriverKind,
  type EnvironmentId,
  type ExecutionEnvironmentPlatformOs,
  type ServerProvider,
  type ServerProviderBalance,
  type ServerSettings,
  type UsageProviderKind,
} from "@t3tools/contracts";
import { DEEPSEEK_INSTALL_COMMAND, DeepSeekSettings } from "@t3tools/provider-deepseek/settings";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import type { ComponentType, ReactNode } from "react";

import type { UsageMetric } from "../../components/usage/usageShortcuts";
import { isBrokenVersion, type welcomeAgentState } from "../../onboarding/welcomePage.logic";
import { DeepSeekWelcomeRow } from "../DeepSeekWelcomeRow";
import { QuotaAntigravity } from "../QuotaAntigravity";
import { QuotaCodex } from "../QuotaCodex";
import { QuotaCrab } from "../QuotaCrab";
import { QuotaDeepSeek } from "../QuotaDeepSeek";
import { ANTIGRAVITY_VOICE } from "../antigravityVoice";
import { CODEX_VOICE } from "../codexVoice";
import { CRAB_GESTURES, type CrabGesture } from "../crabGestures";
import { describeDeepSeekBalance, readDeepSeekBalance } from "../deepseekBalance";
import { DEEPSEEK_VOICE } from "../deepseekVoice";
import { quotaCodexLabel, quotaFireLabel } from "../quotaFire";
import { SPINNER_VERBS } from "../spinnerVerbs";
import { SPINNER_VERBS_ZH } from "../spinnerVerbsZh";
import type { UsageDensity } from "../usageLayout";
import { AntigravityMascotIcon, ClaudeMascotIcon, CodexMascotIcon } from "./MenuBarMascotIcons";
import {
  CloudSprite,
  CrabSprite,
  StarSprite,
  WhaleSprite,
  type MascotSpriteProps,
} from "./mascotSprites";

interface WindowQuota {
  readonly kind: "window";
  readonly Icon: ComponentType<{
    readonly fiveHour: number | null;
    readonly weekly: number | null;
  }>;
  readonly label: typeof quotaFireLabel;
  readonly unreported: string;
  readonly unreportedLabel?: string;
}

export type BalanceReading = {
  readonly checkedAt?: string | undefined;
} & (
  | { readonly status: "ready"; readonly balance: ServerProviderBalance }
  | { readonly status: "loading"; readonly balance?: undefined }
  | {
      readonly status: "notChecked";
      readonly balance?: undefined;
      readonly message?: string | undefined;
    }
  | {
      readonly status: "error";
      readonly balance?: ServerProviderBalance | undefined;
      readonly message?: string | undefined;
    }
);

export interface BalanceQuota {
  readonly kind: "balance";
  readonly read: (provider: ServerProvider) => BalanceReading;
  readonly describe: (
    reading: BalanceReading,
    density: UsageDensity,
  ) => {
    readonly color: string;
    readonly title: string;
    readonly updated: string | null;
    readonly failure: string | null;
    readonly breakdown: readonly string[];
    readonly label: string | null;
    readonly amount: string | null;
  };
  readonly Icon: ComponentType<{
    readonly hasBalance: boolean;
    readonly color: string;
  }>;
}

interface TerminalCommands {
  readonly install: (platform: ExecutionEnvironmentPlatformOs) => string;
  readonly login: (config: unknown, platform: ExecutionEnvironmentPlatformOs) => string;
}

export interface WelcomeRowProps {
  readonly environmentId: EnvironmentId;
  readonly provider: ServerProvider;
  readonly state: ReturnType<typeof welcomeAgentState>;
  readonly terminalDisabled: boolean;
  readonly onOpenTerminal: () => void;
  readonly fallbackAction?: ReactNode;
}

export interface AgentDefinition {
  readonly usageProvider: UsageProviderKind;
  readonly driver: ProviderDriverKind;
  readonly label: string;
  readonly quotaName?: string;
  readonly color: string;
  readonly menuBarColor?: string;
  readonly MenuBarIcon?: ComponentType;
  readonly quota: WindowQuota | BalanceQuota;
  readonly defaultUsageMetric?: UsageMetric;
  readonly emptyUsageHistory?: string;
  readonly mascot: {
    readonly Sprite: ComponentType<MascotSpriteProps>;
    readonly voiceColor: string;
    readonly words: readonly string[];
    readonly translations: Readonly<Partial<Record<string, string>>>;
    readonly gestures?: Readonly<Partial<Record<string, CrabGesture>>>;
    readonly keepsFaceDuringSwap?: boolean;
    readonly usesSuggestionMotion?: boolean;
  };
  readonly terminal?: TerminalCommands;
  readonly welcome?: {
    readonly Row: ComponentType<WelcomeRowProps>;
    readonly showWhenAvailable: boolean;
    readonly needsManagePermission: (props: Pick<WelcomeRowProps, "provider" | "state">) => boolean;
  };
}

const SAFE_SHELL_BINARY_PATTERN = /^[A-Za-z0-9_./:\\-]+$/;

function quoteProviderBinary(
  binaryPath: string,
  fallback: string,
  platform: ExecutionEnvironmentPlatformOs,
): string {
  if (
    SAFE_SHELL_BINARY_PATTERN.test(binaryPath) &&
    (platform === "windows" || !binaryPath.includes("\\"))
  ) {
    return binaryPath;
  }
  if (platform === "windows") return `& '${binaryPath.replaceAll("'", "''")}'`;
  if (platform === "darwin" || platform === "linux") {
    if (binaryPath.startsWith("~/") || binaryPath.startsWith("~\\")) {
      return `~/'${binaryPath.slice(2).replaceAll("'", `'"'"'`)}'`;
    }
    return `'${binaryPath.replaceAll("'", `'"'"'`)}'`;
  }
  return fallback;
}

function terminalCommands(
  install: TerminalCommands["install"],
  decode: (config: unknown) => Option.Option<{ readonly binaryPath: string }>,
  binary: string,
  loginArgs: string,
): TerminalCommands {
  return {
    install,
    login: (config, platform) => {
      const binaryPath = Option.map(decode(config ?? {}), (value) => value.binaryPath);
      return `${quoteProviderBinary(
        Option.getOrElse(binaryPath, () => binary),
        binary,
        platform,
      )} ${loginArgs}`;
    },
  };
}

export const AGENTS = {
  claude: {
    usageProvider: "claude",
    driver: ProviderDriverKind.make("claudeAgent"),
    label: "Claude Code",
    quotaName: "Claude",
    color: "#d97757",
    menuBarColor: "#c86c4e",
    MenuBarIcon: ClaudeMascotIcon,
    quota: {
      kind: "window",
      Icon: QuotaCrab,
      label: quotaFireLabel,
      unreported: "未报告额度",
      unreportedLabel: "使用情况",
    },
    mascot: {
      Sprite: CrabSprite,
      voiceColor: "var(--desk-claude-accent)",
      words: SPINNER_VERBS,
      translations: SPINNER_VERBS_ZH,
      gestures: CRAB_GESTURES,
    },
    terminal: terminalCommands(
      (platform) =>
        platform === "windows"
          ? "irm https://claude.ai/install.ps1 | iex"
          : "curl -fsSL https://claude.ai/install.sh | bash",
      Schema.decodeUnknownOption(ClaudeSettings),
      "claude",
      "auth login",
    ),
  },
  codex: {
    usageProvider: "codex",
    driver: ProviderDriverKind.make("codex"),
    label: "Codex",
    color: "var(--contrast-foreground)",
    menuBarColor: "color-mix(in oklab, var(--foreground) 55%, var(--muted-foreground))",
    MenuBarIcon: CodexMascotIcon,
    quota: { kind: "window", Icon: QuotaCodex, label: quotaCodexLabel, unreported: "未报告" },
    mascot: {
      Sprite: CloudSprite,
      voiceColor: "var(--desk-codex-accent)",
      words: Object.keys(CODEX_VOICE),
      translations: CODEX_VOICE,
    },
    terminal: terminalCommands(
      (platform) =>
        platform === "windows"
          ? "irm https://chatgpt.com/codex/install.ps1 | iex"
          : "curl -fsSL https://chatgpt.com/codex/install.sh | sh",
      Schema.decodeUnknownOption(CodexSettings),
      "codex",
      "login",
    ),
  },
  antigravity: {
    usageProvider: "antigravity",
    driver: ProviderDriverKind.make("antigravity"),
    label: "Antigravity",
    color: "#8c7bd1",
    menuBarColor: "#6d63b8",
    MenuBarIcon: AntigravityMascotIcon,
    quota: { kind: "window", Icon: QuotaAntigravity, label: quotaCodexLabel, unreported: "未报告" },
    mascot: {
      Sprite: StarSprite,
      voiceColor: "var(--desk-antigravity-accent)",
      words: Object.keys(ANTIGRAVITY_VOICE),
      translations: ANTIGRAVITY_VOICE,
    },
  },
  deepseek: {
    usageProvider: "deepseek",
    driver: ProviderDriverKind.make("deepseek"),
    label: "DeepSeek",
    color: "var(--desk-deepseek-accent)",
    quota: {
      kind: "balance",
      read: readDeepSeekBalance,
      describe: describeDeepSeekBalance,
      Icon: QuotaDeepSeek,
    },
    defaultUsageMetric: "limits",
    emptyUsageHistory: "所选时段内还没有 DeepSeek 的用量记录。",
    mascot: {
      Sprite: WhaleSprite,
      voiceColor: "var(--desk-deepseek-accent)",
      words: Object.keys(DEEPSEEK_VOICE),
      translations: DEEPSEEK_VOICE,
      keepsFaceDuringSwap: true,
      usesSuggestionMotion: false,
    },
    terminal: terminalCommands(
      () => DEEPSEEK_INSTALL_COMMAND,
      Schema.decodeUnknownOption(DeepSeekSettings),
      "dsh",
      "--profile web",
    ),
    welcome: {
      Row: DeepSeekWelcomeRow,
      showWhenAvailable: true,
      needsManagePermission: ({ provider, state }) =>
        state === "signIn" && !isBrokenVersion(provider),
    },
  },
} satisfies Readonly<Record<string, AgentDefinition>>;

export type ComposerMascot = keyof typeof AGENTS;

export const AGENT_DEFINITIONS: readonly (AgentDefinition & {
  readonly mascotId: ComposerMascot;
})[] = (Object.keys(AGENTS) as ComposerMascot[]).map((mascotId) => ({
  ...AGENTS[mascotId],
  mascotId,
}));
const agentsByDriver = new Map<string, (typeof AGENT_DEFINITIONS)[number]>(
  AGENT_DEFINITIONS.map((agent) => [agent.driver, agent]),
);
const agentsByUsageProvider = new Map<string, AgentDefinition>(
  AGENT_DEFINITIONS.map((agent) => [agent.usageProvider, agent]),
);

export function agentForDriver(driver: string | undefined) {
  return driver === undefined ? undefined : agentsByDriver.get(driver);
}

export function agentForUsageProvider(provider: string | undefined) {
  return provider === undefined ? undefined : agentsByUsageProvider.get(provider);
}

export function mascotDefinition(mascot: ComposerMascot): AgentDefinition["mascot"] {
  return AGENTS[mascot].mascot;
}

export function resolveOnboardingProviderInstallCommand(
  driver: string,
  platform: ExecutionEnvironmentPlatformOs,
): string | undefined {
  return agentForDriver(driver)?.terminal?.install(platform);
}

export function resolveOnboardingProviderLoginCommand(
  provider: ServerProvider,
  settings: ServerSettings,
  platform: ExecutionEnvironmentPlatformOs,
): string | undefined {
  return agentForDriver(provider.driver)?.terminal?.login(
    settings.providerInstances[provider.instanceId]?.config,
    platform,
  );
}
