// PROTOTYPE, throwaway (map #195, ticket #199): how the crt effect leaves after
// the switch-on's preview, and how it points at its status bar toggle. Five
// variants on the real desktop, after the warm fade ticket #198 settled on,
// switchable via `?off=` and the floating pink bar. Dev only.
//
//   shrink   the effect shrinks in a closing circle into the toggle, which
//            takes it with a ring
//   wipe     the effect rolls up the screen like a blind behind a bright
//            line, then tucks sideways into the toggle
//   flicker  the effect stutters off like a tired tube; the toggle goes on
//            and off in step with it, nothing moves across the screen
//   fade     the effect fades evenly; afterwards the toggle pulses a halo
//            three times
//   cut      the effect is simply gone; the toggle only changes state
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
  { key: "shrink", name: "shrinks into the toggle", lasts: 700 },
  { key: "wipe", name: "rolls up, tucks into the toggle", lasts: 800 },
  { key: "flicker", name: "stutters off with the toggle", lasts: 520 },
  { key: "fade", name: "fades, then the toggle pulses", lasts: 900 },
  { key: "cut", name: "just gone", lasts: 0 },
];

export const WHENS = ["0", "1500", "4000", "input"] as const;
