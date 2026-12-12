import { msg, type M } from "gt-react";
import type { RunId } from "@t3tools/contracts";

import type { useQuietThreadVisibleTurnItems } from "../state/entities";

type ChatState = "idle" | "running" | "awaiting" | "error";
type ChatActivity = {
  phase: "working" | "thinking" | "responding" | "tool" | "stopping";
  toolName?: string;
};
export type ThreadCrabActivity = { state: ChatState; activity?: ChatActivity };

export function threadCrabActivity(input: {
  working: boolean;
  thinkingWithoutItem: boolean;
  awaiting: boolean;
  failed: boolean;
  runId: RunId | null | undefined;
  items: ReturnType<typeof useQuietThreadVisibleTurnItems>;
}): ThreadCrabActivity {
  if (input.awaiting) return { state: "awaiting" };
  if (!input.working) return { state: input.failed ? "error" : "idle" };

  const item = input.items.findLast(
    ({ item }) =>
      input.runId != null &&
      item.runId === input.runId &&
      (item.status === "running" || item.status === "pending") &&
      (item.type === "run_interrupt_request" ||
        item.type === "reasoning" ||
        item.type === "assistant_message" ||
        item.type === "command_execution" ||
        item.type === "file_change" ||
        item.type === "file_search" ||
        item.type === "subagent" ||
        item.type === "dynamic_tool"),
  )?.item;

  switch (item?.type) {
    case "run_interrupt_request":
      return { state: "running", activity: { phase: "stopping" } };
    case "reasoning":
      return { state: "running", activity: { phase: "thinking" } };
    case "assistant_message":
      return { state: "running", activity: { phase: "responding" } };
    case "command_execution":
      return { state: "running", activity: { phase: "tool", toolName: "Bash" } };
    case "file_change":
      return { state: "running", activity: { phase: "tool", toolName: "Edit" } };
    case "file_search":
      return { state: "running", activity: { phase: "tool", toolName: "Grep" } };
    case "subagent":
      return { state: "running", activity: { phase: "tool", toolName: "Agent" } };
    case "dynamic_tool":
      return {
        state: "running",
        activity: { phase: "tool", ...(item.toolName ? { toolName: item.toolName } : {}) },
      };
    default:
      return {
        state: "running",
        activity: { phase: input.thinkingWithoutItem ? "thinking" : "working" },
      };
  }
}

export type CrabPose =
  | "idle"
  | "look"
  | "sleep"
  | "thinking"
  | "writing"
  | "working"
  | "waiting"
  | "error";
export interface CrabActivity {
  pose: CrabPose;
  label: string;
  rotating: boolean;
}

/** Only actual session events determine the work pose; verbs are decorative. */
export function crabActivity(
  state: ChatState,
  activity: ChatActivity | undefined,
  m: M,
): CrabActivity {
  if (state === "error") return { pose: "error", label: m(msg("Error")), rotating: false };
  if (activity?.phase === "stopping" && state !== "idle")
    return { pose: "waiting", label: m(msg("Stopping…")), rotating: false };
  if (state === "awaiting")
    return { pose: "waiting", label: m(msg("Waiting for you")), rotating: false };
  if (state !== "running") return { pose: "idle", label: "", rotating: false };
  if (activity?.phase === "thinking")
    return { pose: "thinking", label: m(msg("Thinking")), rotating: true };
  if (activity?.phase === "responding")
    return { pose: "writing", label: m(msg("Responding")), rotating: true };
  if (activity?.phase === "tool") {
    const name = activity.toolName;
    if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(name ?? ""))
      return { pose: "writing", label: m(msg("Writing")), rotating: true };
    if (name === "Read") return { pose: "look", label: m(msg("Reading")), rotating: true };
    if (name === "Glob" || name === "Grep")
      return { pose: "look", label: m(msg("Searching")), rotating: true };
    if (name === "Bash")
      return { pose: "working", label: m(msg("Running command")), rotating: true };
    if (name === "Agent" || name === "Task")
      return { pose: "working", label: m(msg("Delegating")), rotating: true };
  }
  return { pose: "working", label: m(msg("Working")), rotating: true };
}
