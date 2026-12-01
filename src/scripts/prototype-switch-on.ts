// PROTOTYPE, throwaway (map #195, ticket #198). See src/lib/prototype-switch-on.ts.
// The floating bar, the readout, slow motion and the cut on any input.
import gsap from "gsap";
import { SWITCH_ONS, type SwitchOnRun } from "../lib/prototype-switch-on";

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

function cycle(step: number): void {
  const i = SWITCH_ONS.findIndex((v) => v.key === run?.key);
  const next = SWITCH_ONS[(i + step + SWITCH_ONS.length) % SWITCH_ONS.length];
  go((q) => {
    q.set("on", next?.key ?? "line");
    q.delete("w");
    q.delete("at");
  });
}

if (import.meta.env.DEV && run) {
  if (run.k !== 1) gsap.globalTimeline.timeScale(1 / run.k);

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
  const n = SWITCH_ONS.findIndex((v) => v.key === run.key) + 1;
  const label = document.createElement("span");
  label.textContent = `${n}/${SWITCH_ONS.length} ${run.key}`;
  const readout = document.createElement("span");
  readout.setAttribute("style", "font-weight:400;opacity:.9");
  const state = (what: string) => {
    readout.textContent = run.skipped
      ? "skipped (crt off or reduced motion)"
      : `windows ${run.windows}${run.windows === "after" && run.look ? ` at ${run.at}ms` : ""} · ${what}`;
  };
  state("playing");
  bar.append(
    btn("‹", () => cycle(-1)),
    label,
    btn("›", () => cycle(1)),
    btn(
      run.windows === "after" ? "windows: slide in" : "windows: in place",
      () => go((q) => q.set("w", run.windows === "after" ? "placed" : "after")),
    ),
    btn(run.k === 1 ? "1×" : `${run.k}× slower`, () =>
      go((q) => (run.k === 1 ? q.set("slow", "4") : q.delete("slow"))),
    ),
    btn("replay \\", () => location.reload()),
    readout,
  );
  document.body.append(bar);

  // ---- settled: the look has played out and every window is in
  const picture = document.querySelector<HTMLElement>(".picture");
  const area = document.querySelector<HTMLElement>(".area");
  let lookDone = !run.look;
  let windowsDone = !!run.look && run.windows === "placed";
  let over = false;
  const since = () => Math.round((performance.now() - run.t0) / run.k);
  const check = (): void => {
    if (over || !lookDone || !windowsDone) return;
    over = true;
    state(`settled at ${since()}ms`);
    unlisten();
  };
  picture?.addEventListener("animationend", (e) => {
    if (e.target !== picture) return;
    lookDone = true;
    check();
  });
  if (area) {
    let moved = false;
    new MutationObserver(() => {
      if (area.dataset.retiling === "true") moved = true;
      else if (moved) {
        windowsDone = true;
        check();
      }
    }).observe(area, { attributes: true, attributeFilter: ["data-retiling"] });
  }

  // ---- any key, click, tap or scroll cuts straight to the settled desktop
  const types = ["pointerdown", "keydown", "wheel", "touchstart"];
  const onInput = (e: Event): void => {
    if (e.target instanceof Node && bar.contains(e.target)) return;
    if (e instanceof KeyboardEvent && ["[", "]", "\\"].includes(e.key)) return;
    if (over) return;
    over = true;
    delete root.dataset.switchOn;
    cut?.();
    state(`cut at ${since()}ms`);
    unlisten();
  };
  function unlisten(): void {
    for (const t of types) removeEventListener(t, onInput, true);
  }
  for (const t of types)
    addEventListener(t, onInput, { capture: true, passive: true });

  addEventListener("keydown", (e: KeyboardEvent) => {
    if (e.key === "[") cycle(-1);
    else if (e.key === "]") cycle(1);
    else if (e.key === "\\") location.reload();
  });
}
