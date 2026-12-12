/* oxlint-disable shadcn/no-unknown-classes -- custom mascot classes defined in ./crab.css */
import type { CrabFace } from "./Crab";
import type { CrabPose } from "./crabActivity";

const CLOUD_ROWS = [
  "..........OOOOO...............",
  "........OOHHHHHOO.............",
  ".......OHHHHHHHHHHO.OOO.......",
  ".......OHHHHHHHHHHOHHHHO......",
  "...OOO.OHHHHHBBBBBBHHHHHO.....",
  "..OHHHOOHHHHBBBBBBBBBBBHHHO...",
  ".OHHHHHHHBBBBBBBBBBBBBBBBHHO..",
  ".OHHHHBBBBBBBBBBBBBBBBBBBBHHO.",
  "OHHHHBBBB.ssssssssssss.BBBBHHO",
  "OHHHBBBBsSSSSSSSSSSSSSSsBBBBHO",
  "OHHHBBBBsSSSSSSSSSSSSSSsBBBBBO",
  "OBBBBBBBsSSSSSSSSSSSSSSsBBBBBO",
  ".OBBBBBBsSSSSSSSSSSSSSSsBBBBBO",
  "..OBBBBBsSSSSSSSSSSSSSSsBBBBDO",
  ".OBBBBBBsSSSSSSSSSSSSSSsBBBBDO",
  ".OBBBBBBsSSSSSSSSSSSSSSsBBBBDO",
  ".ODBBBBBsSSSSSSSSSSSSSSsBBBBDO",
  "..ODBBBBB.ssssssssssss.BBBBDO.",
  "..ODDBBBBBBBBBBBBBBBBBBBBDDDO.",
  "...OODDBBBBBBBBBBBBBBBBDDDOO..",
  ".....OOODDDDDDDDDDDDDDOOOO....",
].map((row, y) =>
  row.replaceAll(".", (_ch, x) => ((y === 8 || y === 17) && (x === 9 || x === 22) ? "B" : ".")),
);

type PixelKind = "O" | "H" | "B" | "D" | "S" | "s";

const OX = 2;
const OY = 3;
const SX = OX + 9;
const SY = OY + 9;

const OUTLINE = "#131926";
const HIGHLIGHT = "#88aeff";
const LEG_FILL = "#466ce4";
const CYAN = "#9ef5ff";
const EYE_WHITE = "#e8fbff";
const BULB_GOLD = "#edbd56";
const BULB_BASE = "#8f8069";
const BULB_SHINE = "#fff0aa";

const BODY_COLORS: Record<PixelKind, string> = {
  O: OUTLINE,
  H: HIGHLIGHT,
  B: "#5a84f8",
  D: "#3a5ed6",
  S: "#1b2648",
  s: "#223059",
};

const CLOUD_PIXELS: ReadonlyArray<{
  readonly x: number;
  readonly y: number;
  readonly kind: PixelKind;
}> = CLOUD_ROWS.flatMap((row, r) =>
  [...row].flatMap((ch, c) =>
    ch === "." ? [] : [{ x: OX + c, y: OY + r, kind: ch as PixelKind }],
  ),
);

function CloudFace({ pose, face }: { pose: CrabPose; face?: CrabFace | undefined }) {
  const cyan = "#9ef5ff";
  const amber = "#f4b942";
  const red = "#f06553";

  if (face === "squint") {
    return (
      <g fill={cyan}>
        <rect x={SX + 2} y={SY + 2} width={2} height={1} />
        <rect x={SX + 3} y={SY + 3} width={2} height={1} />
        <rect x={SX + 2} y={SY + 4} width={2} height={1} />
        <rect x={SX + 6} y={SY + 5} width={2} height={1} opacity={0.75} />
        <rect x={SX + 10} y={SY + 2} width={2} height={1} />
        <rect x={SX + 9} y={SY + 3} width={2} height={1} />
        <rect x={SX + 10} y={SY + 4} width={2} height={1} />
      </g>
    );
  }
  if (face === "dizzy") {
    return (
      <g fill={cyan}>
        <rect x={SX + 2} y={SY + 2} width={1} height={1} />
        <rect x={SX + 4} y={SY + 2} width={1} height={1} />
        <rect x={SX + 3} y={SY + 3} width={1} height={1} />
        <rect x={SX + 2} y={SY + 4} width={1} height={1} />
        <rect x={SX + 4} y={SY + 4} width={1} height={1} />
        <rect x={SX + 9} y={SY + 2} width={1} height={1} />
        <rect x={SX + 11} y={SY + 2} width={1} height={1} />
        <rect x={SX + 10} y={SY + 3} width={1} height={1} />
        <rect x={SX + 9} y={SY + 4} width={1} height={1} />
        <rect x={SX + 11} y={SY + 4} width={1} height={1} />
        <rect x={SX + 6} y={SY + 1} width={1} height={1} opacity={0.45} />
        <rect x={SX + 7} y={SY + 6} width={1} height={1} opacity={0.45} />
      </g>
    );
  }
  if (face === "wide") {
    return (
      <g>
        <rect x={SX + 2} y={SY + 2} width={3} height={4} fill={EYE_WHITE} />
        <rect x={SX + 3} y={SY + 3} width={1} height={2} fill={OUTLINE} />
        <rect x={SX + 9} y={SY + 2} width={3} height={4} fill={EYE_WHITE} />
        <rect x={SX + 10} y={SY + 3} width={1} height={2} fill={OUTLINE} />
      </g>
    );
  }

  if (pose === "sleep") {
    return (
      <g fill={cyan} opacity={0.72}>
        <rect x={SX + 2} y={SY + 4} width={3} height={1} />
        <rect x={SX + 6} y={SY + 5} width={2} height={1} opacity={0.55} />
        <rect x={SX + 9} y={SY + 4} width={3} height={1} />
      </g>
    );
  }
  if (pose === "thinking") {
    return (
      <g fill={cyan}>
        <rect x={SX + 2} y={SY + 3} width={2} height={2} className="cloud-spark" />
        <rect
          x={SX + 6}
          y={SY + 3}
          width={2}
          height={2}
          className="cloud-spark"
          style={{ animationDelay: "0.25s" }}
        />
        <rect
          x={SX + 10}
          y={SY + 3}
          width={2}
          height={2}
          className="cloud-spark"
          style={{ animationDelay: "0.5s" }}
        />
      </g>
    );
  }
  if (pose === "writing" || pose === "working") {
    return (
      <g fill={cyan}>
        <rect x={SX + 2} y={SY + 1} width={2} height={1} />
        <rect x={SX + 3} y={SY + 2} width={2} height={1} />
        <rect x={SX + 2} y={SY + 3} width={2} height={1} />
        <rect x={SX + 6} y={SY + 2} width={6} height={1} opacity={0.82} />
        <rect x={SX + 2} y={SY + 5} width={6} height={1} opacity={0.65} />
        <rect x={SX + 9} y={SY + 5} width={3} height={1} className="cloud-cursor" />
      </g>
    );
  }
  if (pose === "waiting") {
    return (
      <g fill={amber}>
        <rect x={SX + 4} y={SY + 1} width={6} height={1} />
        <rect x={SX + 5} y={SY + 2} width={4} height={1} />
        <rect x={SX + 6} y={SY + 3} width={2} height={2} />
        <rect x={SX + 5} y={SY + 5} width={4} height={1} />
        <rect x={SX + 4} y={SY + 6} width={6} height={1} />
      </g>
    );
  }
  if (pose === "error") {
    return (
      <g fill={red}>
        <rect x={SX + 2} y={SY + 2} width={1} height={1} />
        <rect x={SX + 4} y={SY + 2} width={1} height={1} />
        <rect x={SX + 3} y={SY + 3} width={1} height={1} />
        <rect x={SX + 2} y={SY + 4} width={1} height={1} />
        <rect x={SX + 4} y={SY + 4} width={1} height={1} />
        <rect x={SX + 9} y={SY + 2} width={1} height={1} />
        <rect x={SX + 11} y={SY + 2} width={1} height={1} />
        <rect x={SX + 10} y={SY + 3} width={1} height={1} />
        <rect x={SX + 9} y={SY + 4} width={1} height={1} />
        <rect x={SX + 11} y={SY + 4} width={1} height={1} />
      </g>
    );
  }

  // Idle / look: iconic glowing ice-cyan >_ face
  const dx = pose === "look" ? 1 : 0;
  return (
    <g fill={cyan} transform={dx ? `translate(${dx} 0)` : undefined}>
      <rect x={SX + 2} y={SY + 1} width={2} height={1} />
      <rect x={SX + 3} y={SY + 2} width={2} height={1} />
      <rect x={SX + 4} y={SY + 3} width={2} height={1} />
      <rect x={SX + 3} y={SY + 4} width={2} height={1} />
      <rect x={SX + 2} y={SY + 5} width={2} height={1} />
      <rect x={SX + 8} y={SY + 5} width={5} height={2} className="cloud-cursor" />
    </g>
  );
}

/** Fluffy pixel blue-cloud mascot for Codex; shares Crab's 78×51 box and baseline. */
export function CodexCloud({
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
      viewBox="-6 -7 52 34"
      width={78}
      height={51}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`crab codex-cloud crab-${pose}${rainbow ? " crab-violet" : ""}${face ? " crab-held" : ""}`}
      data-mascot="codex"
      data-crab-pose={pose}
      data-crab-face={face}
    >
      <rect x={-6} y={-7} width={52} height={34} fill="transparent" />
      <g>
        <g className="crab-leg">
          <rect x={OX + 8} y={OY + 21} width={4} height={2} fill={LEG_FILL} />
          <rect x={OX + 7} y={OY + 21} width={1} height={2} fill={OUTLINE} />
          <rect x={OX + 12} y={OY + 21} width={1} height={2} fill={OUTLINE} />
          <rect x={OX + 8} y={OY + 23} width={4} height={1} fill={OUTLINE} />
        </g>
        <g className="crab-leg">
          <rect x={OX + 18} y={OY + 21} width={4} height={2} fill={LEG_FILL} />
          <rect x={OX + 17} y={OY + 21} width={1} height={2} fill={OUTLINE} />
          <rect x={OX + 22} y={OY + 21} width={1} height={2} fill={OUTLINE} />
          <rect x={OX + 18} y={OY + 23} width={4} height={1} fill={OUTLINE} />
        </g>
        <g className="crab-body">
          {CLOUD_PIXELS.map((p) => {
            const isCloudFill = p.kind === "B" || p.kind === "H";
            return (
              <rect
                key={`${p.x}-${p.y}`}
                x={p.x}
                y={p.y}
                width={1}
                height={1}
                fill={BODY_COLORS[p.kind]}
                className={rainbow && isCloudFill ? "violet-pixel" : undefined}
                style={
                  rainbow && isCloudFill
                    ? { animationDelay: `${(p.x * 0.03 + p.y * 0.02) * 4 - 4}s` }
                    : undefined
                }
              />
            );
          })}
          <CloudFace pose={pose} face={face} />
        </g>
      </g>
      {pose === "sleep" && (
        <g className="crab-zzz" fill={HIGHLIGHT}>
          <rect x={OX + 26} y={OY - 4} width={5} height={1} />
          <rect x={OX + 29} y={OY - 3} width={1} height={1} />
          <rect x={OX + 28} y={OY - 2} width={1} height={1} />
          <rect x={OX + 27} y={OY - 1} width={1} height={1} />
          <rect x={OX + 26} y={OY} width={5} height={1} />
        </g>
      )}
      {pose === "thinking" && (
        <g>
          <g className="cloud-idea-bulb crab-bulb" transform="translate(32 -5)">
            <path fill={BULB_GOLD} d="M1 0h4v1h1v3H5v1H1V4H0V1h1z" />
            <path fill={BULB_BASE} d="M2 5h2v1H2z" />
            <path fill={BULB_SHINE} d="M1 1h1v2H1z" />
          </g>
          <g className="cloud-thinking-sparks cloud-spark" fill={CYAN}>
            <rect x={OX + 27} y={OY - 2} width={2} height={2} />
            <rect x={OX + 30} y={OY - 5} width={3} height={3} />
          </g>
        </g>
      )}
      {pose === "error" && (
        <path
          fill="var(--danger, #f06553)"
          d={`M${OX + 32} ${OY + 1}h2v6h-2zM${OX + 32} ${OY + 9}h2v2h-2z`}
        />
      )}
    </svg>
  );
}
