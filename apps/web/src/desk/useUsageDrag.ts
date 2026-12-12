// 左下角额度块的拖拽：拖到两行之间是换位置（出现插入线），拖到某一行中间停一下会预览合并，松手合并。
// 同一行里拖动只是调整顺序，不用等待。拖动时被拖的块留在原处变淡，鼠标下跟着一个小浮块。
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";

import {
  mergeUsageInto,
  moveUsageToNewRow,
  sameUsageLayout,
  type UsageLayout,
} from "./usageLayout";

/** Moving this far turns a press into a drag, so a click still opens the usage page. */
const DRAG_THRESHOLD = 4;
/** Hovering a row this long previews the merge. */
const MERGE_DWELL_MS = 450;
/** The top and bottom share of a row that means "between rows" rather than "into this row". */
const EDGE_SHARE = 0.28;
/** How far past the stack a pointer may wander and still be aiming at it. */
const REACH = 24;

export type UsageDropTarget =
  | { readonly kind: "gap"; readonly index: number }
  | { readonly kind: "merge"; readonly row: number; readonly position: number };

export interface UsageDragState {
  readonly agent: string;
  readonly target: UsageDropTarget | null;
  /** A merge target only counts once the pointer has rested on it. */
  readonly armed: boolean;
}

/** The layout a drop on `target` would produce, or null when it would change nothing. */
function usageDropResult(
  layout: UsageLayout,
  agent: string,
  target: UsageDropTarget | null,
  armed: boolean,
  visibleAgents: ReadonlySet<string>,
): UsageLayout | null {
  if (!target || !visibleAgents.has(agent)) return null;
  let next: UsageLayout;
  if (target.kind === "gap") next = moveUsageToNewRow(layout, agent, target.index);
  else if (armed) next = mergeUsageInto(layout, agent, target.row, target.position, visibleAgents);
  else return null;
  const project = (rows: UsageLayout) =>
    rows
      .map((row) => row.filter((item) => visibleAgents.has(item)))
      .filter((row) => row.length > 0);
  return sameUsageLayout(project(next), project(layout)) ? null : next;
}

export function useUsageDrag(input: {
  readonly layout: UsageLayout;
  readonly visibleAgents: ReadonlySet<string>;
  readonly stackRef: RefObject<HTMLElement | null>;
  readonly onChange: (next: UsageLayout) => void;
}) {
  const { layout, visibleAgents, stackRef, onChange } = input;
  const [drag, setDrag] = useState<UsageDragState | null>(null);
  const press = useRef<{
    agent: string;
    id: number;
    x: number;
    y: number;
    active: boolean;
  } | null>(null);
  const current = useRef<UsageDragState | null>(null);
  const ghost = useRef<HTMLDivElement | null>(null);
  const point = useRef({ x: 0, y: 0 });
  const armTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suppressClick = useRef(false);

  const update = (next: UsageDragState | null): void => {
    current.current = next;
    setDrag(next);
  };

  const cancel = (): void => {
    clearTimeout(armTimer.current);
    press.current = null;
    update(null);
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window Escape listener cancels an in-progress drag; also clears the dwell timer on unmount
  useEffect(() => {
    if (!drag) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      clearTimeout(armTimer.current);
      press.current = null;
      current.current = null;
      setDrag(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drag]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears a pending merge-dwell timer when the stack unmounts
  useEffect(() => () => clearTimeout(armTimer.current), []);

  const targetAt = (x: number, y: number, agent: string): UsageDropTarget | null => {
    const stack = stackRef.current;
    if (!stack) return null;
    const rows = [...stack.querySelectorAll<HTMLElement>("[data-usage-row]")];
    if (rows.length === 0) return null;
    const bounds = stack.getBoundingClientRect();
    if (x < bounds.left - REACH || x > bounds.right + REACH) return null;
    const first = rows[0]!.getBoundingClientRect();
    const last = rows.at(-1)!.getBoundingClientRect();
    const rowIndex = (row: HTMLElement | undefined) =>
      row ? Number(row.dataset.usageRow) : layout.length;
    if (y < first.top)
      return y > first.top - REACH ? { kind: "gap", index: rowIndex(rows[0]) } : null;
    if (y > last.bottom)
      return y < last.bottom + REACH ? { kind: "gap", index: layout.length } : null;
    for (const [index, row] of rows.entries()) {
      const rect = row.getBoundingClientRect();
      const persistedIndex = rowIndex(row);
      if (y < rect.top) return { kind: "gap", index: persistedIndex };
      if (y > rect.bottom) continue;
      const share = (y - rect.top) / rect.height;
      if (share < EDGE_SHARE) return { kind: "gap", index: persistedIndex };
      if (share > 1 - EDGE_SHARE) return { kind: "gap", index: rowIndex(rows[index + 1]) };
      // Slots are spread evenly across the row, so a merge preview reshaping it does not move them.
      const others = (layout[persistedIndex] ?? []).filter(
        (item) => item !== agent && visibleAgents.has(item),
      ).length;
      const slot = Math.floor(((x - rect.left) / Math.max(rect.width, 1)) * (others + 1));
      return { kind: "merge", row: persistedIndex, position: Math.min(Math.max(slot, 0), others) };
    }
    return null;
  };

  const aim = (agent: string, target: UsageDropTarget | null): void => {
    const previous = current.current;
    const before = previous?.target ?? null;
    if (before?.kind === "merge" && target?.kind === "merge" && before.row === target.row) {
      // Same row: only the slot moved, and an armed merge stays armed.
      if (before.position !== target.position)
        update({ agent, target, armed: previous?.armed ?? false });
      return;
    }
    if (before?.kind === "gap" && target?.kind === "gap" && before.index === target.index) return;
    clearTimeout(armTimer.current);
    if (target?.kind !== "merge") {
      update({ agent, target, armed: false });
      return;
    }
    // Reordering inside the block's own row needs no wait.
    const ownRow = (layout[target.row] ?? []).includes(agent);
    update({ agent, target, armed: ownRow });
    if (!ownRow)
      armTimer.current = setTimeout(() => {
        const now = current.current;
        if (now?.target?.kind === "merge" && now.target.row === target.row)
          update({ ...now, armed: true });
      }, MERGE_DWELL_MS);
  };

  const placeGhost = (): void => {
    const { x, y } = point.current;
    if (ghost.current) ghost.current.style.transform = `translate(${x - 14}px, ${y - 14}px)`;
  };
  /** The ghost is positioned outside React, so re-renders never snap it back. */
  const ghostRef = (element: HTMLDivElement | null): void => {
    ghost.current = element;
    placeGhost();
  };

  const handlers = (agent: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>): void => {
      if (event.button !== 0 || press.current) return;
      press.current = {
        agent,
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        active: false,
      };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>): void => {
      const p = press.current;
      if (!p || p.id !== event.pointerId) return;
      if (!p.active) {
        if (Math.hypot(event.clientX - p.x, event.clientY - p.y) < DRAG_THRESHOLD) return;
        p.active = true;
        point.current = { x: event.clientX, y: event.clientY };
        update({ agent, target: null, armed: false });
      }
      point.current = { x: event.clientX, y: event.clientY };
      placeGhost();
      aim(agent, targetAt(event.clientX, event.clientY, agent));
    },
    onPointerUp: (event: PointerEvent<HTMLElement>): void => {
      const p = press.current;
      if (!p || p.id !== event.pointerId) return;
      const state = current.current;
      if (p.active) {
        suppressClick.current = true;
        const next = state
          ? usageDropResult(layout, agent, state.target, state.armed, visibleAgents)
          : null;
        if (next) onChange(next);
      }
      cancel();
    },
    onPointerCancel: (): void => cancel(),
    // A drag must not also follow the link.
    onClickCapture: (event: MouseEvent<HTMLElement>): void => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    onDragStart: (event: MouseEvent<HTMLElement>): void => event.preventDefault(),
    draggable: false,
  });

  return { drag, ghostRef, handlers };
}
