/* oxlint-disable shadcn/no-unknown-classes -- custom mascot classes defined in ./crab.css */
import type { CrabFace } from "./Crab";
import type { CrabPose } from "./crabActivity";

const STAR_MASK = [
  "...........O...........",
  "..........O#O..........",
  "..........O#O..........",
  ".........O###O.........",
  "........O#####O........",
  ".......O#######O.......",
  "......O#########O......",
  "....OO###########OO....",
  "..OO###############OO..",
  ".O###################O.",
  "O#####################O",
  ".O###################O.",
  "..OO###############OO..",
  "....OO###########OO....",
  "......O#########O......",
  ".......O#######O.......",
  "........O#####O........",
  ".........O###O.........",
  "..........O#O..........",
  "..........O#O..........",
  "...........O...........",
] as const;

const OX = 15;
const OY = 4;

const OUTLINE = "#1a2033";
const EYE_DARK = "#141929";
const EYE_WHITE = "#f6efe6";
const EYE_SPARKLE = "#ffffff";
const SHADOW = "#6b7280";
const BLUSH = "#ff7e9d";
const AMBER = "#f4b942";
const RED = "#f06553";
const SPARK_BLUE = "#4285f4";
const SPARK_YELLOW = "#fbbc05";
const SPARK_GREEN = "#34a853";

const GRADIENT_ANCHORS: ReadonlyArray<
  readonly [u: number, v: number, rgb: readonly [number, number, number], power: number]
> = [
  [0.1, 0.36, [255, 77, 66], 2.6],
  [0.24, 0.8, [255, 200, 26], 2.6],
  [0.64, 0.9, [47, 209, 98], 2.6],
  [0.88, 0.48, [56, 139, 255], 2.6],
  [0.5, 0.06, [88, 168, 255], 2.6],
  [0.5, 0.5, [245, 249, 255], 3.2],
];

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgbHex(r: number, g: number, b: number): string {
  return `#${clampChannel(r).toString(16).padStart(2, "0")}${clampChannel(g)
    .toString(16)
    .padStart(2, "0")}${clampChannel(b).toString(16).padStart(2, "0")}`;
}

function sampleStarGradient(u: number, v: number): string {
  let wr = 0;
  let wg = 0;
  let wb = 0;
  let wsum = 0;
  for (const [au, av, [r, g, b], power] of GRADIENT_ANCHORS) {
    const distance = Math.hypot(u - au, v - av);
    const weight = 1 / (distance ** power + 0.045);
    wr += r * weight;
    wg += g * weight;
    wb += b * weight;
    wsum += weight;
  }
  const baseR = wr / wsum;
  const baseG = wg / wsum;
  const baseB = wb / wsum;
  const gloss = Math.max(0, 1 - Math.hypot(u - 0.36, v - 0.28) * 2.1) * 24;
  const shade = Math.max(0, u * 0.45 + v * 0.55 - 0.62) * 58;
  return rgbHex(baseR + gloss - shade, baseG + gloss - shade, baseB + gloss - shade * 0.7);
}

const STAR_ROWS = STAR_MASK.length;
const STAR_COLS = STAR_MASK[0].length;

const STAR_PIXELS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly fill: string;
  readonly isOutline: boolean;
}> = STAR_MASK.flatMap((row, r) =>
  [...row].flatMap((ch, c) => {
    if (ch === ".") return [];
    const isOutline = ch === "O";
    return [
      {
        x: OX + c,
        y: OY + r,
        fill: isOutline ? OUTLINE : sampleStarGradient(c / (STAR_COLS - 1), r / (STAR_ROWS - 1)),
        isOutline,
      },
    ];
  }),
);

function StarFace({
  pose,
  face,
}: {
  readonly pose: CrabPose;
  readonly face?: CrabFace | undefined;
}) {
  const lx = OX + 8;
  const rx = OX + 13;
  const ey = OY + 9;

  if (face === "squint") {
    return (
      <g fill={EYE_DARK}>
        <rect x={lx} y={ey} width={1} height={1} />
        <rect x={lx + 1} y={ey + 1} width={1} height={1} />
        <rect x={lx} y={ey + 2} width={1} height={1} />
        <rect x={rx + 1} y={ey} width={1} height={1} />
        <rect x={rx} y={ey + 1} width={1} height={1} />
        <rect x={rx + 1} y={ey + 2} width={1} height={1} />
      </g>
    );
  }

  if (face === "dizzy" || pose === "error") {
    const color = pose === "error" && !face ? RED : EYE_DARK;
    return (
      <g fill={color}>
        <rect x={lx - 1} y={ey} width={1} height={1} />
        <rect x={lx + 1} y={ey} width={1} height={1} />
        <rect x={lx} y={ey + 1} width={1} height={1} />
        <rect x={lx - 1} y={ey + 2} width={1} height={1} />
        <rect x={lx + 1} y={ey + 2} width={1} height={1} />
        <rect x={rx} y={ey} width={1} height={1} />
        <rect x={rx + 2} y={ey} width={1} height={1} />
        <rect x={rx + 1} y={ey + 1} width={1} height={1} />
        <rect x={rx} y={ey + 2} width={1} height={1} />
        <rect x={rx + 2} y={ey + 2} width={1} height={1} />
      </g>
    );
  }

  if (face === "wide") {
    return (
      <g>
        <rect x={lx - 1} y={ey - 1} width={3} height={4} fill={EYE_WHITE} />
        <rect x={lx} y={ey} width={1} height={2} fill={EYE_DARK} />
        <rect x={rx} y={ey - 1} width={3} height={4} fill={EYE_WHITE} />
        <rect x={rx + 1} y={ey} width={1} height={2} fill={EYE_DARK} />
      </g>
    );
  }

  if (pose === "sleep") {
    return (
      <g fill={EYE_DARK} opacity={0.85}>
        <rect x={lx} y={ey + 1} width={2} height={1} />
        <rect x={rx} y={ey + 1} width={2} height={1} />
      </g>
    );
  }

  if (pose === "waiting") {
    return (
      <g>
        <rect x={lx} y={ey} width={2} height={3} fill={AMBER} />
        <rect x={rx} y={ey} width={2} height={3} fill={AMBER} />
        <rect x={lx} y={ey} width={1} height={1} fill={EYE_SPARKLE} />
        <rect x={rx} y={ey} width={1} height={1} fill={EYE_SPARKLE} />
      </g>
    );
  }

  const dx = pose === "look" ? 1 : 0;
  const dy = pose === "thinking" ? -1 : 0;
  return (
    <g
      className={pose === "idle" ? "crab-eyes" : undefined}
      transform={dx || dy ? `translate(${dx} ${dy})` : undefined}
    >
      <rect x={lx} y={ey} width={2} height={3} fill={EYE_DARK} />
      <rect x={rx} y={ey} width={2} height={3} fill={EYE_DARK} />
      <rect x={lx} y={ey} width={1} height={1} fill={EYE_SPARKLE} />
      <rect x={rx} y={ey} width={1} height={1} fill={EYE_SPARKLE} />
    </g>
  );
}

/** Floating four-color pixel sparkle mascot for Antigravity; shares Crab's 78×51 box and baseline. */
export function GeminiStar({
  pose = "idle",
  rainbow,
  face,
}: {
  readonly pose?: CrabPose;
  readonly rainbow?: boolean | undefined;
  readonly face?: CrabFace | undefined;
}) {
  return (
    <svg
      viewBox="0 0 52 34"
      width={78}
      height={51}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`crab gemini-star crab-${pose}${rainbow ? " crab-violet" : ""}${face ? " crab-held" : ""}`}
      data-mascot="antigravity"
      data-crab-pose={pose}
      data-crab-face={face}
    >
      <rect x={0} y={0} width={52} height={34} fill="transparent" />
      <g className="star-shadow" fill={SHADOW}>
        <rect x={20} y={31} width={12} height={1} />
        <rect x={22} y={32} width={8} height={1} opacity={0.5} />
      </g>
      <g className="crab-body">
        {STAR_PIXELS.map((p) => (
          <rect
            key={`${p.x}-${p.y}`}
            x={p.x}
            y={p.y}
            width={1}
            height={1}
            fill={p.fill}
            className={rainbow && !p.isOutline ? "violet-pixel" : undefined}
            style={
              rainbow && !p.isOutline
                ? { animationDelay: `${(p.x * 0.03 + p.y * 0.02) * 4 - 4}s` }
                : undefined
            }
          />
        ))}
        <rect x={OX + 6} y={OY + 12} width={2} height={1} fill={BLUSH} opacity={0.85} />
        <rect x={OX + 15} y={OY + 12} width={2} height={1} fill={BLUSH} opacity={0.85} />
        <StarFace pose={pose} face={face} />
        <g className="star-spark" fill={SPARK_BLUE}>
          <rect x={OX - 4} y={OY + 6} width={1} height={3} />
          <rect x={OX - 5} y={OY + 7} width={3} height={1} />
        </g>
        <g className="star-spark" fill={SPARK_YELLOW} style={{ animationDelay: "0.6s" }}>
          <rect x={OX + 26} y={OY + 12} width={1} height={3} />
          <rect x={OX + 25} y={OY + 13} width={3} height={1} />
        </g>
        <rect
          x={OX + 24}
          y={OY + 3}
          width={2}
          height={2}
          fill={SPARK_GREEN}
          className="star-spark"
          style={{ animationDelay: "0.3s" }}
        />
      </g>
      {pose === "sleep" && (
        <g className="crab-zzz" fill={SPARK_BLUE}>
          <rect x={40} y={5} width={4} height={1} />
          <rect x={42} y={6} width={1} height={1} />
          <rect x={41} y={7} width={1} height={1} />
          <rect x={40} y={8} width={4} height={1} />
        </g>
      )}
      {pose === "thinking" && (
        <g className="cloud-spark" fill={SPARK_YELLOW}>
          <rect x={41} y={4} width={1} height={3} />
          <rect x={40} y={5} width={3} height={1} />
          <rect x={44} y={2} width={1} height={1} fill={SPARK_BLUE} />
        </g>
      )}
      {pose === "error" && <path fill="var(--danger, #f06553)" d="M43 6h2v6h-2zM43 14h2v2h-2z" />}
    </svg>
  );
}
