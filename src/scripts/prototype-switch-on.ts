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

  // ---- the crt effect leaving
  const setCrt = (on: boolean): void => {
    dispatchEvent(new CustomEvent("proto:crt", { detail: on }));
  };
  const pulse = (cls: string, ms: number): void => {
    if (!toggle) return;
    toggle.style.setProperty("--pd", `${ms * k}ms`);
    toggle.classList.add(cls);
    setTimeout(
      () => toggle.classList.remove(cls),
      ms * k * (cls === "proto-halo" ? 3 : 1) + 50,
    );
  };
  const gone = (): void => {
    setCrt(false);
    delete root.dataset.leaving;
    if (canvas) {
      const lift = document
        .querySelector<HTMLElement>(".proto-mark")
        ?.style.getPropertyValue("backdrop-filter");
      canvas.style.clipPath = "";
      canvas.style.opacity = "";
      if (lift) {
        canvas.style.setProperty("backdrop-filter", lift);
        canvas.style.setProperty("-webkit-backdrop-filter", lift);
      }
    }
    state(`${leave.key} · effect off at ${since()}ms from load`);
  };

  let left = false;
  function leaveNow(): void {
    if (left || root.dataset.crt === "off") return;
    left = true;
    state(`${leave?.key} · leaving`);
    if (!leave || !picture || !canvas || !toggle || leave.key === "cut")
      return gone();
    root.style.setProperty("--ld", `${leave.lasts * k}ms`);

    if (leave.key === "flicker") {
      // off, on, off, on, off: the toggle's own state goes with it
      const at = [0, 70, 150, 250, 330];
      at.forEach((t, i) => {
        setTimeout(() => setCrt(i % 2 === 1), t * k);
      });
      setTimeout(() => {
        gone();
        pulse("proto-caught", 500);
      }, leave.lasts * k);
      return;
    }

    root.dataset.leaving = leave.key;
    const box = canvas.getBoundingClientRect();
    const b = toggle.getBoundingClientRect();
    const x = b.left + b.width / 2 - box.left;
    const y = b.top + b.height / 2 - box.top;
    const W = box.width;
    const H = box.height;
    const secs = leave.lasts / 1000; // gsap's clock is already slowed by k

    if (leave.key === "fade") {
      gsap.to(canvas, {
        opacity: 0,
        duration: secs,
        ease: "power1.inOut",
        onComplete: () => {
          gone();
          pulse("proto-halo", 900);
        },
      });
      return;
    }

    // The mark carries the brightness lift (a backdrop filter is only clipped
    // to its own box and corner radius, not to a clip-path) and the bright
    // edge; the canvas is clipped to the same shape, frame by frame.
    const mark = document.createElement("div");
    mark.className = "proto-mark";
    const lift = canvas.style.getPropertyValue("backdrop-filter");
    mark.style.setProperty("backdrop-filter", lift);
    mark.style.setProperty("-webkit-backdrop-filter", lift);
    canvas.style.setProperty("backdrop-filter", "none");
    canvas.style.setProperty("-webkit-backdrop-filter", "none");
    picture.append(mark);
    const place = (l: number, t: number, w: number, h: number): void => {
      mark.style.left = `${l}px`;
      mark.style.top = `${t}px`;
      mark.style.width = `${w}px`;
      mark.style.height = `${h}px`;
    };
    const done = (): void => {
      gone();
      mark.remove();
      pulse("proto-caught", 600);
    };

    if (leave.key === "shrink") {
      const s = { r: Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) };
      mark.style.borderRadius = "50%";
      mark.style.border = "2px solid var(--ac)";
      const draw = (): void => {
        canvas.style.clipPath = `circle(${s.r}px at ${x}px ${y}px)`;
        place(x - s.r, y - s.r, 2 * s.r, 2 * s.r);
      };
      draw();
      gsap.to(s, {
        r: 15,
        duration: secs,
        ease: "power2.in",
        onUpdate: draw,
        onComplete: done,
      });
      return;
    }

    // wipe: up the screen behind a line, then sideways into the toggle
    const s = { t: 0, r: 0, b: 0, l: 0 };
    mark.style.borderBottom = "2px solid var(--ac)";
    mark.style.boxShadow = "0 6px 14px -4px var(--ac)";
    const draw = (): void => {
      canvas.style.clipPath = `inset(${s.t}px ${s.r}px ${s.b}px ${s.l}px)`;
      place(s.l, s.t, W - s.l - s.r, H - s.t - s.b);
    };
    draw();
    gsap
      .timeline({ onUpdate: draw, onComplete: done })
      .to(s, { b: H - (y + 15), duration: secs * 0.7, ease: "power2.inOut" })
      .to(s, {
        t: y - 15,
        l: x - 15,
        r: W - x - 15,
        duration: secs * 0.3,
        ease: "power1.in",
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
