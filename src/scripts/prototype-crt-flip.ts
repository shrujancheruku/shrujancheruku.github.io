// PROTOTYPE, throwaway (map #195, ticket #202). See src/lib/prototype-crt-flip.ts.
// chrome.ts keeps the toggle's own state and memory and flips them at once;
// this decides how the effect on the screen follows.
import gsap from "gsap";
import { FLIPS } from "../lib/prototype-crt-flip";

const root = document.documentElement;
const DEV = import.meta.env.DEV;
const query = new URLSearchParams(location.search);
let flip = FLIPS.find((v) => v.key === query.get("flip")) ?? FLIPS[0];
let ring = query.get("ring") === "1";
let k = Number(query.get("slow")) || 1;

const canvas = document.querySelector<HTMLElement>("#crt-canvas");
const toggle = document.querySelector<HTMLElement>('[data-act="crt"]');

const REST = 14;
/** The radius of the effect's disc around the toggle; Infinity when whole. */
const s = { r: root.dataset.crt === "off" ? REST : Number.POSITIVE_INFINITY };
let tl: gsap.core.Timeline | null = null;
let motion = "at rest";
let t0 = 0;
let last = "";
let presses = 0;
let paint: () => void = () => {};

const mask = (m: string): void => {
  canvas?.style.setProperty("mask-image", m);
  canvas?.style.setProperty("-webkit-mask-image", m);
};
function centre(): { x: number; y: number; far: number } {
  if (!canvas || !toggle) return { x: 0, y: 0, far: 2000 };
  // the canvas has no box while the effect is off: measure the picture it fills
  const box = (canvas.parentElement ?? canvas).getBoundingClientRect();
  const b = toggle.getBoundingClientRect();
  const x = b.left + b.width / 2 - box.left;
  const y = b.top + b.height / 2 - box.top;
  return {
    x,
    y,
    far:
      Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 220,
  };
}
function disc(): void {
  // measured every frame: the toggle shifts when the first input folds the tooltips away
  const c = centre();
  const feather = Math.min(220, s.r * 0.6);
  mask(
    `radial-gradient(circle at ${c.x}px ${c.y}px, #000 ${Math.max(0, s.r - feather)}px, transparent ${s.r}px)`,
  );
}
/** How much of the effect shows, 0 to 1 (the dips). */
function level(v: number): void {
  if (canvas) canvas.style.opacity = v === 1 ? "" : String(v);
  if (v < 0.5) root.dataset.dim = "";
  else delete root.dataset.dim;
}
function pop(): void {
  if (!toggle) return;
  toggle.style.setProperty("--pd", `${600 * k}ms`);
  toggle.classList.remove("proto-caught");
  void toggle.offsetWidth;
  toggle.classList.add("proto-caught");
  setTimeout(() => toggle.classList.remove("proto-caught"), 600 * k + 50);
}
function stop(): void {
  tl?.kill();
  tl = null;
  level(1);
}
function rest(on: boolean, how: string): void {
  stop();
  mask("");
  delete root.dataset.leaving;
  delete root.dataset.arriving;
  root.dataset.crt = on ? "on" : "off";
  s.r = on ? Number.POSITIVE_INFINITY : REST;
  motion = "at rest";
  last = `${how} · ${Math.round((performance.now() - t0) / k)}ms`;
  paint();
}

/** The run-out into the toggle, from wherever the disc is. */
function drain(dips: boolean, then: () => void): void {
  const c = centre();
  const whole = s.r >= c.far;
  if (whole) s.r = c.far;
  stop();
  tl = gsap.timeline();
  let at = 0;
  if (dips && whole) {
    for (const [t, v] of [
      [0, 0.4],
      [50, 1],
      [150, 0.2],
      [190, 1],
    ] as [number, number][])
      tl.call(() => level(v), [], t / 1000);
    at = 0.26;
  }
  // a part-grown disc has less far to go
  const d = 0.48 * Math.max(0.35, Math.min(1, s.r / c.far));
  tl.call(
    () => {
      delete root.dataset.arriving;
      root.style.setProperty("--ld", `${d * 1000 * k}ms`);
      root.dataset.leaving = "drain";
    },
    [],
    at,
  );
  tl.to(
    s,
    { r: REST, duration: d, ease: "power2.in", onUpdate: () => disc() },
    at,
  );
  tl.call(then, [], at + d);
}

/** The effect growing back out of the toggle, from wherever the disc is. */
function grow(): void {
  const c = centre();
  stop();
  if (s.r >= c.far) {
    rest(true, "on at once (nothing had drained yet)");
    return;
  }
  const d = 0.48 * Math.max(0.35, 1 - s.r / c.far);
  // glow and glass: off, then fading in over the growth
  root.dataset.leaving = "drain";
  root.dataset.crt = "on";
  disc();
  void root.offsetWidth;
  root.style.setProperty("--ld", `${d * 1000 * k}ms`);
  root.dataset.arriving = "";
  delete root.dataset.leaving;
  paint();
  tl = gsap.timeline();
  tl.to(s, {
    r: c.far,
    duration: d,
    ease: "power2.out",
    onUpdate: () => disc(),
  });
  tl.call(() => rest(true, "grew out of the toggle"), [], d);
}

/** chrome.ts calls this on every hand flip, after flipping its own state. */
export function protoFlip(on: boolean): void {
  if (!DEV || !flip) {
    root.dataset.crt = on ? "on" : "off";
    return;
  }
  presses++;
  const turned = tl !== null;
  if (!turned) t0 = performance.now();
  if (on) {
    if (flip.on === "cut") {
      rest(true, "on at once");
      return;
    }
    motion = turned ? "growing (turned round)" : "growing out of the toggle";
    paint();
    grow();
  } else {
    if (flip.off === "cut") {
      rest(false, "off at once");
      return;
    }
    motion = turned ? "draining (turned round)" : "draining into the toggle";
    paint();
    drain(flip.off === "dips", () => {
      rest(false, "drained into the toggle");
      if (ring) pop();
    });
  }
}

if (DEV && flip) {
  gsap.globalTimeline.timeScale(1 / k);
  const bar = document.createElement("div");
  bar.setAttribute(
    "style",
    "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9999;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 8px;align-items:center;max-width:calc(100vw - 24px);padding:6px 10px;border-radius:16px;background:#ff2fb3;color:#fff;font:600 11px/1.2 system-ui,sans-serif;box-shadow:0 4px 18px #0006;text-shadow:none",
  );
  const btn = (act: () => void) => {
    const b = document.createElement("button");
    b.setAttribute(
      "style",
      "all:unset;cursor:pointer;padding:2px 8px;border-radius:999px;background:#fff3",
    );
    b.addEventListener("click", act);
    return b;
  };
  const label = document.createElement("span");
  const readout = document.createElement("span");
  readout.setAttribute(
    "style",
    "font-weight:400;opacity:.9;flex-basis:100%;text-align:center",
  );
  const url = (change: (q: URLSearchParams) => void): void => {
    const u = new URL(location.href);
    change(u.searchParams);
    history.replaceState(history.state, "", u);
  };
  const cycle = (step: number): void => {
    const i = FLIPS.findIndex((v) => v.key === flip?.key);
    flip = FLIPS[(i + step + FLIPS.length) % FLIPS.length];
    url((q) => q.set("flip", flip?.key ?? ""));
    paint();
  };
  const prev = btn(() => cycle(-1));
  prev.textContent = "‹";
  const next = btn(() => cycle(1));
  next.textContent = "›";
  const ringB = btn(() => {
    ring = !ring;
    url((q) => (ring ? q.set("ring", "1") : q.delete("ring")));
    paint();
  });
  const slowB = btn(() => {
    k = k === 1 ? 4 : 1;
    gsap.globalTimeline.timeScale(1 / k);
    url((q) => (k === 1 ? q.delete("slow") : q.set("slow", "4")));
    paint();
  });
  // for comparison: the drain as the switch-on plays it (ticket #199): dips,
  // run-out, ring; the toggle's state changes only when the effect arrives
  const refB = btn(() => {
    if (root.dataset.crt === "off" || tl) return;
    t0 = performance.now();
    motion = "the switch-on's drain";
    paint();
    drain(true, () => {
      rest(false, "the switch-on's drain (not saved)");
      dispatchEvent(new CustomEvent("proto:crt", { detail: false }));
      pop();
    });
  });
  refB.textContent = "play the switch-on's drain";
  paint = (): void => {
    const n = FLIPS.findIndex((v) => v.key === flip?.key) + 1;
    label.textContent = `${n}/${FLIPS.length} ${flip?.key}: ${flip?.name}`;
    ringB.textContent = `ring on arrival: ${ring ? "yes" : "no"}`;
    slowB.textContent = k === 1 ? "1×" : `${k}× slower`;
    const pressed = toggle?.getAttribute("aria-pressed") === "true";
    readout.textContent = `toggle ${pressed ? "on" : "off"} (saved) · screen effect ${root.dataset.crt} · ${motion} · presses ${presses}${last ? ` · last: ${last}` : ""} · flip with the toggle or E`;
  };
  bar.append(prev, label, next, ringB, slowB, refB, readout);
  document.body.append(bar);
  paint();
  addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "[") cycle(-1);
    else if (e.key === "]") cycle(1);
  });
}
