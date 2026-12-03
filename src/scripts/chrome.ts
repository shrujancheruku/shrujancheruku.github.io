// The status bar's right side: the theme menu and T, the crt effect toggle and
// E, the clock, and the shortcut tooltips written out until the first
// interaction. Home and contact (H, C) are handled by the window manager.
import { interpretKey } from "../lib/keys";
import {
  isThemeName,
  loadTheme,
  nextTheme,
  saveCrt,
  saveTheme,
  type ThemeName,
} from "../lib/themes";
import { pressCrt } from "./crt-motion";
import { DRAINED, draining, leave } from "./look";
import { addresses } from "./page-data";

const root = document.documentElement;
const store = (() => {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
})();

const menu = document.getElementById("themes");
const themeButton =
  document.querySelector<HTMLButtonElement>('[data-act="theme"]');
const crtButton = document.querySelector<HTMLButtonElement>('[data-act="crt"]');

let theme: ThemeName = loadTheme(store);
// the effect as the head script's decision started it (src/lib/switch-on.ts)
let crt = root.dataset.crt === "on";

function showTheme(): void {
  root.dataset.theme = theme;
  for (const el of document.querySelectorAll("[data-theme-name]"))
    el.textContent = theme;
  for (const b of document.querySelectorAll<HTMLElement>("[data-theme-set]"))
    b.setAttribute("aria-checked", String(b.dataset.themeSet === theme));
}

function setTheme(next: ThemeName): void {
  theme = next;
  saveTheme(store, theme);
  showTheme();
}

/** The toggle's own state: pressed, and the tooltip's "on" or "off". The screen follows it by moving (src/scripts/crt-motion.ts). */
function showCrt(): void {
  crtButton?.setAttribute("aria-pressed", String(crt));
  for (const el of document.querySelectorAll("[data-crt-state]"))
    el.textContent = crt ? "on" : "off";
}

function setMenu(open: boolean): void {
  menu?.setAttribute("data-open", String(open));
  themeButton?.setAttribute("aria-expanded", String(open));
}

themeButton?.addEventListener("click", (e) => {
  e.stopPropagation();
  setMenu(menu?.getAttribute("data-open") !== "true");
});
menu?.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLElement>("[data-theme-set]");
  const name = b?.dataset.themeSet;
  if (isThemeName(name)) setTheme(name);
});
document.addEventListener("click", (e) => {
  if (!(e.target as Element).closest("#themes")) setMenu(false);
});
/** A flip of the toggle (the button or E): the only write of the crt choice. The toggle and the choice change on the press; the screen drains or fills. */
function flipCrt(): void {
  // the automatic drain leaves the toggle's state on until it arrives; a press then turns it round
  crt = pressCrt(draining() ? false : crt);
  leave();
  saveCrt(store, crt);
  showCrt();
}

crtButton?.addEventListener("click", flipCrt);
// the automatic drain has arrived: the effect is off, and nothing is saved
addEventListener(DRAINED, () => {
  crt = false;
  showCrt();
});

addEventListener("keydown", (e: KeyboardEvent) => {
  const t = e.target;
  if (
    t instanceof HTMLElement &&
    t.matches("input, textarea, select, [contenteditable]")
  )
    return;
  if (e.key === "Escape") return setMenu(false);
  const command = interpretKey(e, 5);
  if (!command || e.repeat) return;
  if (command.type === "theme") setTheme(nextTheme(theme));
  else if (command.type === "crt") flipCrt();
});

// ---- the clock (hidden on touch by CSS)
const clock = document.querySelector("[data-clock]");
const tick = (): void => {
  if (clock)
    clock.textContent = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
};
tick();
setInterval(tick, 10_000);

// ---- until the first interaction the shortcuts are written out
const wake = (): void => {
  document.body.classList.remove("idle");
  for (const type of ["pointerdown", "keydown", "wheel", "touchstart"])
    removeEventListener(type, wake, true);
};
for (const type of ["pointerdown", "keydown", "wheel", "touchstart"])
  addEventListener(type, wake, { capture: true, passive: true });

// ---- the cue to move between steps: its text for this device, and the edges
// a step cannot go past (the first screen of the first step, the last of the last)
const cue = document.querySelector<HTMLElement>("[data-cue]");
const cueText = cue?.querySelector<HTMLElement>("[data-cue-text]");
const area = document.querySelector<HTMLElement>("main.area");
const swiping = matchMedia("(hover: none) and (max-width: 760px)");
const lastStep: number = (addresses?.data.byStep.length ?? 1) - 1;

function showCue(): void {
  if (!cue || !area) return;
  if (cueText)
    cueText.textContent =
      (swiping.matches ? cueText.dataset.touch : cueText.dataset.keys) ?? "";
  const step = Number(area.dataset.step ?? 0);
  const screen = Number(area.dataset.screen ?? 0);
  const screens = Number(area.dataset.screens ?? 1);
  cue.dataset.edge =
    step === 0 && screen === 0
      ? "first"
      : step >= lastStep && screen >= screens - 1
        ? "last"
        : "";
}
if (area)
  new MutationObserver(showCue).observe(area, {
    attributes: true,
    attributeFilter: ["data-step", "data-screen", "data-screens"],
  });
swiping.addEventListener("change", showCue);
showCue();

showTheme();
showCrt();
