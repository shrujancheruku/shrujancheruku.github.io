// The look and the automatic drain (#206, "The automatic drain"). When the
// switch-on settles (its fade ends, an input cuts it, or the failsafe forfeited
// it) a visitor with no stored choice gets 1.5 s of the effect on
// (`data-switch-on="preview"`), then it drains by itself into the toggle
// (`"drain"`), whose icon pops with a ring as it arrives. Nothing is saved.
// A hand flip of the toggle (the button or E) ends the plan: `leave()`.
import { DIM_BELOW, drainWhole, type Where } from "../lib/crt-flip";
import { loadCrtChoice } from "../lib/themes";
import { startCrtMotion } from "./crt-motion";

/** How long the effect stays on after the switch-on settles, in ms. */
export const LOOK_MS = 1500;
/** The ring's animation, in ms (CSS: `crt-ring` in StatusBar.astro). */
const RING_MS = 600;

/** The toggle's pressed state and tooltip follow this, and the arrival tells it the effect is off. */
export const DRAINED = "crt:drained";

const root = document.documentElement;
const toggle = document.querySelector<HTMLElement>('[data-act="crt"]');

let timer: ReturnType<typeof setTimeout> | undefined;
let over = false;

/** The automatic drain is moving. */
export const draining = (): boolean => root.dataset.switchOn === "drain";

/** The plan is off: a hand flip came, or the drain has arrived. The look never starts after this. */
export function leave(): void {
  over = true;
  clearTimeout(timer);
  timer = undefined;
  if (root.dataset.switchOn === "preview" || draining())
    delete root.dataset.switchOn;
}

function ring(): void {
  if (!toggle) return;
  toggle.removeAttribute("data-ring");
  void toggle.offsetWidth;
  toggle.setAttribute("data-ring", "");
  const end = (): void => toggle.removeAttribute("data-ring");
  toggle.addEventListener("animationend", end, { once: true });
  setTimeout(end, RING_MS + 100);
}

function flicker(at: Where): void {
  if (at.dipping)
    toggle?.setAttribute("aria-pressed", String(at.level >= DIM_BELOW));
  else toggle?.setAttribute("aria-pressed", "true");
}

function drain(): void {
  timer = undefined;
  root.dataset.switchOn = "drain";
  startCrtMotion(
    drainWhole(),
    () => {
      over = true;
      delete root.dataset.switchOn;
      dispatchEvent(new CustomEvent(DRAINED));
      ring();
    },
    flicker,
  );
}

/**
 * The switch-on has settled. A visitor with no stored choice gets the look and
 * the drain; one who kept the effect gets neither.
 */
export function settled(store: Storage | undefined): void {
  if (over || loadCrtChoice(store, "crt") !== null) {
    delete root.dataset.switchOn;
    return;
  }
  root.dataset.switchOn = "preview";
  timer = setTimeout(drain, LOOK_MS);
}
