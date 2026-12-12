import { createFileRoute } from "@tanstack/react-router";

import { SkillsPage } from "../desk/skills/SkillsPage";

export interface SkillsRouteSearch {
  readonly agent?: string;
}

function validateSkillsSearch(raw: Record<string, unknown>): SkillsRouteSearch {
  const agent =
    typeof raw.agent === "string" && raw.agent.trim().length > 0 ? raw.agent.trim() : undefined;
  return agent !== undefined ? { agent } : {};
}

function SkillsRoute() {
  const search = Route.useSearch();
  return <SkillsPage search={search} />;
}

export const Route = createFileRoute("/_chat/skills")({
  validateSearch: validateSkillsSearch,
  component: SkillsRoute,
});
