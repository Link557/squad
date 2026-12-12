import { mascotDefinition, type ComposerMascot } from "./agents/registry";
import type { CrabGesture } from "./crabGestures";

export function nextMascotWord(mascot: ComposerMascot, previous?: string): string {
  const { words } = mascotDefinition(mascot);
  const pool = words.filter((word) => word !== previous);
  return pool[Math.floor(Math.random() * pool.length)] ?? words[0]!;
}

export function isMascotWord(mascot: ComposerMascot, word: string): boolean {
  return mascotDefinition(mascot).words.includes(word);
}

export function mascotWordText(
  mascot: ComposerMascot,
  word: string,
  language: "zh" | "en",
): string {
  return language === "en" ? word : (mascotDefinition(mascot).translations[word] ?? word);
}

export function mascotWordGesture(mascot: ComposerMascot, word: string): CrabGesture | undefined {
  return mascotDefinition(mascot).gestures?.[word];
}
