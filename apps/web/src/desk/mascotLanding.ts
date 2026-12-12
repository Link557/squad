export interface MascotLanding {
  readonly gravity: number;
  readonly contact: number;
  readonly easing: string;
  readonly poses: (direction: number, lift: number) => Keyframe[];
}

const fall = "cubic-bezier(.4,0,.8,.6)";
const rise = "cubic-bezier(.2,.7,.4,1)";

export const crabLanding: MascotLanding = {
  gravity: 3400,
  contact: 0.55,
  easing: fall,
  poses: (direction, lift) => [
    { transform: "none" },
    { offset: 0.46, transform: `rotate(${-4 * direction}deg) scale(.97,1.05)` },
    { offset: 0.55, transform: "none" },
    { offset: 0.6, transform: "scale(1.12,.8)", easing: rise },
    { offset: 0.76, transform: `translateY(${-lift}px) scale(.98,1.04)`, easing: fall },
    { offset: 0.92, transform: "scale(1.04,.94)", easing: rise },
    { transform: "none" },
  ],
};

export const cloudLanding: MascotLanding = {
  gravity: 1250,
  contact: 0.78,
  easing: "cubic-bezier(.34,.05,.48,.96)",
  poses: (direction, lift) => [
    { transform: "none", easing: "ease-in-out" },
    {
      offset: 0.3,
      transform: `translateX(${direction * lift * 1.6}px) rotate(${direction * 7}deg)`,
      easing: "ease-in-out",
    },
    {
      offset: 0.6,
      transform: `translateX(${-direction * lift * 0.45}px) rotate(${-direction * 4}deg)`,
      easing: "ease-out",
    },
    { offset: 0.78, transform: "scale(1.06,.9)", easing: rise },
    { offset: 0.9, transform: `translateY(${-lift * 0.4}px)`, easing: "ease-in-out" },
    { transform: "none" },
  ],
};

export const starLanding: MascotLanding = {
  gravity: 2350,
  contact: 0.63,
  easing: "cubic-bezier(.45,.02,.68,.98)",
  poses: (direction, lift) => [
    { transform: "none", easing: "ease-in" },
    { offset: 0.32, transform: `rotate(${direction * 180}deg) scale(.9)`, easing: "ease-out" },
    { offset: 0.63, transform: `rotate(${direction * 369}deg) scale(1.08)`, easing: rise },
    {
      offset: 0.82,
      transform: `translateY(${-lift * 0.7}px) rotate(${direction * 356}deg)`,
      easing: "ease-in-out",
    },
    { transform: `translateY(0) rotate(${direction * 360}deg)` },
  ],
};

export const whaleLanding: MascotLanding = {
  gravity: 2700,
  contact: 0.58,
  easing: "cubic-bezier(.42,0,.76,.6)",
  poses: (direction, lift) => [
    { transform: "none", easing: "ease-in-out" },
    { offset: 0.4, transform: `rotate(${direction * 18}deg)`, easing: "ease-in" },
    { offset: 0.58, transform: "scale(1.08,.86)", easing: rise },
    {
      offset: 0.75,
      transform: `translateY(${-lift * 0.8}px) rotate(${-direction * 10}deg)`,
      easing: "ease-in-out",
    },
    { offset: 0.92, transform: `rotate(${direction * 3}deg)`, easing: "ease-out" },
    { transform: "none" },
  ],
};

export function prefersStillMascot(actor: HTMLElement) {
  const doc = actor.ownerDocument;
  return (
    typeof actor.animate !== "function" ||
    doc.documentElement.dataset.reduceMotion === "true" ||
    doc.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches === true
  );
}

// Translate the actor and its speech together, but apply the landing pose only to the sprite.
export function playMascotLanding(
  actor: HTMLElement,
  sprite: HTMLElement,
  motion: MascotLanding,
  dx: number,
  dy: number,
  arrival = false,
) {
  if (prefersStillMascot(actor) || Math.hypot(dx, dy) < 1) return;
  const falling = dy < -3;
  const flight = falling
    ? Math.max(160, Math.min(720, 1000 * Math.sqrt((-2 * dy) / motion.gravity)))
    : 240;
  const travel = actor.animate(
    [
      { translate: `${dx}px ${dy}px`, easing: falling ? motion.easing : rise },
      { translate: "0px 0px" },
    ],
    { duration: flight, id: "squad-mascot-travel" },
  );
  const direction = actor.dataset.labelSide === "left" ? -1 : 1;
  const lift = Math.min(14, Math.sqrt(Math.abs(dy)) * 0.8);
  const pose = falling
    ? sprite.animate(motion.poses(direction, lift), {
        duration: flight / motion.contact,
        id: "squad-mascot-landing",
      })
    : undefined;
  const fade = arrival
    ? actor.animate({ opacity: [0, 1] }, { duration: Math.min(120, flight / 3) })
    : undefined;
  return {
    motion,
    arrival,
    cancel: () => {
      travel.cancel();
      pose?.cancel();
      fade?.cancel();
    },
  };
}
