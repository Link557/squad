import { brandSquadCopy } from "@t3tools/shared/squadBrand";

export function brandSquadTranslations(value: unknown): unknown {
  if (typeof value === "string") return brandSquadCopy(value);
  if (Array.isArray(value)) return value.map(brandSquadTranslations);
  if (value !== null && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = brandSquadTranslations(entry);
    }
    return next;
  }
  return value;
}
