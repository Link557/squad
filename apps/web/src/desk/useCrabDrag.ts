import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { observeResize } from "../lib/observeResize";
import { playMascotLanding, prefersStillMascot, type MascotLanding } from "./mascotLanding";
import { useStableCallback } from "../hooks/useStableCallback";
import { CRAB_FACES, type CrabFace } from "./Crab";

/** 移动超过这个距离才算拖动，避免误触 */
const THRESHOLD = 3;
/** 话和吉祥物之间的空隙 */
const LABEL_GAP = 6;
/** 过了中线这么远才换边，拖到中间附近时话不会来回跳 */
const SIDE_HYSTERESIS = 12;
const OFFSET_STORAGE_KEY = "squad:mascot-offset-ratio";

export type CrabLabelSide = "left" | "right";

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

export function useCrabDrag({
  enabled,
  landing,
  enter,
}: {
  readonly enabled: boolean;
  readonly landing: MascotLanding;
  readonly enter: boolean;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState<CrabFace>();
  const [initialRatio] = useState(() => (enabled ? readStoredRatio() : 0));
  const ratio = useRef(initialRatio);
  const [labelSide, setLabelSide] = useState<CrabLabelSide>(initialRatio > 0.5 ? "left" : "right");
  const side = useRef(labelSide);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    startLeft: number | null;
  } | null>(null);
  const activeMotion = useRef<ReturnType<typeof playMascotLanding>>(undefined);
  const lastFace = useRef<CrabFace | undefined>(undefined);

  const maxX = (): number => {
    const home = slot.current;
    return home?.parentElement ? Math.max(0, home.parentElement.clientWidth - home.offsetWidth) : 0;
  };

  const placeLabel = (x: number, max: number): void => {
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

  const settle = useStableCallback(() => {
    const el = body.current;
    if (!el || drag.current?.startLeft != null) return;
    const max = maxX();
    const x = enabled ? ratio.current * max : 0;
    Object.assign(el.style, {
      position: "",
      left: "",
      top: "",
      zIndex: "",
      transform: x ? `translateX(${x}px)` : "",
    });
    placeLabel(x, max);
  });

  const arrive = useStableCallback(() => {
    const el = body.current;
    const sprite = track.current;
    if (!enter || !el || !sprite || drag.current || prefersStillMascot(el)) return;
    const height = el.getBoundingClientRect().top;
    // Stay below the window controls and shorten the approach in a compact pane.
    const distance = Math.min(height - el.offsetHeight, el.offsetHeight * 6);
    if (distance < el.offsetHeight) return;
    activeMotion.current = playMascotLanding(el, sprite, landing, 0, -distance, true);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- restore the saved position before paint and follow composer resizes, including sidebar changes
  useLayoutEffect(() => {
    const lane = slot.current?.parentElement;
    const el = body.current;
    if (!lane || !el) return;
    settle();
    const stopObserving = observeResize(lane, settle);
    const doc = el.ownerDocument;
    const splash = doc.getElementById("squad-splash");
    let observer: MutationObserver | undefined;
    if (splash) {
      el.style.visibility = "hidden";
      observer = new MutationObserver(() => {
        if (splash.isConnected) return;
        observer?.disconnect();
        el.style.visibility = "";
        arrive();
      });
      observer.observe(doc.body, { childList: true });
    } else {
      arrive();
    }
    const media = doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => activeMotion.current?.cancel();
    media?.addEventListener("change", stop);
    return () => {
      observer?.disconnect();
      el.style.visibility = "";
      stopObserving();
      media?.removeEventListener("change", stop);
      stop();
    };
  }, [arrive, settle]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- stop the previous sprite's flight before a provider swap
  useLayoutEffect(() => {
    const active = activeMotion.current;
    if (active && (active.motion !== landing || (active.arrival && !enter))) active.cancel();
  }, [enter, landing]);

  const lift = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    activeMotion.current?.cancel();
    Object.assign(el.style, {
      position: "fixed",
      left: "0",
      top: "0",
      zIndex: "60",
      transform: "",
    });
    // Transformed ancestors can be the fixed containing block, including during first send.
    const origin = el.getBoundingClientRect();
    el.style.left = `${rect.left - origin.left}px`;
    el.style.top = `${rect.top - origin.top}px`;
    const choices = CRAB_FACES.filter((f) => f !== lastFace.current);
    const next = choices[Math.floor(Math.random() * choices.length)]!;
    lastFace.current = next;
    setFace(next);
    return rect.left;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (!enabled || e.button !== 0 || drag.current) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, startLeft: null };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    const home = slot.current;
    if (!d || d.id !== e.pointerId || !home) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (d.startLeft === null) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      d.startLeft = lift(e.currentTarget);
    }
    const x = d.startLeft + dx - home.getBoundingClientRect().left;
    const max = maxX();
    e.currentTarget.style.transform = `translate(${dx}px, ${dy}px)`;
    placeLabel(x, max);
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const home = slot.current,
      sprite = track.current;
    if (d.startLeft === null || !home || !sprite) return;
    const el = e.currentTarget;
    const from = el.getBoundingClientRect();
    const anchor = home.getBoundingClientRect();
    const max = maxX();
    if (e.type === "pointerup" && max > 0) {
      ratio.current = Math.max(0, Math.min(1, (from.left - anchor.left) / max));
      storeRatio(ratio.current);
    }
    settle();
    setFace(undefined);
    activeMotion.current = playMascotLanding(
      el,
      sprite,
      landing,
      from.left - anchor.left - ratio.current * max,
      from.top - anchor.top,
    );
  };

  return {
    face,
    labelSide,
    slotRef: slot,
    bodyRef: body,
    trackRef: track,
    handlers: enabled
      ? {
          onPointerDown,
          onPointerMove,
          onPointerUp: onPointerEnd,
          onPointerCancel: onPointerEnd,
          onLostPointerCapture: onPointerEnd,
        }
      : {},
  };
}
