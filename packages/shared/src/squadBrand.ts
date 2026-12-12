export const SQUAD_APP_NAME = "Squad";

// Product copy may also contain actionable links, package names and environment variables.
const PRESERVED_TOKEN = /((?:https?|t3code|squad):\/\/\S+|@t3tools\/\S+)/gi;
const PRODUCT_NAME = /(?<![\w/])T3\s*Code(?![\w/])(?:\s*\((?:Beta|Nightly|Dev)\))?/gi;

export function brandSquadCopy(text: string): string {
  if (!/t3\s*code/i.test(text)) return text;
  return text
    .split(PRESERVED_TOKEN)
    .map((part, i) => (i % 2 ? part : part.replace(PRODUCT_NAME, SQUAD_APP_NAME)))
    .join("");
}
