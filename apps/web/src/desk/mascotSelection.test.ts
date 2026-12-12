import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  resolveComposerMascot,
  resolveComposerMascotTraits,
  resolveSubagentMascot,
} from "./mascotSelection";

describe("resolveComposerMascot", () => {
  it("maps dedicated drivers to their mascots and defaults others to Claude", () => {
    expect(resolveComposerMascot("codex")).toBe("codex");
    expect(resolveComposerMascot("claudeAgent")).toBe("claude");
    expect(resolveComposerMascot("antigravity")).toBe("antigravity");
    expect(resolveComposerMascot("deepseek")).toBe("deepseek");
    expect(resolveComposerMascot(undefined)).toBe("claude");
  });
});

describe("resolveSubagentMascot", () => {
  const childId = ProviderInstanceId.make("team-a");
  const eventId = ProviderInstanceId.make("team-b");
  const unknownId = ProviderInstanceId.make("codex-custom-instance");
  const providers = [
    { instanceId: childId, driver: ProviderDriverKind.make("deepseek") },
    { instanceId: eventId, driver: ProviderDriverKind.make("antigravity") },
  ];

  it("prefers the child thread instance, then resolves the event instance if the child is stale", () => {
    const input = { providers, providerInstanceId: eventId, fallbackDriver: "codex" };
    expect(
      resolveSubagentMascot({
        ...input,
        childThread: {
          providerInstanceId: childId,
          modelSelection: { instanceId: eventId, model: "auto" },
          runtime: null,
        },
      }),
    ).toBe("deepseek");
    expect(
      resolveSubagentMascot({
        ...input,
        childThread: {
          providerInstanceId: unknownId,
          modelSelection: { instanceId: unknownId, model: "auto" },
          runtime: null,
        },
      }),
    ).toBe("antigravity");
  });

  it("takes the event driver over a familiar substring in a missing instance ID", () => {
    const input = { providers, providerInstanceId: unknownId };
    expect(resolveSubagentMascot({ ...input, fallbackDriver: "deepseek" })).toBe("deepseek");
    expect(resolveSubagentMascot(input)).toBe("claude");
  });
});

describe("resolveComposerMascotTraits", () => {
  it("activates rainbow for Opus 5.5 ultracode toggle and ultra/ultrathink effort", () => {
    expect(
      resolveComposerMascotTraits({
        modelOptions: [{ id: "ultracode", value: true }],
      }),
    ).toEqual({ rainbow: true, fast: false });

    expect(
      resolveComposerMascotTraits({
        modelOptions: [{ id: "effort", value: "ultrathink" }],
      }),
    ).toEqual({ rainbow: true, fast: false });

    expect(
      resolveComposerMascotTraits({
        modelOptions: [{ id: "reasoningEffort", value: "ultra" }],
      }),
    ).toEqual({ rainbow: true, fast: false });

    expect(resolveComposerMascotTraits({ promptEffort: "ultrathink" })).toEqual({
      rainbow: true,
      fast: false,
    });
  });

  it("activates fast for Claude fastMode and Codex priority serviceTier", () => {
    expect(
      resolveComposerMascotTraits({
        modelOptions: [{ id: "fastMode", value: true }],
      }),
    ).toEqual({ rainbow: false, fast: true });

    expect(
      resolveComposerMascotTraits({
        modelOptions: [{ id: "serviceTier", value: "priority" }],
      }),
    ).toEqual({ rainbow: false, fast: true });
  });

  it("stays off when options are disabled or standard", () => {
    expect(
      resolveComposerMascotTraits({
        modelOptions: [
          { id: "ultracode", value: false },
          { id: "fastMode", value: false },
          { id: "effort", value: "high" },
          { id: "serviceTier", value: "default" },
        ],
      }),
    ).toEqual({ rainbow: false, fast: false });
  });
});
