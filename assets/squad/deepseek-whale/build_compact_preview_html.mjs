import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

const SCRATCH = path.dirname(fileURLToPath(import.meta.url));
const variants = JSON.parse(fs.readFileSync(path.join(SCRATCH, "compact_variants.json"), "utf8"));
const byId = Object.fromEntries(variants.map((v) => [v.id, v]));

// Real Claude Crab SVG (exact from Crab.tsx: viewBox="-2 -7 26 17", 78x51)
const CRAB_SVG = `<svg viewBox="-2 -7 26 17" width="78" height="51" shape-rendering="crispEdges">
  <g fill="#d97757">
    <rect x="4" y="8" width="1" height="2"/><rect x="6" y="8" width="1" height="2"/>
    <rect x="11" y="8" width="1" height="2"/><rect x="13" y="8" width="1" height="2"/>
    <rect x="3" y="0" width="12" height="2"/><rect x="3" y="2" width="2" height="2"/>
    <rect x="6" y="2" width="6" height="2"/><rect x="13" y="2" width="2" height="2"/>
    <rect x="2" y="4" width="14" height="2"/><rect x="3" y="6" width="12" height="2"/>
    <rect x="1" y="4" width="1" height="2"/><rect x="16" y="4" width="1" height="2"/>
    <rect x="5" y="2" width="1" height="2" fill="#2b2a27"/><rect x="12" y="2" width="1" height="2" fill="#2b2a27"/>
  </g>
</svg>`;

// Real Codex Cloud SVG (exact from CodexCloud.tsx: viewBox="-6 -7 52 34", 78x51)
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
].map((row, y) => row.replaceAll(".", (_ch, x) => ((y === 8 || y === 17) && (x === 9 || x === 22) ? "B" : ".")));
const CLOUD_COLORS = { O: "#131926", H: "#88aeff", B: "#5a84f8", D: "#3a5ed6", S: "#1b2648", s: "#223059" };
const cloudRects = CLOUD_ROWS.flatMap((row, r) =>
  [...row].flatMap((ch, c) => (ch === "." ? [] : [`<rect x="${2 + c}" y="${3 + r}" width="1" height="1" fill="${CLOUD_COLORS[ch]}"/>`]))
).join("");
const CODEX_SVG = `<svg viewBox="-6 -7 52 34" width="78" height="51" shape-rendering="crispEdges">
  <rect x="10" y="24" width="4" height="2" fill="#466ce4"/><rect x="9" y="24" width="1" height="2" fill="#131926"/><rect x="14" y="24" width="1" height="2" fill="#131926"/><rect x="10" y="26" width="4" height="1" fill="#131926"/>
  <rect x="20" y="24" width="4" height="2" fill="#466ce4"/><rect x="19" y="24" width="1" height="2" fill="#131926"/><rect x="24" y="24" width="1" height="2" fill="#131926"/><rect x="20" y="26" width="4" height="1" fill="#131926"/>
  ${cloudRects}
  <g fill="#9ef5ff">
    <rect x="13" y="13" width="2" height="1"/><rect x="14" y="14" width="2" height="1"/><rect x="15" y="15" width="2" height="1"/>
    <rect x="14" y="16" width="2" height="1"/><rect x="13" y="17" width="2" height="1"/><rect x="19" y="17" width="5" height="2"/>
  </g>
</svg>`;

// Real Gemini Star SVG (compact from GeminiStar.tsx: viewBox="0 0 52 34", 78x51)
const STAR_MASK = [
  "...........O...........","..........O#O..........","..........O#O..........",".........O###O.........",
  "........O#####O........",".......O#######O.......","......O#########O......","....OO###########OO....",
  "..OO###############OO..",".O###################O.","O#####################O",".O###################O.",
  "..OO###############OO..","....OO###########OO....","......O#########O......",".......O#######O.......",
  "........O#####O........",".........O###O.........","..........O#O..........","..........O#O..........","...........O...........",
];
const ANCHORS = [[0.1,0.36,[255,77,66],2.6],[0.24,0.8,[255,200,26],2.6],[0.64,0.9,[47,209,98],2.6],[0.88,0.48,[56,139,255],2.6],[0.5,0.06,[88,168,255],2.6],[0.5,0.5,[245,249,255],3.2]];
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const sampleStar = (u, v) => {
  let wr=0, wg=0, wb=0, ws=0;
  for (const [au, av, [r,g,b], p] of ANCHORS) {
    const w = 1 / (Math.hypot(u - au, v - av) ** p + 0.045);
    wr += r*w; wg += g*w; wb += b*w; ws += w;
  }
  const gloss = Math.max(0, 1 - Math.hypot(u - 0.36, v - 0.28) * 2.1) * 24;
  const shade = Math.max(0, u * 0.45 + v * 0.55 - 0.62) * 58;
  return "#" + [wr/ws+gloss-shade, wg/ws+gloss-shade, wb/ws+gloss-shade*0.7].map(c => clamp(c).toString(16).padStart(2,"0")).join("");
};
const starRects = STAR_MASK.flatMap((row, r) => [...row].flatMap((ch, c) => ch === "." ? [] : [`<rect x="${15+c}" y="${4+r}" width="1" height="1" fill="${ch==="O"?"#1a2033":sampleStar(c/20,r/20)}"/>`])).join("");
const GEMINI_SVG = `<svg viewBox="0 0 52 34" width="78" height="51" shape-rendering="crispEdges">
  <rect x="20" y="31" width="12" height="1" fill="#6b7280"/><rect x="22" y="32" width="8" height="1" fill="#6b7280" opacity="0.5"/>
  ${starRects}
  <rect x="21" y="16" width="2" height="1" fill="#ff7e9d" opacity="0.85"/><rect x="30" y="16" width="2" height="1" fill="#ff7e9d" opacity="0.85"/>
  <rect x="23" y="13" width="2" height="3" fill="#141929"/><rect x="28" y="13" width="2" height="3" fill="#141929"/>
  <rect x="23" y="13" width="1" height="1" fill="#ffffff"/><rect x="28" y="13" width="1" height="1" fill="#ffffff"/>
</svg>`;

// New Compact Whale Girl SVG seated in EXACT Squad 78x51 slot!
// viewBox="-11 -8 72 47" => 72/47 = 1.5319 ≈ 78/51 = 1.5294!
// Character shoes at y=38 => maps to y = (38+8)/47 * 51 = 49.9px (EXACT baseline with Crab 51px & CodexCloud 49.5px!)
// Headband y=5..38 => 33/47 * 51 = 35.8px (EXACT visual height of CodexCloud 36px & Crab 30px!)
// Including curved ahoge y=0..38 => 38/47 * 51 = 41.2px, leaving crisp headroom for props!
function whaleSvg(id, w = 78, h = 51, vb = "-11 -8 72 47", extraClass = "") {
  return `<svg class="${extraClass}" viewBox="${vb}" width="${w}" height="${h}" shape-rendering="crispEdges"><use href="#vg-${id}"/></svg>`;
}

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 4px;
    font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, sans-serif);
    color: var(--foreground, #1e2433);
    background: transparent;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .panel {
    background: var(--card, #181a22);
    border: 1px solid var(--border, #2c3040);
    border-radius: var(--radius, 12px);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .panel-header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .panel-title {
    font-size: 13.5px;
    font-weight: 650;
    margin: 0;
  }
  .panel-sub {
    font-size: 11.5px;
    color: var(--muted-foreground, #94a3b8);
    font-family: var(--font-mono, ui-monospace, monospace);
  }
  /* Lineup bar simulating the real composer edge */
  .lineup-stage {
    display: flex;
    align-items: flex-end;
    justify-content: space-around;
    gap: 10px;
    padding: 14px 12px 0;
    border-radius: calc(var(--radius, 12px) - 3px);
    background: var(--muted, #11131a);
    border-bottom: 2px solid var(--border, #2c3040);
    overflow-x: auto;
  }
  .mascot-slot {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding-bottom: 8px;
  }
  .mascot-baseline {
    display: flex;
    align-items: flex-end;
    height: 51px;
    border-bottom: 1px dashed rgba(148, 163, 184, 0.35);
  }
  .mascot-name {
    font-size: 11px;
    color: var(--muted-foreground, #94a3b8);
    white-space: nowrap;
  }
  .mascot-slot.highlight .mascot-name {
    color: #6ea4ff;
    font-weight: 600;
  }
  /* Interactive showcase */
  .interactive-wrap {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 14px;
    align-items: center;
  }
  @media (max-width: 580px) {
    .interactive-wrap { grid-template-columns: 1fr; }
  }
  .hero-box {
    background: var(--muted, #11131a);
    border-radius: calc(var(--radius, 12px) - 3px);
    padding: 14px 10px 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .hero-canvas {
    height: 116px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .ctrl-row {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    align-items: center;
  }
  .ctrl-label {
    font-size: 11px;
    color: var(--muted-foreground, #94a3b8);
    margin-right: 4px;
    font-weight: 600;
  }
  button.chip {
    font-family: inherit;
    font-size: 11.5px;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border, #2c3040);
    background: var(--secondary, #232736);
    color: var(--foreground, #e2e8f0);
    cursor: pointer;
    transition: background 0.12s, border-color 0.12s;
  }
  button.chip:hover {
    border-color: #4d6bfe;
  }
  button.chip.active {
    background: #4d6bfe;
    border-color: #4d6bfe;
    color: #ffffff;
  }
  /* Pose Gallery Grid */
  .gallery {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 7px;
  }
  @media (max-width: 680px) {
    .gallery { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
  .pose-tile {
    background: var(--muted, #11131a);
    border: 1px solid transparent;
    border-radius: 8px;
    padding: 8px 4px 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    cursor: pointer;
  }
  .pose-tile:hover, .pose-tile.active {
    border-color: #4d6bfe;
  }
  .pose-label {
    font-size: 10px;
    color: var(--muted-foreground, #94a3b8);
    text-align: center;
    line-height: 1.2;
  }
  .badge-ring {
    width: 36px;
    height: 36px;
    border-radius: 999px;
    border: 2.5px solid #4d6bfe;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--card, #181a22);
    overflow: hidden;
  }
  .tail-wag-wrap {
    position: relative;
    width: 78px;
    height: 51px;
  }
  .tail-wag-wrap svg {
    position: absolute;
    inset: 0;
  }
  @keyframes showA { 0%, 49.9% { opacity: 1; } 50%, 100% { opacity: 0; } }
  @keyframes showB { 0%, 49.9% { opacity: 0; } 50%, 100% { opacity: 1; } }
  .wag-a { animation: showA 1.1s steps(1, end) infinite; }
  .wag-b { animation: showB 1.1s steps(1, end) infinite; }
  svg {
    image-rendering: pixelated;
    shape-rendering: crispEdges;
    display: block;
    filter: drop-shadow(0 0 0.8px rgba(155, 234, 255, 0.16));
  }
</style>
</head>
<body>
<svg xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">
  <defs>
    ${variants.map((v) => `<g id="vg-${v.id}">${v.paths}</g>`).join("\n")}
  </defs>
</svg>

<!-- 1. Real 1:1 51px Squad Lineup Size Alignment -->
<div class="panel">
  <div class="panel-header">
    <h3 class="panel-title">1. 输入框 1:1 实景对齐对比（51px 高度同基线）</h3>
    <span class="panel-sub">精简 50×40 网格 · 本体高 ~36px（对齐螃蟹 30px / 小蓝云 36px）</span>
  </div>
  <div class="lineup-stage">
    <div class="mascot-slot">
      <div class="mascot-baseline">${CRAB_SVG}</div>
      <span class="mascot-name">Claude 螃蟹</span>
    </div>
    <div class="mascot-slot">
      <div class="mascot-baseline">${CODEX_SVG}</div>
      <span class="mascot-name">Codex 小蓝云</span>
    </div>
    <div class="mascot-slot">
      <div class="mascot-baseline">${GEMINI_SVG}</div>
      <span class="mascot-name">Gemini 四色星</span>
    </div>
    <div class="mascot-slot highlight">
      <div class="mascot-baseline">
        <div class="tail-wag-wrap">
          ${whaleSvg("idle_right", 78, 51, "-11 -8 72 47", "wag-a")}
          ${whaleSvg("idle_left", 78, 51, "-11 -8 72 47", "wag-b")}
        </div>
      </div>
      <span class="mascot-name">DeepSeek 小鲸娘（左右摇尾）</span>
    </div>
    <div class="mascot-slot">
      <div class="mascot-baseline" style="align-items:center;border-bottom:none;">
        <div class="badge-ring">
          ${whaleSvg("idle_right", 30, 26, "7 0 36 27")}
        </div>
      </div>
      <span class="mascot-name">侧栏 40px 环</span>
    </div>
  </div>
</div>

<!-- 2. Interactive Stage + 14-Pose / Expression Gallery -->
<div class="panel">
  <div class="panel-header">
    <h3 class="panel-title">2. 正面精简版 · 左右鲸尾 + 14 种动作与表情图鉴（点击可实时放大预览）</h3>
    <span class="panel-sub" id="active-caption">当前：待机（鲸尾朝右）</span>
  </div>
  <div class="interactive-wrap">
    <div class="hero-box">
      <div class="hero-canvas" id="hero-stage">
        ${whaleSvg("idle_right", 140, 112, "0 0 50 40")}
      </div>
      <div class="ctrl-row" style="justify-content:center;">
        <button class="chip active" id="btn-wag" onclick="toggleWag()">自动摇尾：开</button>
      </div>
    </div>
    <div class="gallery" id="gallery">
      ${variants
        .map(
          (v, idx) => `
      <div class="pose-tile ${idx === 0 ? "active" : ""}" data-id="${v.id}" data-label="${v.label}" onclick="selectPose('${v.id}', '${v.label}')">
        ${whaleSvg(v.id, 56, 45, "0 0 50 40")}
        <span class="pose-label">${v.label}</span>
      </div>`
        )
        .join("")}
    </div>
  </div>
</div>

<script>
let autoWag = true;
let wagTick = 0;
let currentId = "idle_right";
const hero = document.getElementById("hero-stage");
const caption = document.getElementById("active-caption");
const wagBtn = document.getElementById("btn-wag");

function renderHero(id) {
  hero.innerHTML = '<svg viewBox="0 0 50 40" width="140" height="112" shape-rendering="crispEdges"><use href="#vg-' + id + '"/></svg>';
}

function selectPose(id, label) {
  autoWag = false;
  wagBtn.classList.remove("active");
  wagBtn.textContent = "自动摇尾：关";
  currentId = id;
  renderHero(id);
  caption.textContent = "当前：" + label;
  document.querySelectorAll(".pose-tile").forEach(el => {
    el.classList.toggle("active", el.dataset.id === id);
  });
}

function toggleWag() {
  autoWag = !autoWag;
  wagBtn.classList.toggle("active", autoWag);
  wagBtn.textContent = autoWag ? "自动摇尾：开" : "自动摇尾：关";
  if (autoWag) {
    caption.textContent = "当前：待机自动左右摇尾";
    document.querySelectorAll(".pose-tile").forEach(el => el.classList.remove("active"));
  }
}

setInterval(() => {
  if (!autoWag) return;
  wagTick = 1 - wagTick;
  renderHero(wagTick === 0 ? "idle_right" : "idle_left");
}, 750);
</script>
</body>
</html>`;

const outPath = path.join(SCRATCH, "whale-girl-compact-preview.html");
fs.writeFileSync(outPath, html);
console.log("Wrote", outPath, "bytes:", html.length);
