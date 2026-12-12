import {
  DESK_SKILL_NAME_MAX_LENGTH,
  DESK_SKILL_NAME_PATTERN,
  type DeskSkillsLocationsResult,
  type ProviderInstanceId,
  type ServerProvider,
  type ServerProviderSkill,
} from "@t3tools/contracts";
import { resolveProviderSkillSourceKind } from "@t3tools/client-runtime/providerSkills";

export type DeskSkillCategory = "all" | "global" | "project" | "plugin" | "system";
export type DeskSkillBadgeKind = Exclude<DeskSkillCategory, "all">;

export function providersWithDeskSkills<T extends Pick<ServerProvider, "instanceId">>(
  providers: ReadonlyArray<T>,
  locations: ReadonlyMap<ProviderInstanceId, Pick<DeskSkillsLocationsResult, "supported">>,
): ReadonlyArray<T> {
  return providers.filter((provider) => locations.get(provider.instanceId)?.supported);
}

export function classifyDeskSkill(
  skill: Pick<ServerProviderSkill, "name" | "path" | "scope">,
): DeskSkillBadgeKind {
  if (skill.name.includes(":")) {
    return "plugin";
  }
  const sourceKind = resolveProviderSkillSourceKind(skill);
  switch (sourceKind) {
    case "app":
      return "plugin";
    case "system":
      return "system";
    case "project":
    case "repo":
      return "project";
    case "personal":
    case "other":
      return "global";
  }
}

export function deskSkillBadgeLabel(kind: DeskSkillBadgeKind): string {
  switch (kind) {
    case "global":
      return "全局";
    case "project":
      return "项目";
    case "plugin":
      return "插件";
    case "system":
      return "系统";
  }
}

export function filterDeskSkills(input: {
  readonly skills: ReadonlyArray<ServerProviderSkill>;
  readonly globalOnly: boolean;
  readonly category: DeskSkillCategory;
  readonly query: string;
}): ReadonlyArray<ServerProviderSkill> {
  const normalizedQuery = input.query.trim().toLowerCase();
  return input.skills.filter((skill) => {
    const kind = classifyDeskSkill(skill);
    if (input.globalOnly && kind === "project") {
      return false;
    }
    if (input.category !== "all" && kind !== input.category) {
      return false;
    }
    if (normalizedQuery.length === 0) {
      return true;
    }
    const haystack = [
      skill.name,
      skill.displayName ?? "",
      skill.description ?? "",
      skill.shortDescription ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function countVisibleDeskSkills(
  skills: ReadonlyArray<ServerProviderSkill>,
  globalOnly: boolean,
): number {
  if (!globalOnly) return skills.length;
  return skills.filter((skill) => classifyDeskSkill(skill) !== "project").length;
}

/** Squad composer recognizes `$name ` for every provider and converts it per driver on dispatch. */
export function buildSkillComposerPrompt(skillName: string): string {
  return `$${skillName.trim()} `;
}

export function stripSkillFrontmatter(contents: string): string {
  const normalized = contents.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return contents;
  }
  const closingIndex = normalized.indexOf("\n---", 4);
  if (closingIndex === -1) {
    return contents;
  }
  const afterClosing = normalized.slice(closingIndex + 4);
  if (afterClosing.length > 0 && afterClosing[0] !== "\n") {
    return contents;
  }
  return afterClosing.replace(/^\n+/, "");
}

export function validateDeskSkillName(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > DESK_SKILL_NAME_MAX_LENGTH || !DESK_SKILL_NAME_PATTERN.test(trimmed)) {
    return "只能用小写字母、数字和连字符，最多 64 个字符。";
  }
  return null;
}
