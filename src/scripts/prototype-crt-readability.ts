// PROTOTYPE, throwaway (map #195, ticket #197): can lifted text make the crt
// effect readable enough to stay on? Five variants, switchable via `?crt=`
// and the floating bar (`[` and `]`, or its arrows). Dev only. T still cycles
// the themes; try paper and a dark one (tokyo-night, issho-dark), wide and in
// a phone-width window.
//
//   today     the effect exactly as shipped
//   glow      the same mask, the soft glow swapped for a tight phosphor core
//   contrast  the same mask, the screen behind it lifted in contrast and
//             saturation, no blur on the text
//   gentle    the mask itself retuned lighter (shallower scanlines, paler
//             stripes), slight contrast, no blur
//   plain     the effect off, for comparison (the bezel stays)

export interface Tuning {
  /** MASK_TINT: the two dimmer channels of each stripe (today 0.84). */
  mask: number;
  /** SCAN_DEPTH: how far the dimmest scanline sits below the brightest (today 0.24). */
  depth: number;
  /** Extra backdrop filter after the brightness lift. */
  filter: string;
}

interface Variant {
  key: string;
  name: string;
  tuning: Tuning;
  css: string;
}

const NO_BLUR = `html[data-crt="on"] .screen{text-shadow:none !important}`;

const VARIANTS: Variant[] = [
  {
    key: "today",
    name: "as shipped",
    tuning: { mask: 0.84, depth: 0.24, filter: "" },
    css: "",
  },
  {
    key: "glow",
    name: "phosphor core glow",
    tuning: { mask: 0.84, depth: 0.24, filter: "" },
    css: `html[data-crt="on"] .screen{text-shadow:0 0 0.5px currentColor,0 0 2px color-mix(in srgb,currentColor 55%,transparent),0 0 0.6em color-mix(in srgb,currentColor 22%,transparent) !important}`,
  },
  {
    key: "contrast",
    name: "contrast + saturation, no blur",
    tuning: {
      mask: 0.84,
      depth: 0.24,
      filter: "contrast(1.25) saturate(1.35)",
    },
    css: NO_BLUR,
  },
  {
    key: "gentle",
    name: "lighter mask, no blur",
    tuning: { mask: 0.93, depth: 0.12, filter: "contrast(1.1) saturate(1.15)" },
    css: NO_BLUR,
  },
  {
    key: "plain",
    name: "effect off",
    tuning: { mask: 0.84, depth: 0.24, filter: "" },
    css: `#crt-canvas{display:none !important}html[data-crt] .screen{text-shadow:none !important;box-shadow:0 0 0 2px #000,0 0 0 6px #1d1d20 !important}html[data-crt] .screen::after{display:none !important}`,
  },
];

const on = import.meta.env.DEV;
const keyOf = (): string =>
  new URLSearchParams(location.search).get("crt") ?? "today";
const current = (): Variant =>
  VARIANTS.find((v) => v.key === keyOf()) ?? (VARIANTS[0] as Variant);

/** The tuning for the shader, or undefined outside dev (the shipped values stand). */
export function protoTuning(): Tuning | undefined {
  return on ? current().tuning : undefined;
}

/** The fragment shader with the variant's mask and scanline depth swapped in. */
export function protoFragment(fragment: string, t: Tuning): string {
  const f = (n: number) => (Number.isInteger(n) ? `${n}.` : `${n}`);
  return fragment
    .replace(/const float K=[\d.]+;/, `const float K=${f(t.mask)};`)
    .replace(/float scan=1\.-[\d.]+\*/, `float scan=1.-${f(t.depth)}*`);
}

/** The brightness lift for the variant's mask (same rule as lib/crt.ts). */
export function protoLift(t: Tuning): string {
  const lift = 1 / (((1 + 2 * t.mask) / 3) * (1 - t.depth * (3 / 8)));
  return `brightness(${lift}) ${t.filter}`.trim();
}

function go(step: number): void {
  const i = VARIANTS.indexOf(current());
  const next = VARIANTS[(i + step + VARIANTS.length) % VARIANTS.length];
  const url = new URL(location.href);
  url.searchParams.set("crt", next?.key ?? "today");
  // a reload: the shader is compiled once, at load
  location.replace(url);
}

if (on) {
  const v = current();
  const style = document.createElement("style");
  style.textContent = v.css;
  document.head.append(style);

  const bar = document.createElement("div");
  bar.setAttribute(
    "style",
    "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9999;display:flex;gap:10px;align-items:center;padding:6px 10px;border-radius:999px;background:#ff2fb3;color:#fff;font:600 12px/1.2 system-ui,sans-serif;box-shadow:0 4px 18px #0006;text-shadow:none;white-space:nowrap",
  );
  const btn = (label: string, step: number) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.setAttribute(
      "style",
      "all:unset;cursor:pointer;padding:2px 8px;border-radius:999px;background:#fff3",
    );
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      go(step);
    });
    return b;
  };
  const label = document.createElement("span");
  const n = VARIANTS.indexOf(v) + 1;
  label.textContent = `${n}/${VARIANTS.length} ${v.key} (${v.name})`;
  bar.append(btn("‹", -1), label, btn("›", 1));
  document.body.append(bar);

  addEventListener("keydown", (e: KeyboardEvent) => {
    const t = e.target;
    if (
      t instanceof HTMLElement &&
      t.matches("input, textarea, [contenteditable]")
    )
      return;
    if (e.key === "[") go(-1);
    else if (e.key === "]") go(1);
  });
}
