const PRESERVED_TOKEN_PATTERN = /(https?:\/\/\S+|t3code:\/\/\S+|@t3tools\/\S+)/gi;

/**
 * Rewrites user-facing "T3 Code" / "T3Code" brand strings to "Squad" while
 * preserving URLs, protocol schemes, and internal package identifiers.
 */
export function brandSquadCopy(text: string): string {
  if (!/t3\s*code/i.test(text)) return text;
  return text
    .split(PRESERVED_TOKEN_PATTERN)
    .map((segment, index) => {
      if (index % 2 === 1) return segment;
      return segment
        .replace(/T3\s+Code\s*\((?:Beta|Nightly|Dev)\)/gi, "Squad")
        .replace(/T3\s+Code/gi, "Squad")
        .replace(/T3Code/gi, "Squad");
    })
    .join("");
}

function rewriteTranslationValue(value: unknown): unknown {
  if (typeof value === "string") return brandSquadCopy(value);
  if (Array.isArray(value)) return value.map(rewriteTranslationValue);
  if (value !== null && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = rewriteTranslationValue(entry);
    }
    return next;
  }
  return value;
}

export function brandSquadTranslations(catalog: unknown): unknown {
  return rewriteTranslationValue(catalog);
}
