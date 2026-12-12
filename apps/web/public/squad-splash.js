// Squad launch animation. Runs before the app bundle so the first frame already has it.
// The overlay plays the puzzle click once, then opens into the app if it has mounted,
// or fades onto the matching static boot logo if it is still starting.
(() => {
  if (window.desktopBridge?.isMenuBarUsagePopover) return;
  const root = document.getElementById("root");
  if (!root || !document.getElementById("boot-shell")) return;
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  } catch {}

  // Contact lands at 62% of the 760ms animation after its 60ms delay; the settle ends at 820ms.
  const SNAP_DONE_MS = 820;
  // After the click, wait this long for the app before handing over to the boot shell.
  const MOUNT_GRACE_MS = 1500;
  const SEAM_X = 624.5;

  const spark = (y, angle) => {
    const radians = (angle * Math.PI) / 180;
    const x1 = SEAM_X + Math.cos(radians) * 30;
    const y1 = y + Math.sin(radians) * 30;
    const x2 = SEAM_X + Math.cos(radians) * 110;
    const y2 = y + Math.sin(radians) * 110;
    return `<path class="squad-splash-spark" d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
  };

  const splash = document.createElement("div");
  splash.id = "squad-splash";
  splash.setAttribute("aria-hidden", "true");
  splash.innerHTML = `<svg viewBox="167 243 920 759" xmlns="http://www.w3.org/2000/svg">
<g class="squad-splash-art">
<g class="piece-orange"><path fill="#EE7D48" d="M197 390H588A30 30 0 0 1 618 420V551A12.6 12.6 0 0 0 638.2 561A74 74 0 1 1 638.2 679A12.6 12.6 0 0 0 618 689V825A30 30 0 0 1 588 855H461.5A8 8 0 0 1 454.4 843.2A73 73 0 1 0 325.6 843.2A8 8 0 0 1 318.5 855H197A30 30 0 0 1 167 825V420A30 30 0 0 1 197 390Z"/>
<rect x="284" y="556" width="57" height="73" rx="10" fill="#2C221F"/>
<rect x="464" y="556" width="57" height="73" rx="10" fill="#2C221F"/></g>
<g class="piece-blue"><path fill="#0062F8" d="M661 390H743.1A14 14 0 0 0 755.6 369.6A87 87 0 1 1 910.4 369.6A14 14 0 0 0 922.9 390H1057A30 30 0 0 1 1087 420V825A30 30 0 0 1 1057 855H922.9A14 14 0 0 0 910.4 875.4A87 87 0 1 1 755.6 875.4A14 14 0 0 0 743.1 855H661A30 30 0 0 1 631 825V689A86.5 86.5 0 1 0 631 551V420A30 30 0 0 1 661 390Z"/>
<path d="M824 548L890 591L824 634M926 639H1001" fill="none" stroke="#FFFFFF" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/></g>
</g>
${[-60, -90, -120].map((angle) => spark(390, angle)).join("")}
${[60, 90, 120].map((angle) => spark(855, angle)).join("")}
</svg>`;
  document.body.appendChild(splash);

  let finished = false;
  let snapped = false;
  let graceTimer = 0;
  const finish = (className) => {
    if (finished) return;
    finished = true;
    observer.disconnect();
    clearTimeout(graceTimer);
    if (className === null) {
      splash.remove();
      return;
    }
    splash.classList.add(className);
    setTimeout(() => splash.remove(), 400);
  };
  const check = () => {
    // A boot failure must be readable at once.
    if (document.getElementById("boot-error")) return finish(null);
    // React replaces the boot shell when the app mounts.
    const mounted = !document.getElementById("boot-shell");
    if (snapped && mounted) finish("is-opening");
  };
  const observer = new MutationObserver(check);
  observer.observe(root, { childList: true, subtree: true });

  setTimeout(() => {
    snapped = true;
    check();
    if (!finished) graceTimer = setTimeout(() => finish("is-revealing"), MOUNT_GRACE_MS);
  }, SNAP_DONE_MS);
})();
