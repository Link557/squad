import { describe, expect, it } from "vite-plus/test";

import { ANTIGRAVITY_VOICE } from "./antigravityVoice";
import { CODEX_VOICE } from "./codexVoice";
import { DEEPSEEK_VOICE } from "./deepseekVoice";
import { isMascotWord, mascotWordGesture, mascotWordText, nextMascotWord } from "./mascotVoice";
import { SPINNER_VERBS } from "./spinnerVerbs";
import { resolveCrabLabelRoom, resolveCrabLabelSide } from "./useCrabDrag";

describe("mascot voices", () => {
  it("keeps each mascot on its own word list", () => {
    const voices = {
      claude: SPINNER_VERBS,
      codex: Object.keys(CODEX_VOICE),
      antigravity: Object.keys(ANTIGRAVITY_VOICE),
      deepseek: Object.keys(DEEPSEEK_VOICE),
    };
    const all = Object.values(voices).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const mascot of ["claude", "codex", "antigravity", "deepseek"] as const) {
      for (let i = 0; i < 50; i += 1) {
        expect(voices[mascot]).toContain(nextMascotWord(mascot));
        expect(isMascotWord(mascot, nextMascotWord(mascot))).toBe(true);
      }
    }
  });

  it("never names a brand in any list", () => {
    const all = [
      ...SPINNER_VERBS,
      ...Object.keys(CODEX_VOICE),
      ...Object.values(CODEX_VOICE),
      ...Object.keys(ANTIGRAVITY_VOICE),
      ...Object.values(ANTIGRAVITY_VOICE),
      ...Object.keys(DEEPSEEK_VOICE),
      ...Object.values(DEEPSEEK_VOICE),
      ...SPINNER_VERBS.map((word) => mascotWordText("claude", word, "zh")),
    ];
    expect(
      all.filter((text) =>
        /claude|anthropic|codex|openai|gemini|antigravity|google|deepseek/i.test(text),
      ),
    ).toEqual([]);
  });

  it("does not repeat the previous word", () => {
    for (const mascot of ["claude", "codex", "antigravity", "deepseek"] as const) {
      let previous = nextMascotWord(mascot);
      for (let i = 0; i < 50; i += 1) {
        const next = nextMascotWord(mascot, previous);
        expect(next).not.toBe(previous);
        previous = next;
      }
    }
  });

  it("translates all 48 DeepSeek lines without crab props", () => {
    expect(Object.keys(DEEPSEEK_VOICE)).toHaveLength(48);
    for (const [word, translated] of Object.entries(DEEPSEEK_VOICE)) {
      expect(mascotWordText("deepseek", word, "zh")).toBe(translated);
      expect(mascotWordText("deepseek", word, "en")).toBe(word);
      expect(mascotWordGesture("deepseek", word)).toBeUndefined();
    }
  });

  it("translates Codex and Antigravity words and gives them no crab props", () => {
    expect(mascotWordText("codex", "Diffing", "zh")).toBe("对一下差异");
    expect(mascotWordText("codex", "Diffing", "en")).toBe("Diffing");
    expect(mascotWordGesture("codex", "Diffing")).toBeUndefined();
    expect(mascotWordText("antigravity", "Turning off gravity", "zh")).toBe("先把重力关掉");
    expect(mascotWordText("antigravity", "Turning off gravity", "en")).toBe("Turning off gravity");
    expect(mascotWordGesture("antigravity", "Turning off gravity")).toBeUndefined();
    expect(mascotWordGesture("claude", "Brewing")).toBeDefined();
  });
});

describe("speech side", () => {
  it("speaks to the right on the left half and to the left on the right half", () => {
    expect(resolveCrabLabelSide(0, 600, "right")).toBe("right");
    expect(resolveCrabLabelSide(600, 600, "right")).toBe("left");
    expect(resolveCrabLabelSide(0, 600, "left")).toBe("right");
  });

  it("holds its side near the middle so it does not flicker while dragging", () => {
    expect(resolveCrabLabelSide(305, 600, "right")).toBe("right");
    expect(resolveCrabLabelSide(295, 600, "left")).toBe("left");
    expect(resolveCrabLabelSide(320, 600, "right")).toBe("left");
    expect(resolveCrabLabelSide(280, 600, "left")).toBe("right");
  });

  it("sizes the speech to the room on its side", () => {
    expect(resolveCrabLabelRoom(100, 600, "right")).toBe(494);
    expect(resolveCrabLabelRoom(500, 600, "left")).toBe(494);
    expect(resolveCrabLabelRoom(2, 600, "left")).toBe(0);
  });
});
