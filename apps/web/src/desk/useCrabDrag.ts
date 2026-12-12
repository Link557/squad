// 输入框上方的吉祥物可以被拖起来：夹住时换表情、蹬腿；松手后掉回输入框上方（水平位置就近，超出范围收回来）。
// 拖动期间改为 position: fixed，避免被页面容器裁掉；落地后回到原来的布局里，只保留水平偏移。
// 说的话挂在吉祥物身上一起移动：在左半边时话在右边，在右半边时话在左边，拖动中实时切换。
// 停下的位置按输入框宽度的比例记住，换会话、重启后都回到原处。
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useStableCallback } from "../hooks/useStableCallback";
import { CRAB_FACES, type CrabFace } from "./Crab";

const CRAB_WIDTH = 78;
/** 移动超过这个距离才算拖动，避免误触 */
const THRESHOLD = 3;
/** 话和吉祥物之间的空隙 */
const LABEL_GAP = 6;
/** 过了中线这么远才换边，拖到中间附近时话不会来回跳 */
const SIDE_HYSTERESIS = 12;
const OFFSET_STORAGE_KEY = "squad:mascot-offset-ratio";

export type CrabLabelSide = "left" | "right";

function reduced(): boolean {
  return (
    typeof Element.prototype.animate !== "function" ||
    document.documentElement.dataset.reduceMotion === "true" ||
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

function readStoredRatio(): number {
  try {
    const value = Number(window.localStorage.getItem(OFFSET_STORAGE_KEY));
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;
  } catch {
    return 0;
  }
}

function storeRatio(ratio: number): void {
  try {
    window.localStorage.setItem(OFFSET_STORAGE_KEY, String(ratio));
  } catch {}
}

/** Which side the speech goes on for a mascot at `x` of `max`, keeping the current side near the middle. */
export function resolveCrabLabelSide(
  x: number,
  max: number,
  previous: CrabLabelSide,
): CrabLabelSide {
  const middle = max / 2;
  if (previous === "right") return x > middle + SIDE_HYSTERESIS ? "left" : "right";
  return x < middle - SIDE_HYSTERESIS ? "right" : "left";
}

/** Room left for the speech on that side of a mascot at `x`. */
export function resolveCrabLabelRoom(x: number, max: number, side: CrabLabelSide): number {
  return Math.max(0, (side === "right" ? max - x : x) - LABEL_GAP);
}

export function useCrabDrag(enabled: boolean) {
  const slot = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState<CrabFace>();
  const [labelSide, setLabelSide] = useState<CrabLabelSide>(() =>
    enabled && readStoredRatio() > 0.5 ? "left" : "right",
  );
  const side = useRef(labelSide);
  const rest = useRef(0);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    held: boolean;
    dx: number;
    dy: number;
  } | null>(null);
  const landing = useRef<Animation | null>(null);
  const lastFace = useRef<CrabFace | undefined>(undefined);

  const maxX = (): number =>
    Math.max(0, (slot.current?.parentElement?.clientWidth ?? CRAB_WIDTH) - CRAB_WIDTH);

  /** Puts the speech on the right side of the mascot at `x` and sizes it to the room there. */
  const placeLabel = (x: number): void => {
    const max = maxX();
    const clamped = Math.min(Math.max(x, 0), max);
    const next = resolveCrabLabelSide(clamped, max, side.current);
    body.current?.style.setProperty(
      "--crab-label-room",
      `${resolveCrabLabelRoom(clamped, max, next)}px`,
    );
    if (next !== side.current) {
      side.current = next;
      setLabelSide(next);
    }
  };

  const settle = (x: number): void => {
    const el = body.current;
    if (!el) return;
    Object.assign(el.style, {
      position: "",
      left: "",
      top: "",
      zIndex: "",
      transform: x ? `translateX(${x}px)` : "",
    });
    rest.current = x;
    placeLabel(x);
  };

  const restoreStoredOffset = useStableCallback((draggable: boolean): void => {
    if (!draggable) {
      body.current?.style.setProperty("--crab-label-room", `${maxX()}px`);
      return;
    }
    if (drag.current?.held || landing.current) return;
    settle(readStoredRatio() * maxX());
  });
  const restoreOnResize = useStableCallback((): void => restoreStoredOffset(true));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- places the mascot DOM node at its saved offset before first paint
  useLayoutEffect(() => {
    restoreStoredOffset(enabled);
  }, [enabled, restoreStoredOffset]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window resize listener keeps the mascot at its saved share of the composer width
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener("resize", restoreOnResize);
    return () => window.removeEventListener("resize", restoreOnResize);
  }, [enabled, restoreOnResize]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- cancels an in-flight landing animation when the mascot unmounts
  useEffect(() => () => landing.current?.cancel(), []);

  const lift = (): void => {
    const el = body.current,
      home = slot.current;
    if (!el || !home) return;
    const anchor = home.getBoundingClientRect();
    Object.assign(el.style, {
      position: "fixed",
      left: `${anchor.left}px`,
      top: `${anchor.top}px`,
      zIndex: "60",
      transform: `translate(${rest.current}px, 0px)`,
    });
    // 祖先元素带 transform 时 fixed 不以视口为准，按实际偏差校正一次
    const actual = el.getBoundingClientRect();
    const errorX = actual.left - (anchor.left + rest.current),
      errorY = actual.top - anchor.top;
    if (errorX || errorY)
      Object.assign(el.style, {
        left: `${anchor.left - errorX}px`,
        top: `${anchor.top - errorY}px`,
      });
    const choices = CRAB_FACES.filter((f) => f !== lastFace.current);
    const next = choices[Math.floor(Math.random() * choices.length)]!;
    lastFace.current = next;
    setFace(next);
  };

  const drop = (dx: number, dy: number): void => {
    const el = body.current;
    if (!el) return;
    const from = rest.current + dx;
    const max = maxX();
    const to = Math.min(Math.max(from, 0), max);
    storeRatio(max > 0 ? to / max : 0);
    const finish = (): void => {
      landing.current = null;
      settle(to);
      setFace(undefined);
      const crab = el.querySelector(".crab");
      if (crab && !reduced())
        crab.animate([{ transform: "scale(1.06, .88)" }, { transform: "scale(1)" }], {
          duration: 180,
          easing: "ease-out",
        });
    };
    if (reduced()) {
      finish();
      return;
    }
    placeLabel(to);
    // 在上方就像自由落体一样加速下落；被拖到下面就轻轻弹回去
    const falling = dy < 0;
    const duration = falling ? Math.min(650, Math.max(220, Math.sqrt(-dy) * 26)) : 260;
    landing.current = el.animate(
      [{ transform: `translate(${from}px, ${dy}px)` }, { transform: `translate(${to}px, 0px)` }],
      {
        duration,
        easing: falling ? "cubic-bezier(.5, 0, .95, .55)" : "cubic-bezier(.2, .8, .3, 1)",
      },
    );
    landing.current.onfinish = finish;
    landing.current.oncancel = () => {
      landing.current = null;
    };
    el.style.transform = `translate(${to}px, 0px)`;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    // 掉落途中（最多 0.65 秒）不接受抓取
    if (!enabled || e.button !== 0 || drag.current || landing.current) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, held: false, dx: 0, dy: 0 };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.x;
    d.dy = e.clientY - d.y;
    if (!d.held) {
      if (Math.hypot(d.dx, d.dy) < THRESHOLD) return;
      d.held = true;
      lift();
    }
    body.current!.style.transform = `translate(${rest.current + d.dx}px, ${d.dy}px)`;
    placeLabel(rest.current + d.dx);
  };
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.held) drop(d.dx, d.dy);
  };

  return {
    face,
    labelSide,
    slotRef: slot,
    bodyRef: body,
    handlers: enabled
      ? { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd }
      : {},
  };
}
