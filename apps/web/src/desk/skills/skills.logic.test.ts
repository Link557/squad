import { ProviderInstanceId, type ServerProviderSkill } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  buildSkillComposerPrompt,
  classifyDeskSkill,
  countVisibleDeskSkills,
  filterDeskSkills,
  providersWithDeskSkills,
  stripSkillFrontmatter,
  validateDeskSkillName,
} from "./skills.logic";

function makeSkill(
  overrides: Partial<ServerProviderSkill> & { readonly name: string; readonly path: string },
): ServerProviderSkill {
  return {
    enabled: true,
    ...overrides,
  };
}

describe("skills.logic", () => {
  it("includes a provider instance reporting support even if its driver was not allowlisted", () => {
    const otherDriver = { instanceId: ProviderInstanceId.make("deepseek"), driver: "deepseek" };
    const codex = { instanceId: ProviderInstanceId.make("codex"), driver: "codex" };
    const locations = new Map([
      [otherDriver.instanceId, { supported: true }],
      [codex.instanceId, { supported: false }],
    ]);
    expect(providersWithDeskSkills([codex, otherDriver], locations)).toEqual([otherDriver]);
  });

  it("classifies global, project, plugin, and system skills accurately", () => {
    expect(
      classifyDeskSkill(
        makeSkill({
          name: "ego-browser",
          path: "/Users/me/.claude/skills/ego-browser/SKILL.md",
          scope: "user",
        }),
      ),
    ).toBe("global");
    expect(
      classifyDeskSkill(
        makeSkill({
          name: "release-check",
          path: "/repo/.claude/skills/release-check/SKILL.md",
          scope: "project",
        }),
      ),
    ).toBe("project");
    expect(
      classifyDeskSkill(
        makeSkill({
          name: "hud:status",
          path: "/Users/me/.claude/plugins/cache/hud/SKILL.md",
          scope: "user",
        }),
      ),
    ).toBe("plugin");
    expect(
      classifyDeskSkill(
        makeSkill({
          name: "codex-plugin-skill",
          path: "/Users/me/.codex/plugins/cache/x/SKILL.md",
          scope: "user",
        }),
      ),
    ).toBe("plugin");
    expect(
      classifyDeskSkill(
        makeSkill({
          name: "skill-creator",
          path: "/Users/me/.codex/skills/.system/skill-creator/SKILL.md",
          scope: "system",
        }),
      ),
    ).toBe("system");
  });

  it("filters out project/repo skills when globalOnly is true", () => {
    const skills = [
      makeSkill({
        name: "global-one",
        path: "/Users/me/.codex/skills/global-one/SKILL.md",
        scope: "user",
      }),
      makeSkill({
        name: "repo-one",
        path: "/server/.agents/skills/repo-one/SKILL.md",
        scope: "repo",
      }),
      makeSkill({
        name: "proj-one",
        path: "/server/.claude/skills/proj-one/SKILL.md",
        scope: "project",
      }),
    ];

    expect(countVisibleDeskSkills(skills, true)).toBe(1);
    expect(countVisibleDeskSkills(skills, false)).toBe(3);

    expect(
      filterDeskSkills({ skills, globalOnly: true, category: "all", query: "" }).map((s) => s.name),
    ).toEqual(["global-one"]);
    expect(
      filterDeskSkills({ skills, globalOnly: false, category: "project", query: "" }).map(
        (s) => s.name,
      ),
    ).toEqual(["repo-one", "proj-one"]);
  });

  it("formats composer prefill as $name with trailing space", () => {
    expect(buildSkillComposerPrompt("ego-browser")).toBe("$ego-browser ");
    expect(buildSkillComposerPrompt("hud:status")).toBe("$hud:status ");
  });

  it("strips YAML frontmatter before Markdown rendering", () => {
    const raw = "---\nname: demo\ndescription: Test skill\n---\n\n# Heading\n\nBody text.\n";
    expect(stripSkillFrontmatter(raw)).toBe("# Heading\n\nBody text.\n");
    expect(stripSkillFrontmatter("# Plain markdown")).toBe("# Plain markdown");
  });

  it("validates skill names against lowercase kebab-case rules", () => {
    expect(validateDeskSkillName("")).toBeNull();
    expect(validateDeskSkillName("release-check-2")).toBeNull();
    expect(validateDeskSkillName("BadName")).not.toBeNull();
    expect(validateDeskSkillName("../escape")).not.toBeNull();
    expect(validateDeskSkillName("a".repeat(65))).not.toBeNull();
  });
});
