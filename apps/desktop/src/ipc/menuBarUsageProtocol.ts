import type { DesktopBridge } from "@t3tools/contracts";

import * as IpcChannels from "./channels.ts";

export const MENU_BAR_USAGE_PRELOAD_ARGUMENT = "--t3code-menu-bar-usage";
export const MENU_BAR_USAGE_DARK_ARGUMENT = "--t3code-menu-bar-usage-dark";
export const MENU_BAR_USAGE_APPEARANCE_CHANNEL = "desktop:menu-bar-usage-appearance";

export const menuBarUsageIpcMethods = {
  getAppBranding: IpcChannels.GET_APP_BRANDING_CHANNEL,
  getRelayTelemetryEnabled: IpcChannels.GET_RELAY_TELEMETRY_ENABLED_CHANNEL,
  getDatabaseMigrationProgress: IpcChannels.GET_DATABASE_MIGRATION_PROGRESS_CHANNEL,
  getSystemLocale: IpcChannels.GET_SYSTEM_LOCALE_CHANNEL,
  getPreferredSystemLanguages: IpcChannels.GET_PREFERRED_SYSTEM_LANGUAGES_CHANNEL,
  getLocalEnvironmentBootstraps: IpcChannels.GET_LOCAL_ENVIRONMENT_BOOTSTRAPS_CHANNEL,
  getLocalEnvironmentEnabled: IpcChannels.GET_LOCAL_ENVIRONMENT_ENABLED_CHANNEL,
  getLocalEnvironmentBearerToken: IpcChannels.GET_LOCAL_ENVIRONMENT_BEARER_TOKEN_CHANNEL,
  getClientSettings: IpcChannels.GET_CLIENT_SETTINGS_CHANNEL,
  getConnectionCatalog: IpcChannels.GET_CONNECTION_CATALOG_CHANNEL,
  openUsagePage: IpcChannels.OPEN_USAGE_PAGE_CHANNEL,
} as const satisfies Partial<Record<keyof DesktopBridge, string>>;
