// PROTOTYPE, throwaway (map #195, ticket #199): how the crt effect leaves after
// the switch-on's preview, and how it points at its status bar toggle. Five
// variants on the real desktop, after the warm fade ticket #198 settled on,
// switchable via `?off=` and the floating pink bar. Dev only.
//
// Round two, after the founder's reaction to round one: the flicker was the
// one that worked, but it looked mechanical and did not point at the toggle.
// A shape that crosses the screen shows a seam, because the effect itself
// turns the paper theme's cream to grey. Fade and cut did not work at all.
//
//   spark  an uneven stutter, weaker each time; the toggle then flares and
//          its glow decays slowly
//   ember  the screen stutters out, but the effect hangs on in a soft disc
//          around the toggle, gutters there, and goes out into it
//   drain  two dips, then the effect runs out into the toggle behind a wide
//          soft edge
//
// `&when=` picks when it leaves: `0` straight after the switch-on, a number
// of ms after it (1500, 4000), or `input` for the visitor's first input.
// `&slow=<n>` plays everything n times slower.

export interface Leave {
  key: string;
  name: string;
  /** How long the leaving lasts, in ms. */
  lasts: number;
}

export const LEAVES: Leave[] = [
  { key: "spark", name: "stutters out, the toggle flares", lasts: 600 },
  { key: "ember", name: "stutters out, lingers at the toggle", lasts: 1020 },
  { key: "drain", name: "dips, then runs out into the toggle", lasts: 740 },
];

export const WHENS = ["0", "1500", "4000", "input"] as const;
