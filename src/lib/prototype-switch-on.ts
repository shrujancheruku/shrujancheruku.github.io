// PROTOTYPE, throwaway (map #195, ticket #198): how the switch-on looks and
// how it meets first appearance. Five variants on the real desktop, switchable
// via `?on=` and the floating pink bar. Dev only.
//
//   today      no switch-on: the desktop as shipped
//   line       a bright centre line opens on an empty screen; the windows
//              slide in as it settles, the two overlapping
//   line-full  the same line, opening on windows already in place
//   bloom      no line: the picture flashes on overbright and fills the
//              glass; the windows slide in as it settles
//   warm       the picture fades up from dark, grey and soft, on windows
//              already in place (closest to a real tube)
//
// Overrides: `&w=after|placed` (the windows slide in, or are already there),
// `&at=<ms>` (when the windows start, from load), `&slow=<n>` (n times slower).

export interface SwitchOn {
  key: string;
  name: string;
  /** The keyframes the picture plays; none for today. */
  look: "" | "line" | "bloom" | "warm";
  /** The windows slide in after `at`, or are in place from the start. */
  windows: "after" | "placed";
  /** When the first window starts, in ms from load. */
  at: number;
  /** How long the look's keyframes last, in ms. */
  lasts: number;
}

export const SWITCH_ONS: SwitchOn[] = [
  {
    key: "line",
    name: "line opens, windows slide in",
    look: "line",
    windows: "after",
    at: 380,
    lasts: 900,
  },
  {
    key: "line-full",
    name: "line opens, windows in place",
    look: "line",
    windows: "placed",
    at: 0,
    lasts: 900,
  },
  {
    key: "bloom",
    name: "flash and bloom, windows slide in",
    look: "bloom",
    windows: "after",
    at: 150,
    lasts: 600,
  },
  {
    key: "warm",
    name: "warm-up fade, windows in place",
    look: "warm",
    windows: "placed",
    at: 0,
    lasts: 900,
  },
  {
    key: "today",
    name: "no switch-on",
    look: "",
    windows: "after",
    at: 0,
    lasts: 0,
  },
];

/** What the inline head script worked out before first paint. */
export interface SwitchOnRun {
  key: string;
  look: SwitchOn["look"];
  windows: SwitchOn["windows"];
  at: number;
  /** The slow-motion factor (1 is real time). */
  k: number;
  /** performance.now() in the head: near enough first paint. */
  t0: number;
  /** Skipped: the crt effect is off, or reduced motion. */
  skipped: boolean;
}
