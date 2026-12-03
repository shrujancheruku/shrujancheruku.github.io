// The crt effect's drain and fill on the page (#206, "The drain and the fill").
// The motion itself is src/lib/crt-flip.ts; this draws it, frame by frame:
//   - the shape is a soft `mask-image` on the crt canvas, a circle centred on
//     the crt toggle (a clip-path would cut the brightness lift to its box);
//   - the dips are the canvas's opacity;
//   - the text glow and the glass cannot follow a shape: html[data-crt-glow]
//     switches them off below half strength in the dips and fades them over
//     the run-out (CSS in Desktop.astro, timed by --crt-fade);
//   - while it moves, html[data-crt-motion] is "drain" or "fill".
// html[data-crt] stays "on" for the whole drain and goes "off" as it ends; a
// fill sets it "on" as it starts. With no WebGL 2 nothing here needs it: the
// glow and the glass fade over the same times.
import { edgeMask, edgeRadius, edgeReach } from "../lib/crt";
import {
  DIM_BELOW,
  DIPS_MS,
  flip,
  type Motion,
  OFF,
  ON,
  type Where,
  whereAt,
} from "../lib/crt-flip";

const root = document.documentElement;
const canvas = document.querySelector<HTMLElement>("#crt-canvas");
const toggle = document.querySelector<HTMLElement>('[data-act="crt"]');
// the picture the canvas fills; the canvas itself has no box while the effect is off
const picture = canvas?.parentElement ?? null;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

let motion: Motion | null = null;
let began = 0;
let raf = 0;
let arrived: (() => void) | undefined;
let watching: ((at: Where) => void) | undefined;
/** The glow's state as last written, so a frame writes only a change. */
let glow = "";

/** Where the effect is now. */
function where(): Where {
  if (motion) return whereAt(motion, performance.now() - began);
  return root.dataset.crt === "on" ? ON : OFF;
}

function setGlow(state: "on" | "off", fadeMs: number): void {
  const key = `${state}/${fadeMs}`;
  if (key === glow) return;
  glow = key;
  root.style.setProperty("--crt-fade", `${fadeMs}ms`);
  root.dataset.crtGlow = state;
}

function setMask(mask: string): void {
  for (const name of ["mask-image", "-webkit-mask-image"])
    if (mask) canvas?.style.setProperty(name, mask);
    else canvas?.style.removeProperty(name);
}

/** The soft disc around the toggle, its centre measured now: the toggle moves when the first input folds the tooltips away. */
function drawEdge(open: number): void {
  if (!picture || !toggle || open >= 1) {
    setMask("");
    return;
  }
  const box = picture.getBoundingClientRect();
  const t = toggle.getBoundingClientRect();
  const centre = {
    x: t.left + t.width / 2 - box.left,
    y: t.top + t.height / 2 - box.top,
  };
  const reach = edgeReach(box, centre);
  setMask(
    edgeMask(centre, edgeRadius(open, Math.max(t.width, t.height) / 2, reach)),
  );
}

/** One frame of the motion at `at`. */
function paint(m: Motion, at: Where): void {
  drawEdge(at.open);
  if (canvas) canvas.style.opacity = at.level === 1 ? "" : String(at.level);
  const run = m.duration - (m.dips ? DIPS_MS : 0);
  if (m.direction === "fill") setGlow("on", run);
  else if (at.dipping) setGlow(at.level < DIM_BELOW ? "off" : "on", 0);
  else setGlow("off", run);
}

/** The motion is over, or never needed: the effect rests, on or off. */
function rest(on: boolean): void {
  cancelAnimationFrame(raf);
  raf = 0;
  motion = null;
  glow = "";
  setMask("");
  canvas?.style.removeProperty("opacity");
  root.style.removeProperty("--crt-fade");
  delete root.dataset.crtGlow;
  delete root.dataset.crtMotion;
  root.dataset.crt = on ? "on" : "off";
  const done = arrived;
  arrived = undefined;
  watching = undefined;
  done?.();
}

function frame(): void {
  raf = 0;
  if (!motion) return;
  const at = where();
  if (!at.moving) {
    rest(motion.direction === "fill");
    return;
  }
  paint(motion, at);
  watching?.(at);
  raf = requestAnimationFrame(frame);
}

/**
 * Play `next` from where the effect is. A fill from rest brings the effect on
 * at the toggle: nothing of it shows until the first frame has drawn its edge.
 * `onArrival` runs when the motion ends by itself, and `onFrame` after each
 * frame drawn; another motion taking over drops both.
 */
export function startCrtMotion(
  next: Motion,
  onArrival?: () => void,
  onFrame?: (at: Where) => void,
): void {
  cancelAnimationFrame(raf);
  motion = next;
  began = performance.now();
  arrived = onArrival;
  watching = onFrame;
  if (root.dataset.crt !== "on") {
    glow = "";
    setGlow("off", 0);
    drawEdge(next.from);
    root.dataset.crt = "on";
    root.dataset.crtMotion = next.direction;
    // commit the effect's first, dark state before the glow fades in
    void root.offsetWidth;
  }
  root.dataset.crtMotion = next.direction;
  frame();
}

/**
 * A hand flip of the toggle (the button or E), `wasOn` being its state before
 * the press. Turns a motion round from where it is, dropping the callbacks of
 * the motion it takes over (the automatic drain's ring is never a hand flip's).
 * Returns the choice to keep.
 * With reduced motion the effect changes at once.
 */
export function pressCrt(wasOn: boolean): boolean {
  const pressed = flip(where(), wasOn);
  // a hand flip takes over: the motion it ends is not arriving by itself
  arrived = undefined;
  watching = undefined;
  if (pressed.motion && !reduced.matches) startCrtMotion(pressed.motion);
  else rest(pressed.choice);
  return pressed.choice;
}
