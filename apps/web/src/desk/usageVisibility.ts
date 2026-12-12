// Which agents' quotas the sidebar shows. A master switch hides the whole stack; under it,
// each agent can be unticked. Agents are listed by what is hidden, so a newly connected agent
// shows by default. Saved on this device, next to the stack's layout.
import { useSyncExternalStore } from "react";

const VISIBILITY_STORAGE_KEY = "squad:usage-visibility";

export interface UsageVisibility {
  readonly enabled: boolean;
  readonly hidden: ReadonlyArray<string>;
}

const DEFAULT_VISIBILITY: UsageVisibility = { enabled: true, hidden: [] };

export function parseUsageVisibility(raw: unknown): UsageVisibility {
  if (typeof raw !== "object" || raw === null) return DEFAULT_VISIBILITY;
  const value = raw as { enabled?: unknown; hidden?: unknown };
  return {
    enabled: typeof value.enabled === "boolean" ? value.enabled : true,
    hidden: Array.isArray(value.hidden)
      ? [...new Set(value.hidden.filter((agent): agent is string => typeof agent === "string"))]
      : [],
  };
}

export function withUsageAgentShown(
  visibility: UsageVisibility,
  agent: string,
  shown: boolean,
): UsageVisibility {
  const hidden = visibility.hidden.filter((item) => item !== agent);
  return { ...visibility, hidden: shown ? hidden : [...hidden, agent] };
}

export function isUsageAgentShown(visibility: UsageVisibility, agent: string): boolean {
  return visibility.enabled && !visibility.hidden.includes(agent);
}

let snapshot: UsageVisibility | null = null;
const listeners = new Set<() => void>();

function read(): UsageVisibility {
  if (snapshot) return snapshot;
  try {
    snapshot = parseUsageVisibility(
      JSON.parse(window.localStorage.getItem(VISIBILITY_STORAGE_KEY) ?? "null"),
    );
  } catch {
    snapshot = DEFAULT_VISIBILITY;
  }
  return snapshot;
}

function write(next: UsageVisibility): void {
  snapshot = next;
  try {
    window.localStorage.setItem(VISIBILITY_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another window of the app changing it.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== VISIBILITY_STORAGE_KEY) return;
    snapshot = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useUsageVisibility(): UsageVisibility {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_VISIBILITY);
}

export function setUsageStackEnabled(enabled: boolean): void {
  write({ ...read(), enabled });
}

export function setUsageAgentShown(agent: string, shown: boolean): void {
  write(withUsageAgentShown(read(), agent, shown));
}
