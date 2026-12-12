const CLAUDE_BODY = "#d97757";
const CLAUDE_EYE = "#2b2a27";

const CODEX_OUTLINE = "#131926";
const CODEX_HIGHLIGHT = "#88aeff";
const CODEX_BODY = "#5a84f8";
const CODEX_SHADE = "#3a5ed6";
const CODEX_SCREEN = "#1b2648";
const CODEX_CYAN = "#9ef5ff";

const STAR_OUTLINE = "#1a2033";
const STAR_EYE = "#141929";
const STAR_SPARKLE = "#ffffff";
const STAR_BLUSH = "#ff7e9d";
const STAR_RED = "#ff5b4d";
const STAR_CORAL = "#ff8f48";
const STAR_YELLOW = "#ffd038";
const STAR_GREEN = "#3ed16e";
const STAR_BLUE = "#4592ff";
const STAR_SKY = "#75b5ff";
const STAR_CORE = "#eef6ff";
const STAR_SPARK_BLUE = "#4285f4";
const STAR_SPARK_YELLOW = "#fbbc05";
const STAR_SPARK_GREEN = "#34a853";

export function ClaudeMascotIcon() {
  return (
    <svg
      viewBox="0 0 18 14"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-menubar-mascot="claude"
      className="size-5 shrink-0"
    >
      <g fill={CLAUDE_BODY}>
        <rect x={3} y={2} width={12} height={8} />
        <rect x={1} y={5} width={2} height={3} />
        <rect x={15} y={5} width={2} height={3} />
        <rect x={4} y={10} width={1} height={2} />
        <rect x={6} y={10} width={1} height={2} />
        <rect x={11} y={10} width={1} height={2} />
        <rect x={13} y={10} width={1} height={2} />
      </g>
      <g fill={CLAUDE_EYE}>
        <rect x={5} y={4} width={1} height={2} />
        <rect x={12} y={4} width={1} height={2} />
      </g>
    </svg>
  );
}

export function CodexMascotIcon() {
  return (
    <svg
      viewBox="0 0 20 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-menubar-mascot="codex"
      className="size-5 shrink-0"
    >
      <g fill={CODEX_OUTLINE}>
        <rect x={6} y={1} width={5} height={1} />
        <rect x={4} y={2} width={2} height={1} />
        <rect x={11} y={2} width={4} height={1} />
        <rect x={2} y={3} width={2} height={1} />
        <rect x={15} y={3} width={2} height={1} />
        <rect x={1} y={4} width={1} height={6} />
        <rect x={17} y={4} width={2} height={6} />
        <rect x={2} y={10} width={1} height={2} />
        <rect x={16} y={10} width={2} height={2} />
        <rect x={3} y={12} width={14} height={1} />
        <rect x={5} y={13} width={3} height={2} />
        <rect x={12} y={13} width={3} height={2} />
      </g>
      <g fill={CODEX_HIGHLIGHT}>
        <rect x={6} y={2} width={5} height={1} />
        <rect x={4} y={3} width={11} height={1} />
        <rect x={2} y={4} width={4} height={1} />
      </g>
      <g fill={CODEX_BODY}>
        <rect x={6} y={4} width={11} height={1} />
        <rect x={2} y={5} width={15} height={5} />
        <rect x={3} y={10} width={13} height={1} />
      </g>
      <g fill={CODEX_SHADE}>
        <rect x={3} y={11} width={13} height={1} />
        <rect x={6} y={13} width={1} height={1} />
        <rect x={13} y={13} width={1} height={1} />
      </g>
      <rect x={5} y={5} width={10} height={6} fill={CODEX_SCREEN} />
      <g fill={CODEX_CYAN}>
        <rect x={6} y={6} width={1} height={1} />
        <rect x={7} y={7} width={1} height={1} />
        <rect x={8} y={8} width={1} height={1} />
        <rect x={7} y={9} width={1} height={1} />
        <rect x={6} y={10} width={1} height={1} />
        <rect x={10} y={9} width={4} height={1} />
      </g>
    </svg>
  );
}

export function AntigravityMascotIcon() {
  return (
    <svg
      viewBox="0 0 20 18"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-menubar-mascot="antigravity"
      className="size-5 shrink-0"
    >
      <g fill={STAR_OUTLINE}>
        <rect x={9} y={1} width={2} height={1} />
        <rect x={8} y={2} width={4} height={2} />
        <rect x={7} y={4} width={6} height={2} />
        <rect x={5} y={6} width={10} height={1} />
        <rect x={3} y={7} width={14} height={4} />
        <rect x={5} y={11} width={10} height={1} />
        <rect x={7} y={12} width={6} height={2} />
        <rect x={8} y={14} width={4} height={2} />
        <rect x={9} y={16} width={2} height={1} />
      </g>
      <rect x={9} y={2} width={2} height={2} fill={STAR_SKY} />
      <rect x={8} y={4} width={2} height={2} fill={STAR_CORAL} />
      <rect x={10} y={4} width={2} height={2} fill={STAR_BLUE} />
      <rect x={6} y={6} width={3} height={2} fill={STAR_RED} />
      <rect x={9} y={6} width={2} height={2} fill={STAR_CORE} />
      <rect x={11} y={6} width={3} height={2} fill={STAR_BLUE} />
      <rect x={4} y={8} width={3} height={2} fill={STAR_RED} />
      <rect x={7} y={8} width={6} height={2} fill={STAR_CORE} />
      <rect x={13} y={8} width={3} height={2} fill={STAR_BLUE} />
      <rect x={6} y={10} width={3} height={2} fill={STAR_YELLOW} />
      <rect x={9} y={10} width={2} height={2} fill={STAR_GREEN} />
      <rect x={11} y={10} width={3} height={2} fill={STAR_BLUE} />
      <rect x={8} y={12} width={2} height={2} fill={STAR_YELLOW} />
      <rect x={10} y={12} width={2} height={2} fill={STAR_GREEN} />
      <rect x={9} y={14} width={2} height={2} fill={STAR_GREEN} />
      <g fill={STAR_EYE}>
        <rect x={7} y={7} width={2} height={3} />
        <rect x={11} y={7} width={2} height={3} />
      </g>
      <g fill={STAR_SPARKLE}>
        <rect x={7} y={7} width={1} height={1} />
        <rect x={11} y={7} width={1} height={1} />
      </g>
      <g fill={STAR_BLUSH}>
        <rect x={6} y={10} width={1} height={1} />
        <rect x={13} y={10} width={1} height={1} />
      </g>
      <rect x={1} y={5} width={2} height={1} fill={STAR_SPARK_BLUE} />
      <rect x={17} y={11} width={2} height={1} fill={STAR_SPARK_YELLOW} />
      <rect x={16} y={3} width={1} height={1} fill={STAR_SPARK_GREEN} />
    </svg>
  );
}
