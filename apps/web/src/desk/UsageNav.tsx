/* oxlint-disable shadcn/no-unknown-classes, t3code/no-untranslated-copy -- custom desk-usage-* classes defined in ./theme.css and Squad Chinese quota copy */
import { useAtomValue } from "@effect/atom-react";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";

import { useSidebar } from "../components/ui/sidebar";
import { primaryServerConfigAtom } from "../state/server";
import { AgentQuotaBlock } from "./agents/AgentQuotaBlock";
import { selectUsageRows } from "./agents/usageRows";
import {
  mergeUsageRow,
  normalizeUsageLayout,
  readUsageLayout,
  usageDensityFor,
  canMergeUsageInto,
  writeUsageLayout,
  type UsageLayout,
} from "./usageLayout";
import { useUsageDrag } from "./useUsageDrag";
import { isUsageAgentShown, useUsageVisibility } from "./usageVisibility";

/**
 * The quota stack in the sidebar footer. Each agent is a block the user can drag: between
 * rows to reorder, or onto a row (rest a moment) to share it. Up to four blocks share a row,
 * each showing less as the row fills: name and status alone, then icon and quota, then icon
 * and the share that runs out first, then the icon by itself.
 */
export function UsageNav() {
  const config = useAtomValue(primaryServerConfigAtom);
  const { isMobile, setOpenMobile } = useSidebar();
  const selection = selectUsageRows(config);
  const visibility = useUsageVisibility();
  const shownBlocks = selection.rows.filter(({ agent }) =>
    isUsageAgentShown(visibility, agent.driver),
  );
  const visibleAgents = new Set<string>(shownBlocks.map(({ agent }) => agent.driver));
  const blockByAgent = new Map<string, (typeof shownBlocks)[number]>(
    shownBlocks.map((row) => [row.agent.driver, row]),
  );

  const [savedLayout, setSavedLayout] = useState<unknown>(readUsageLayout);
  const layout = normalizeUsageLayout(
    savedLayout,
    selection.rows.map(({ agent }) => agent.driver),
  );
  const stackRef = useRef<HTMLDivElement>(null);
  const { drag, ghostRef, handlers } = useUsageDrag({
    layout,
    visibleAgents,
    stackRef,
    onChange: (next: UsageLayout) => {
      setSavedLayout(next);
      writeUsageLayout(next);
    },
  });

  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  // While a merge is armed, the target row already shows the block where it would land.
  const armedMerge =
    drag?.armed &&
    drag.target?.kind === "merge" &&
    canMergeUsageInto(layout, drag.agent, drag.target.row)
      ? drag.target
      : null;
  const shownRows = layout.flatMap((row, index) => {
    const source = row.filter((agent) => visibleAgents.has(agent));
    if (source.length === 0) return [];
    const agents =
      drag && armedMerge?.row === index
        ? mergeUsageRow(row, drag.agent, armedMerge.position, visibleAgents).filter((agent) =>
            visibleAgents.has(agent),
          )
        : source;
    return [{ index, source, agents }];
  });
  const gapIndex = drag?.target?.kind === "gap" ? drag.target.index : null;
  const draggedBlock = drag ? blockByAgent.get(drag.agent) : undefined;

  if (!visibility.enabled) return null;
  if (selection.status === "loading") {
    return (
      <div className="desk-usage-stack" lang="zh-CN">
        <p
          role="status"
          className="px-2 py-1 text-(length:--desk-body-size) leading-(--desk-body-leading) text-muted-foreground"
        >
          读取中…
        </p>
      </div>
    );
  }
  if (shownBlocks.length === 0) return null;

  return (
    <div
      ref={stackRef}
      className="desk-usage-stack"
      data-usage-dragging={drag ? "" : undefined}
      lang="zh-CN"
    >
      {shownRows.map(({ index: rowIndex, source, agents }) => {
        const density = usageDensityFor(agents.length);
        const pending = drag?.target?.kind === "merge" && drag.target.row === rowIndex;
        return (
          <div
            key={source.join("+")}
            data-usage-row={rowIndex}
            data-usage-density={density}
            data-merge-pending={pending && !armedMerge ? "" : undefined}
            data-merge-armed={armedMerge?.row === rowIndex ? "" : undefined}
            className="desk-usage-row"
          >
            {gapIndex === rowIndex ? (
              <span aria-hidden className="desk-usage-gap desk-usage-gap-before" />
            ) : null}
            {agents.map((agent) => {
              const block = blockByAgent.get(agent);
              if (!block) return null;
              const isDragged = drag?.agent === agent;
              const isPreview =
                isDragged && armedMerge?.row === rowIndex && !source.includes(agent);
              const linkProps = {
                to: "/usage",
                search: { provider: block.agent.usageProvider },
                "aria-label": `查看 ${block.agent.quotaName ?? block.agent.label} 使用情况`,
                className: "desk-usage-nav",
                "data-usage-block": agent,
                "data-usage-density": density,
                "data-usage-source": isDragged && !isPreview ? "" : undefined,
                "data-usage-preview": isPreview ? "" : undefined,
                onClick: closeMobile,
                ...handlers(agent),
              } as const;
              return (
                <AgentQuotaBlock
                  key={agent}
                  row={block}
                  density={density}
                  render={<Link {...linkProps} />}
                />
              );
            })}
            {gapIndex === layout.length && rowIndex === shownRows.at(-1)?.index ? (
              <span aria-hidden className="desk-usage-gap desk-usage-gap-after" />
            ) : null}
          </div>
        );
      })}
      {drag && draggedBlock
        ? createPortal(
            <div ref={ghostRef} aria-hidden className="desk-usage-ghost">
              <AgentQuotaBlock row={draggedBlock} density="icon" />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
