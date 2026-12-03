// PROTOTYPE, throwaway (map #195, ticket #202): does flipping the crt toggle
// by hand (the button or E) play the drain? Four variants on the real desktop,
// switchable via `?flip=` and the floating pink bar. Dev only. Built on the
// drain from ticket #199; the switch-on itself does not play here.
//
//   instant  off at once, on at once: as shipped. The drain is the switch-on's alone
//   dips     off: the two dips, then the run-out into the toggle (the whole drain)
//            on:  the effect grows back out of the toggle
//   run      off: the run-out only, no dips
//            on:  grows out of the toggle
//   off-only off: the run-out only; on: at once
//
// A press during a motion turns it round from where it is. `&ring=1` pops the
// toggle when a hand drain arrives; `&slow=<n>` plays everything n times slower.

export interface Flip {
  key: string;
  name: string;
  off: "cut" | "dips" | "run";
  on: "cut" | "grow";
}

export const FLIPS: Flip[] = [
  { key: "instant", name: "off at once, on at once", off: "cut", on: "cut" },
  {
    key: "dips",
    name: "off dips and drains, on grows out",
    off: "dips",
    on: "grow",
  },
  {
    key: "run",
    name: "off drains (no dips), on grows out",
    off: "run",
    on: "grow",
  },
  {
    key: "off-only",
    name: "off drains (no dips), on at once",
    off: "run",
    on: "cut",
  },
];
