import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SCRATCH = path.dirname(fileURLToPath(import.meta.url));
fs.mkdirSync(SCRATCH, { recursive: true });

// Crisp, vibrant 18-color DeepSeek Whale-Girl pixel palette
const P = {
  O: "#141933", // crisp dark navy outline
  N: "#212d57", // deep navy dress / tail / fin top
  n: "#344882", // navy mid highlight (tail / dress fold / fin rim)
  D: "#1e44b3", // deep sapphire hair shadow
  B: "#2d66df", // royal blue hair main
  H: "#5998f8", // bright sky-blue hair highlight
  K: "#66beff", // sky-blue ribbon bow
  k: "#3c8ce8", // ribbon bow shade
  C: "#56cbfa", // cyan hair gradient mid
  I: "#9beaff", // ice-cyan hair tips / eye glow
  W: "#ffffff", // pure white lace / eye shine
  L: "#d4e2f7", // lace shadow / fin underside
  S: "#ffe5d4", // light chibi skin
  s: "#f4c4aa", // warm skin shadow
  P: "#ff92a6", // rosy pink cheek blush
  G: "#e5be69", // gold dress buttons & trim
  E: "#162044", // deep eye iris dark
  Y: "#ffd24c", // star / lightbulb / quill gold
  R: "#f25c54", // error red
};

class Canvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.grid = Array.from({ length: h }, () => Array(w).fill(null));
  }
  set(x, y, ch) {
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) {
      this.grid[y][x] = ch;
    }
  }
  get(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
    return this.grid[y][x];
  }
  rect(x, y, w, h, ch) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x + dx, y + dy, ch);
      }
    }
  }
  stamp(ox, oy, rows) {
    rows.forEach((row, dy) => {
      [...row].forEach((ch, dx) => {
        if (ch !== "." && ch !== " ") this.set(ox + dx, oy + dy, ch);
      });
    });
  }
  stampMirrored(ox, oy, rows) {
    const rev = rows.map((r) => [...r].reverse().join(""));
    this.stamp(ox, oy, rev);
  }
  overlayFrom(other) {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const v = other.get(x, y);
        if (v) this.set(x, y, v);
      }
    }
  }
  mirrorHorizontal() {
    const out = new Canvas(this.w, this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        out.set(this.w - 1 - x, y, this.grid[y][x]);
      }
    }
    return out;
  }
  toPaths() {
    const byColor = new Map();
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const ch = this.grid[y][x];
        if (!ch || !P[ch]) {
          x++;
          continue;
        }
        let x2 = x + 1;
        while (x2 < this.w && this.grid[y][x2] === ch) x2++;
        const fill = P[ch];
        if (!byColor.has(fill)) byColor.set(fill, []);
        byColor.get(fill).push(`M${x} ${y}h${x2 - x}v1h-${x2 - x}z`);
        x = x2;
      }
    }
    return [...byColor.entries()]
      .map(([fill, segs]) => `<path fill="${fill}" d="${segs.join("")}"/>`)
      .join("");
  }
}

// 50x40 canvas (center between x=24 and x=25)
// Character body spans y=6..37 (32px, headband to shoes), ahoge y=1..6 => total ~36px tall!
// Inside Squad's 78x51 composer slot with viewBox="-8 -5 66 43" (ratio 1.535 ≈ 78/51):
//   body height = 31/43 * 51 = 36.7px (EXACT match with CodexCloud 36px & Crab 30px!)
//   with ahoge = 36/43 * 51 = 42.7px, leaving headroom for lightbulb / Zzz / sparkles / !
function buildWhaleGirl(opts = {}) {
  const {
    tail = "right",     // "right" | "left"
    face = "idle",      // "idle" | "blink" | "look" | "happy" | "thinking" | "starry" | "waiting" | "sleep" | "error" | "squint" | "dizzy" | "wide"
    arms = "hips",      // "hips" | "wave" | "think" | "write" | "cheer" | "book" | "glass" | "held"
    prop = null,        // null | "bulb" | "zzz" | "question" | "error" | "sparkle" | "bubbles"
  } = opts;

  const W = 50, H = 40;
  const c = new Canvas(W, H);

  // 1. LONG WAVY BACK HAIR (behind dress & tail, symmetrical wavy blue -> cyan -> ice tips)
  c.stamp(9, 15, [
    "....OOBBBBBBBBBBBBBBBBBBBBOO....", // y=15
    "...OBBBBBBBBBBBBBBBBBBBBBBBBO...", // y=16
    "..OBBBDBBBBBBBBBBBBBBBBBBDBBBO..", // y=17
    "..OBBBDDBBBBBBBBBBBBBBBBDDBBBO..", // y=18
    ".OBBBBDDBBBBBBBBBBBBBBBBDDBBBBO.", // y=19
    ".OBBBBDDBBBBBBBBBBBBBBBBDDBBBBO.", // y=20
    ".OBBBCDDBBBBBBBBBBBBBBBBDDCCBBO.", // y=21
    ".OBBCCDDBBBBBBBBBBBBBBBBDDCCBBO.", // y=22
    "OBBCCCIDDBBBBBBBBBBBBBBDDICCCBBO", // y=23
    "OBCCIIDDBBBBBBBBBBBBBBBBDDIIBCBO", // y=24
    ".OCIIO.ODDBBBBBBBBBBBBDD..OIICO.", // y=25
    ".OIIO...OCCBBBBBBBBBBCCO...OIIO.", // y=26
    "..OO.....OCCCCCCCCCCCCO.....OO..", // y=27
    "..........OIIIIIIIIIIO..........", // y=28
    "...........OOOOOOOOOO...........", // y=29
  ]);

  // 2. FORKED DARK-NAVY WHALE TAIL (drawn over lower back hair so the forked fluke is 100% bold!)
  // Right tail occupies x=27..47, y=22..36; Left tail is exact horizontal mirror!
  const tailLayer = new Canvas(W, H);
  tailLayer.stamp(27, 22, [
    ".........OO..........", // y=22 upper fluke tip
    "........ONnO.........", // y=23
    "........ONnnO....OOO.", // y=24 right fluke tip
    "........ONnnO..OONnNO", // y=25
    "........ONnnNOONnnnNO", // y=26
    "........ONNnnnnnnnNO.", // y=27 broad forked fluke
    "........ONNnnnnnnNO..", // y=28
    ".......OONNnnnnNNO...", // y=29 curved tail stem
    "......ONNNnnnnNOO....", // y=30
    "....OONNNnnnnNOO.....", // y=31
    "..OONNNNnnnnNOO......", // y=32
    ".ONNNNNNNNNNOO.......", // y=33
    "ONNNNNNNNNNOO........", // y=34
    ".OOOOOOOOOO..........", // y=35
  ]);
  const activeTail = tail === "left" ? tailLayer.mirrorHorizontal() : tailLayer;
  c.overlayFrom(activeTail);

  // 3. TINY WHITE SOCKS & NAVY MARY JANE SHOES (y=35..38, solid 3px stance!)
  c.stamp(18, 35, [
    ".OWWO....OWWO.", // y=35 socks
    "OONWO....OWNOO", // y=36 shoe strap
    "ONNNO....ONNNO", // y=37 navy shoes
    ".OOO......OOO.", // y=38 sole
  ]);

  // 4. A-LINE DARK-NAVY MAID DRESS + WHITE FRILLY APRON + COLLAR BOW (y=23..36, centered x=13..36)
  c.stamp(13, 23, [
    "......OOWWWWWWWWOO......", // y=23 collar ruffles
    ".....OWWOONNNNOOWWO.....", // y=24 collar bow top
    ".....OWWONNKKNNOWWO.....", // y=25 collar bow + cyan gem
    ".....OWWOOONNOOOWWO.....", // y=26 bodice
    "......ONNWWWWWWNNNO.....", // y=27 white ruffled chest
    "......ONNGGNNNGGNNO.....", // y=28 dark navy waist + gold buttons
    "....OONNNWWWWWWNNNOO....", // y=29 flared skirt + apron top
    "...ONNNNWLWWWWLWNNNNO...", // y=30
    "..ONNNNWWLWWWWLWWNNNNO..", // y=31 apron body
    "..ONNGNWWLWWWWLWWNGNNO..", // y=32 gold skirt bows
    ".ONNNNNWWLWWWWLWWNNNNNO.", // y=33 skirt flare
    ".OWWLLWWLLWWLLWWLLWWLWO.", // y=34 white frilly skirt lace hem
    "..OOOOOOOOOOOOOOOOOOOO..", // y=35 hem outline
  ]);
  // Clean crisp white rounded apron with tiny navy spouting whale emblem!
  c.stamp(20, 29, [
    ".LWWWWWWL.", // y=29
    "LWWWWCWWWL", // y=30 tiny cyan spout
    "WWWWNNNWNL", // y=31 tiny whale head + tail flip
    "WWWWNNNWLL", // y=32 tiny whale belly
    ".LWWWWWWL.", // y=33 apron bottom lace
  ]);

  // 5. WHALE-FIN EARS (gracefully drooping downward-outward pectoral fins, y=14..21!)
  // Left whale fin (x=2..12)
  c.stamp(2, 14, [
    ".........OO", // y=14
    "......OONNO", // y=15
    "....OONnnNO", // y=16
    "..OONNnnnNO", // y=17
    ".ONNnnNLLNO", // y=18
    "ONNLLLLLLOO", // y=19
    ".OOLLLLOO..", // y=20
    "...OOOO....", // y=21
  ]);
  // Right whale fin (x=37..47, exact mirror of left fin!)
  c.stampMirrored(37, 14, [
    ".........OO",
    "......OONNO",
    "....OONnnNO",
    "..OONNnnnNO",
    ".ONNnnNLLNO",
    "ONNLLLLLLOO",
    ".OOLLLLOO..",
    "...OOOO....",
  ]);

  // 6. WHITE FRILLY LACE MAID HEADBAND (100% mathematically centered x=11..38, y=5..14!)
  c.stamp(11, 5, [
    "........OO..OOOO..OO........", // y=5
    "......OOWWOOWWWWOOWWOO......", // y=6
    "....OOWWLLWWLLLLWWLLWWOO....", // y=7
    "...OWWLLOOOOOOOOOOOOLLWWO...", // y=8
    "..OWWLO..............OLWWO..", // y=9
    ".OWWLO................OLWWO.", // y=10
    ".OWLO..................OLWO.", // y=11
    ".OWLO..................OLWO.", // y=12
    ".OWO....................OWO.", // y=13
    "..O......................O..", // y=14
  ]);

  // 7. ROUND CHIBI HEAD, PLUMP CHEEKS & ROYAL-BLUE HAIR BANGS (y=8..24, centered x=13..36)
  c.stamp(13, 8, [
    "......OOOOOOOOOOOO......", // y=8
    "....OOBBBHHHHHHBBBOO....", // y=9 top crown highlight
    "...OBBBHHBBBBBBHHBBBO...", // y=10
    "..OBBHHBBBBBBBBBBHHBBO..", // y=11
    ".OBBBBBBBDBBBBBBDBBBBBO.", // y=12
    ".OBBBBSBBBDBBBDBBBSBBBO.", // y=13 bangs parting
    ".OBBBSSSBBDBBBDBBSSSBBBO", // y=14 forehead + center hair tuft
    ".OBBSSSSSSBBBBBSSSSSSBBO", // y=15 eyes row 1
    ".OBBSSSSSSSBBBSSSSSSSBBO", // y=16 eyes row 2
    ".OBBSSSSSSSSSSSSSSSSSBBO", // y=17 eyes row 3
    ".OCBSSSSSSSSSSSSSSSSSBCO", // y=18 eyes row 4 + upper cheek
    ".OCISSSSSSSSSSSSSSSSICO.", // y=19 cheeks + blush + :3 mouth
    "..OISSSSSSSSSSSSSSSSIO..", // y=20 plump lower cheeks
    "...OIISSSSSSSSSSSSIIO...", // y=21 chin taper
    "....OOOsSSSSSSSSsOOO....", // y=22 chin shadow
    ".......OOOOOOOOOO.......", // y=23 chin outline
  ]);

  // Fluffy framing side hair curls (royal blue -> cyan -> ice-cyan tips, hugging cheeks!)
  c.stamp(10, 17, [
    "..OBO", // y=17
    ".OBBO", // y=18
    ".OBCO", // y=19
    "OBCIO", // y=20
    "OCIIO", // y=21
    ".OIIO", // y=22
    "..OO.", // y=23
  ]);
  c.stampMirrored(35, 17, [
    "..OBO",
    ".OBBO",
    ".OBCO",
    "OBCIO",
    "OCIIO",
    ".OIIO",
    "..OO.",
  ]);

  // Cute sky-blue ribbon bow snugly pinned onto right whale-fin ear base (x=34..40, y=12..16)
  c.stamp(34, 12, [
    ".OO.OO.", // y=12
    "OKKOkKO", // y=13
    "OKkKkKO", // y=14
    "OkkOkkO", // y=15
    ".OO.OO.", // y=16
  ]);

  // 8. GRACEFUL CURVED AHOGE (organic sweeping teardrop arc with curled tip, y=0..8!)
  c.stamp(15, 0, [
    ".....OOOOO......", // y=0
    "...OOBHHBBBO....", // y=1
    "..OBBHOOOOBBO...", // y=2
    ".OBBO......OBO..", // y=3
    ".OBO.......OBO..", // y=4
    ".OBO.......OBO..", // y=5
    "..OO.......OBO..", // y=6
    "..........OBBO..", // y=7
    "...........OO...", // y=8
  ]);
  // Smoothly blend ahoge root into top crown hair
  c.set(26, 8, "B");
  c.set(27, 8, "B");

  // 9. ARMS & HAND POSES (drawn cleanly IN FRONT of side hair so every gesture reads clearly!)
  if (arms === "hips") {
    // Classic proud hands-on-hips!
    c.stamp(14, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
    c.stampMirrored(30, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
  } else if (arms === "wave") {
    // Left hand on hip, right hand raised happily waving!
    c.stamp(14, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
    c.stamp(32, 20, [
      "....OO.",
      "...OSSO",
      "...OSSO",
      "..OWWNO",
      ".ONNNO.",
      "ONNNO..",
      ".OOO...",
    ]);
  } else if (arms === "cheer") {
    // Both little arms raised cheerfully!
    c.stamp(11, 20, [
      ".OO....",
      "OSSO...",
      "OSSO...",
      "ONWWO..",
      ".ONNNO.",
      "..ONNNO",
      "...OOO.",
    ]);
    c.stampMirrored(32, 20, [
      ".OO....",
      "OSSO...",
      "OSSO...",
      "ONWWO..",
      ".ONNNO.",
      "..ONNNO",
      "...OOO.",
    ]);
  } else if (arms === "think") {
    // Left arm on hip, right hand thoughtfully propped at chin!
    c.stamp(14, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
    c.stamp(27, 22, [
      ".OO...",
      "OSSO..",
      "OWWNO.",
      ".ONNNO",
      "..ONNO",
      "...OO.",
    ]);
  } else if (arms === "write") {
    // Left hand on hip, right hand writing with a bright golden stylus/quill!
    c.stamp(14, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
    c.stamp(30, 22, [
      ".......OO",
      "......OYO",
      ".....OYO.",
      ".OO.OYO..",
      "ONNOSSO..",
      "ONWWOO...",
      ".OOO.....",
    ]);
  } else if (arms === "glass") {
    // Exploring with a cute magnifying glass!
    c.stamp(14, 25, [
      "..OO..",
      ".ONNO.",
      "ONNNO.",
      "ONWNO.",
      ".OSSO.",
      "..OO..",
    ]);
    c.stamp(30, 19, [
      "....OOOO.",
      "...OIIWWO",
      "...OIIWIO",
      "...OIIIIO",
      "....OOOO.",
      ".OO.OGO..",
      "ONNOSSO..",
      "ONWWOO...",
      ".OOO.....",
    ]);
  } else if (arms === "book") {
    // Holding an open cyan-cover spellbook / docs!
    c.stamp(17, 25, [
      ".OOOOOO.OOOOOO.",
      "OCWWWWOCWWWWCO.",
      "OCWLLWOCWLLWCO.",
      "OSSWWWOOWWWSSO.",
      ".OOOOOOOOOOOOO.",
    ]);
  } else if (arms === "held") {
    // Cute flailing little arms out to sides when picked up!
    c.stamp(10, 24, [
      "OO....",
      "OSSO..",
      "OWWNO.",
      ".ONNNO",
      "..OOO.",
    ]);
    c.stampMirrored(34, 24, [
      "OO....",
      "OSSO..",
      "OWWNO.",
      ".ONNNO",
      "..OOO.",
    ]);
  }

  // 10. EXPRESSIVE ANIME FACE LAYER (centered cleanly: left eye x=17..20, right eye x=29..32, y=15..18)
  const lx = 17, rx = 29, ey = 15, mx = 23, my = 19;

  // Soft rosy pink cheek blush
  c.rect(16, 19, 2, 1, "P");
  c.rect(32, 19, 2, 1, "P");

  const drawCatMouth = (open = false) => {
    c.set(mx, my, "O");
    c.set(mx + 1, my + 1, "O");
    c.set(mx + 2, my, "O");
    c.set(mx + 3, my + 1, "O");
    c.set(mx + 4, my, "O");
    if (open) {
      c.set(mx + 1, my + 2, "P");
      c.set(mx + 2, my + 1, "P");
      c.set(mx + 3, my + 2, "P");
    }
  };

  if (face === "idle" || face === "look") {
    const dx = face === "look" ? 1 : 0;
    const dy = face === "look" ? 1 : 0;
    // Sparkling anime blue-to-cyan eyes (4x4 with curved top lash & 1px outer wing!)
    for (const [idx, ex] of [lx, rx].entries()) {
      // Curved upper eyelash
      c.rect(ex, ey, 4, 1, "O");
      c.set(idx === 0 ? ex - 1 : ex + 4, ey + 1, "O"); // cute tiny eyelash flick
      // Deep navy iris
      c.rect(ex, ey + 1, 4, 2, "E");
      // Royal-blue mid + glowing ice-cyan bottom iris
      c.rect(ex + 1, ey + 2, 2, 1, "B");
      c.rect(ex + 1, ey + 3, 2, 1, "I");
      // Subtle lower-outer sclera pixel
      c.set(idx === 0 ? ex : ex + 3, ey + 3, "W");
      // Crisp white specular glint
      c.set(ex + 1 + dx * (idx === 0 ? 1 : 0), ey + 1 + dy, "W");
      c.set(ex + 3, ey + 2, "I");
    }
    if (face === "look") {
      // Curious little "o" mouth looking down at composer
      c.set(mx + 1, my, "O");
      c.set(mx + 2, my, "O");
      c.set(mx + 1, my + 1, "P");
      c.set(mx + 2, my + 1, "P");
    } else {
      drawCatMouth(false);
    }
  } else if (face === "blink") {
    c.rect(lx, ey + 2, 4, 1, "O");
    c.rect(rx, ey + 2, 4, 1, "O");
    drawCatMouth(false);
  } else if (face === "happy") {
    // Joyful ^ ^ curved smile eyes + rosy blush + open cat smile!
    for (const ex of [lx, rx]) {
      c.set(ex, ey + 2, "O");
      c.set(ex + 1, ey + 1, "O");
      c.set(ex + 2, ey + 1, "O");
      c.set(ex + 3, ey + 2, "O");
    }
    c.rect(16, 19, 3, 1, "P");
    c.rect(31, 19, 3, 1, "P");
    drawCatMouth(true);
  } else if (face === "thinking") {
    // Thoughtful upward-glancing eyes + determined tiny brow + pensive "~" mouth
    c.set(lx + 2, ey - 1, "O");
    c.set(rx + 1, ey - 1, "O");
    for (const ex of [lx, rx]) {
      c.rect(ex, ey, 4, 1, "O");
      c.rect(ex, ey + 1, 4, 2, "E");
      c.set(ex + 2, ey + 1, "W");
      c.rect(ex + 1, ey + 2, 2, 1, "C");
      c.rect(ex, ey + 3, 4, 1, "W");
    }
    c.set(mx + 1, my + 1, "O");
    c.set(mx + 2, my, "O");
    c.set(mx + 3, my + 1, "O");
  } else if (face === "starry") {
    // Sparkling starry eyes ✦_✦ (working / coding / inspired!)
    for (const ex of [lx, rx]) {
      c.rect(ex, ey, 4, 1, "O");
      c.rect(ex, ey + 1, 4, 3, "E");
      c.set(ex + 1, ey + 1, "W");
      c.set(ex + 2, ey + 1, "Y");
      c.set(ex + 1, ey + 2, "Y");
      c.set(ex + 2, ey + 2, "W");
      c.set(ex + 1, ey + 3, "I");
      c.set(ex + 2, ey + 3, "I");
    }
    drawCatMouth(false);
  } else if (face === "waiting") {
    // Expectant slightly-blinking eyes + bright catchlight + cute pouty mouth
    for (const [idx, ex] of [lx, rx].entries()) {
      c.rect(ex, ey, 4, 1, "O");
      c.rect(ex, ey + 1, 4, 2, "E");
      c.rect(ex + 1, ey + 2, 2, 1, "B");
      c.rect(ex + 1, ey + 3, 2, 1, "I");
      c.set(ex + 1, ey + 1, "W");
      c.set(idx === 0 ? ex : ex + 3, ey + 3, "W");
    }
    c.rect(mx + 1, my + 1, 3, 1, "O");
  } else if (face === "sleep") {
    // Peaceful sleepy curved eyes u u + soft little breathing 'o'
    for (const ex of [lx, rx]) {
      c.set(ex, ey + 2, "O");
      c.set(ex + 1, ey + 3, "O");
      c.set(ex + 2, ey + 3, "O");
      c.set(ex + 3, ey + 2, "O");
    }
    c.set(mx + 2, my + 1, "O");
  } else if (face === "squint") {
    // Dragged >_< squeezed eyes + flustered wavy mouth!
    c.set(lx, ey + 1, "O"); c.set(lx + 1, ey + 1, "O");
    c.set(lx + 2, ey + 2, "O");
    c.set(lx, ey + 3, "O"); c.set(lx + 1, ey + 3, "O");

    c.set(rx + 2, ey + 1, "O"); c.set(rx + 3, ey + 1, "O");
    c.set(rx + 1, ey + 2, "O");
    c.set(rx + 2, ey + 3, "O"); c.set(rx + 3, ey + 3, "O");

    c.set(mx, my + 1, "O");
    c.set(mx + 1, my, "O");
    c.set(mx + 2, my + 1, "O");
    c.set(mx + 3, my, "O");
    c.set(mx + 4, my + 1, "O");
  } else if (face === "dizzy" || face === "error") {
    const col = face === "error" ? "R" : "O";
    for (const ex of [lx, rx]) {
      c.set(ex, ey + 1, col); c.set(ex + 3, ey + 1, col);
      c.set(ex + 1, ey + 2, col); c.set(ex + 2, ey + 2, col);
      c.set(ex, ey + 3, col); c.set(ex + 3, ey + 3, col);
    }
    c.set(mx + 1, my + 1, "O");
    c.set(mx + 2, my, "O");
    c.set(mx + 3, my + 1, "O");
  } else if (face === "wide") {
    // Shocked O_O wide white eyes + open O mouth!
    for (const ex of [lx, rx]) {
      c.rect(ex, ey, 4, 4, "O");
      c.rect(ex + 1, ey + 1, 2, 2, "W");
      c.set(ex + 1, ey + 2, "O");
    }
    c.rect(mx + 1, my, 3, 2, "O");
    c.set(mx + 2, my + 1, "P");
  }

  // 11. FLOATING OVERLAY PROPS (upper right corner x=41..49, y=1..12)
  if (prop === "bulb") {
    c.stamp(41, 1, [
      ".OOOO.",
      "OYWYYO",
      "OYWYYO",
      "OYYYYO",
      ".OYYO.",
      ".OLLO.",
      "..OO..",
    ]);
  } else if (prop === "zzz") {
    c.stamp(41, 2, [
      "CCCC",
      "..C.",
      ".C..",
      "CCCC",
    ]);
    c.stamp(45, 0, [
      "III",
      ".I.",
      "III",
    ]);
  } else if (prop === "question") {
    c.stamp(42, 1, [
      ".YYY.",
      "Y...Y",
      "...Y.",
      "..Y..",
      ".....",
      "..Y..",
    ]);
  } else if (prop === "error") {
    c.stamp(43, 1, [
      "RR",
      "RR",
      "RR",
      "RR",
      "..",
      "RR",
    ]);
  } else if (prop === "sparkle") {
    // Golden 4-point star + cyan water droplet!
    c.stamp(41, 1, [
      "..Y..",
      "..Y..",
      "YYWYY",
      "..Y..",
      "..Y..",
    ]);
    c.stamp(46, 7, [
      ".C.",
      "CWC",
      ".C.",
    ]);
  } else if (prop === "bubbles") {
    c.stamp(41, 2, [
      "...II.",
      "..IWI.",
      "...II.",
      ".CC...",
      ".CC...",
      "C.....",
    ]);
  }

  return c;
}

const variants = [
  { id: "idle_right", label: "待机（鲸尾朝右）", opts: { tail: "right", face: "idle", arms: "hips" } },
  { id: "idle_left", label: "待机（鲸尾朝左）", opts: { tail: "left", face: "idle", arms: "hips" } },
  { id: "hover_wave", label: "悬停挥手 ^ω^", opts: { tail: "left", face: "happy", arms: "wave", prop: "sparkle" } },
  { id: "thinking", label: "深度思考", opts: { tail: "right", face: "thinking", arms: "think", prop: "bulb" } },
  { id: "writing", label: "写代码中 ✦_✦", opts: { tail: "left", face: "starry", arms: "write", prop: "bubbles" } },
  { id: "exploring", label: "查阅探索", opts: { tail: "right", face: "idle", arms: "glass" } },
  { id: "sorting", label: "翻书整理", opts: { tail: "left", face: "thinking", arms: "book" } },
  { id: "cheer", label: "灵感/完成欢呼", opts: { tail: "right", face: "happy", arms: "cheer", prop: "sparkle" } },
  { id: "waiting", label: "等待确认 ?", opts: { tail: "right", face: "waiting", arms: "hips", prop: "question" } },
  { id: "sleep", label: "打盹 Zzz", opts: { tail: "right", face: "sleep", arms: "hips", prop: "zzz" } },
  { id: "squint", label: "拎起 >_<", opts: { tail: "left", face: "squint", arms: "held" } },
  { id: "wide", label: "拎起震惊 O_O", opts: { tail: "right", face: "wide", arms: "held" } },
  { id: "dizzy", label: "拎起晕晕 x_x", opts: { tail: "left", face: "dizzy", arms: "held" } },
  { id: "error", label: "出错告警 !", opts: { tail: "left", face: "error", arms: "held", prop: "error" } },
];

// Export SVGs & render 5x3 contact sheet for visual QA!
const exported = variants.map((v) => {
  const c = buildWhaleGirl(v.opts);
  return { ...v, w: c.w, h: c.h, paths: c.toPaths() };
});
fs.writeFileSync(path.join(SCRATCH, "compact_variants.json"), JSON.stringify(exported));

const cellW = 56, cellH = 44;
const cols = 5, rows = 3;
let sheetInner = `<rect width="${cols * cellW}" height="${rows * cellH}" fill="#1b1e28"/>`;
exported.forEach((v, i) => {
  const gx = (i % cols) * cellW + 3;
  const gy = Math.floor(i / cols) * cellH + 2;
  sheetInner += `<g transform="translate(${gx} ${gy})">${v.paths}</g>`;
});
const sheetSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * cellW} ${rows * cellH}" shape-rendering="crispEdges">${sheetInner}</svg>`;
const sheetSvgPath = path.join(SCRATCH, "compact_sheet_v2.svg");
const sheetPngPath = path.join(SCRATCH, "compact_sheet_v2.png");
fs.writeFileSync(sheetSvgPath, sheetSvg);
execFileSync("rsvg-convert", ["-w", "1120", sheetSvgPath, "-o", sheetPngPath]);
console.log("Rendered", sheetPngPath, "variants:", exported.length);
