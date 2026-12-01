// PROTOTYPE, throwaway (map #195, ticket #199). See src/lib/prototype-crt-leave.ts.
// The floating bar, the readout, slow motion, the cut on any input (from
// ticket #198), and then the crt effect leaving and pointing at its toggle.
import gsap from "gsap";
import { LEAVES, WHENS } from "../lib/prototype-crt-leave";
import type { SwitchOnRun } from "../lib/prototype-switch-on";
import { saveCrt } from "../lib/themes";

const root = document.documentElement;
const run = (window as unknown as { __switchOn?: SwitchOnRun }).__switchOn;

/** This load's switch-on, or undefined outside dev. */
export function protoSwitchOn(): SwitchOnRun | undefined {
  return import.meta.env.DEV ? run : undefined;
}

let cut: (() => void) | null = null;
/** The desktop's side of a cut: put the windows at rest. */
export function protoOnCut(fn: () => void): void {
  cut = fn;
}

function go(change: (q: URLSearchParams) => void): void {
  const url = new URL(location.href);
  change(url.searchParams);
  location.replace(url);
}

const query = new URLSearchParams(location.search);
const leave = LEAVES.find((v) => v.key === query.get("off")) ?? LEAVES[0];
const when = (WHENS as readonly string[]).includes(query.get("when") ?? "")
  ? (query.get("when") as string)
  : "1500";

function cycle(step: number): void {
  const i = LEAVES.findIndex((v) => v.key === leave?.key);
  const next = LEAVES[(i + step + LEAVES.length) % LEAVES.length];
  go((q) => q.set("off", next?.key ?? "shrink"));
}

function replay(): void {
  // a hand toggle is remembered and would skip the next load: forget it
  try {
    saveCrt(localStorage, true);
  } catch {}
  location.reload();
}

if (import.meta.env.DEV && run && leave) {
  const k = run.k;
  if (k !== 1) gsap.globalTimeline.timeScale(1 / k);

  const bar = document.createElement("div");
  bar.setAttribute(
    "style",
    "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9999;display:flex;flex-wrap:wrap;justify-content:center;gap:6px 8px;align-items:center;max-width:calc(100vw - 24px);padding:6px 10px;border-radius:16px;background:#ff2fb3;color:#fff;font:600 11px/1.2 system-ui,sans-serif;box-shadow:0 4px 18px #0006;text-shadow:none",
  );
  const btn = (label: string, act: () => void) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.setAttribute(
      "style",
      "all:unset;cursor:pointer;padding:2px 8px;border-radius:999px;background:#fff3",
    );
    b.addEventListener("click", act);
    return b;
  };
  const n = LEAVES.findIndex((v) => v.key === leave.key) + 1;
  const label = document.createElement("span");
  label.textContent = `${n}/${LEAVES.length} ${leave.key}: ${leave.name}`;
  const readout = document.createElement("span");
  readout.setAttribute(
    "style",
    "font-weight:400;opacity:.9;flex-basis:100%;text-align:center",
  );
  const state = (what: string) => {
    readout.textContent = run.skipped
      ? "skipped (crt effect off or reduced motion): press replay"
      : what;
  };
  const whenText =
    when === "input"
      ? "on first input"
      : when === "0"
        ? "straight after"
        : `${Number(when) / 1000}s after`;
  state("switch-on playing");
  bar.append(
    btn("‹", () => cycle(-1)),
    label,
    btn("›", () => cycle(1)),
    btn(`leaves: ${whenText}`, () =>
      go((q) =>
        q.set(
          "when",
          WHENS[(WHENS.indexOf(when as never) + 1) % WHENS.length] ?? "0",
        ),
      ),
    ),
    btn(k === 1 ? "1×" : `${k}× slower`, () =>
      go((q) => (k === 1 ? q.set("slow", "4") : q.delete("slow"))),
    ),
    btn("replay \\", replay),
    readout,
  );
  document.body.append(bar);

  const picture = document.querySelector<HTMLElement>(".picture");
  const canvas = document.querySelector<HTMLElement>("#crt-canvas");
  const toggle = document.querySelector<HTMLElement>('[data-act="crt"]');
  const since = () => Math.round((performance.now() - run.t0) / k);
  const types = ["pointerdown", "keydown", "wheel", "touchstart"];
  const ours = (e: Event): boolean =>
    (e.target instanceof Node && bar.contains(e.target)) ||
    (e instanceof KeyboardEvent && ["[", "]", "\\"].includes(e.key));

  // ---- the crt effect leaving. All timing is gsap's, so `slow` slows it too.
  const setCrt = (on: boolean): void => {
    dispatchEvent(new CustomEvent("proto:crt", { detail: on }));
  };
  const pulse = (cls: string, ms: number): void => {
    if (!toggle) return;
    toggle.style.setProperty("--pd", `${ms * k}ms`);
    toggle.classList.add(cls);
    setTimeout(() => toggle.classList.remove(cls), ms * k + 50);
  };
  /** A soft-edged mask on the overlay; it masks the brightness lift with it. */
  const mask = (m: string): void => {
    canvas?.style.setProperty("mask-image", m);
    canvas?.style.setProperty("-webkit-mask-image", m);
  };
  /** How much of the effect shows, 0 to 1; the toggle goes with it. */
  const level = (v: number, dim = v < 0.5): void => {
    if (canvas) canvas.style.opacity = String(v);
    if (dim) root.dataset.dim = "";
    else delete root.dataset.dim;
    toggle?.setAttribute("aria-pressed", String(v >= 0.5));
  };
  const at = (ms: number, fn: () => void): void => {
    gsap.delayedCall(ms / 1000, fn);
  };
  const gone = (): void => {
    setCrt(false);
    delete root.dataset.leaving;
    delete root.dataset.dim;
    if (canvas) canvas.style.opacity = "";
    mask("");
    state(`${leave.key} · effect off at ${since()}ms from load`);
  };

  let left = false;
  function leaveNow(): void {
    if (left || root.dataset.crt === "off") return;
    left = true;
    state(`${leave?.key} · leaving`);
    if (!leave || !canvas || !toggle) return gone();
    const box = canvas.getBoundingClientRect();
    const b = toggle.getBoundingClientRect();
    const x = b.left + b.width / 2 - box.left;
    const y = b.top + b.height / 2 - box.top;
    const disc = (r: number, feather: number): void =>
      mask(
        `radial-gradient(circle at ${x}px ${y}px, #000 ${Math.max(0, r - feather)}px, transparent ${r}px)`,
      );

    if (leave.key === "spark") {
      // an uneven stutter, weaker each time; the toggle then flares and its
      // glow decays like phosphor
      const steps: [number, number][] = [
        [0, 0.3],
        [45, 1],
        [140, 0.12],
        [175, 0.85],
        [310, 0],
        [345, 0.5],
        [430, 0],
        [540, 0.22],
        [575, 0],
      ];
      for (const [t, v] of steps) at(t, () => level(v));
      at(600, () => {
        gone();
        pulse("proto-spark", 1400);
      });
      return;
    }

    if (leave.key === "ember") {
      // the screen stutters out, but the effect hangs on around the toggle,
      // gutters there, and goes out into it
      const steps: [number, number][] = [
        [0, 0.3],
        [45, 1],
        [140, 0.12],
        [175, 0.85],
      ];
      for (const [t, v] of steps) at(t, () => level(v));
      const s = { r: 96 };
      at(310, () => {
        disc(s.r, 70);
        level(1, true);
      });
      at(520, () => level(0.35, true));
      at(560, () => level(1, true));
      at(690, () => level(0.25, true));
      at(725, () => level(0.9, true));
      at(760, () =>
        gsap.to(s, {
          r: 14,
          duration: 0.26,
          ease: "power2.in",
          onUpdate: () => disc(s.r, Math.min(70, s.r * 0.7)),
          onComplete: () => {
            gone();
            pulse("proto-caught", 600);
          },
        }),
      );
      return;
    }

    // drain: two dips, then the effect runs out into the toggle behind a wide
    // soft edge (no seam between the grey of the effect and the plain screen)
    for (const [t, v] of [
      [0, 0.4],
      [50, 1],
      [150, 0.2],
      [190, 1],
    ] as [number, number][])
      at(t, () => level(v));
    const s = {
      r:
        Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) +
        220,
    };
    at(260, () => {
      root.style.setProperty("--ld", `${480 * k}ms`);
      root.dataset.leaving = "drain";
      gsap.to(s, {
        r: 14,
        duration: 0.48,
        ease: "power2.in",
        onUpdate: () => disc(s.r, Math.min(220, s.r * 0.6)),
        onComplete: () => {
          gone();
          pulse("proto-caught", 600);
        },
      });
    });
  }

  // ---- settled: the switch-on has played out, or was cut. The preview starts.
  let over = false;
  function settled(how: string): void {
    over = true;
    if (run?.skipped) return;
    if (when === "input") {
      state(
        `${how} at ${since()}ms · preview, effect on · leaves on first input`,
      );
      const first = (e: Event): void => {
        if (ours(e)) return;
        for (const t of types) removeEventListener(t, first, true);
        leaveNow();
      };
      // not the input that cut the switch-on: the next one
      setTimeout(() => {
        for (const t of types)
          addEventListener(t, first, { capture: true, passive: true });
      });
      return;
    }
    state(`${how} at ${since()}ms · preview, effect on · leaves ${whenText}`);
    setTimeout(leaveNow, Number(when) * k);
  }

  if (run.skipped || !run.look) over = true;
  picture?.addEventListener("animationend", (e) => {
    if (e.target !== picture || over) return;
    unlisten();
    settled("settled");
  });

  // ---- any key, click, tap or scroll cuts straight to the settled desktop
  const onInput = (e: Event): void => {
    if (ours(e) || over) return;
    delete root.dataset.switchOn;
    cut?.();
    unlisten();
    settled("cut");
  };
  function unlisten(): void {
    for (const t of types) removeEventListener(t, onInput, true);
  }
  for (const t of types)
    addEventListener(t, onInput, { capture: true, passive: true });

  addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "[") cycle(-1);
    else if (e.key === "]") cycle(1);
    else if (e.key === "\\") replay();
  });
}
