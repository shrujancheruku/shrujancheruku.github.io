// The flip motion of the crt effect: the drain and the fill on a hand flip of
// its toggle (#206, "The drain and the fill"). Pure, no DOM; the adapter that
// draws it is src/scripts/crt-motion.ts.
//
// A motion is a drain (two dips, then the run-out into the toggle) or a fill
// (the run-out reversed). `open` says how far the effect has run: 1 covers the
// whole screen, 0 is run in to the toggle. A press during a motion turns it
// round from where `open` is.

/** The two dips before the run-out, in ms. */
export const DIPS_MS = 260;
/** The run-out (or the fill) across the whole screen, in ms. */
export const RUN_MS = 480;
/** The least a turned-round run takes, as a share of a whole run-out. */
export const MIN_RUN = 0.35;

/** The dips: from `at` ms in, the effect shows at `level` (0 to 1) until the next step. */
export const DIPS: readonly { at: number; level: number }[] = [
  { at: 0, level: 0.4 },
  { at: 50, level: 1 },
  { at: 150, level: 0.2 },
  { at: 190, level: 1 },
];

/** The effect shows below half strength: its glow and glass switch off. */
export const DIM_BELOW = 0.5;

/** Where the effect is: how much of the screen it covers, and whether it is moving. */
export interface Where {
  /** 1: the whole screen; 0: run in to the toggle. */
  open: number;
  /** A drain or a fill is playing. */
  moving: boolean;
  /** Playing the dips, before anything has drained. */
  dipping: boolean;
  /** How strongly the effect shows, 0 to 1: below 1 only in the dips. */
  level: number;
}

/** The effect at rest, on the whole screen. */
export const ON: Where = { open: 1, moving: false, dipping: false, level: 1 };

/** The effect at rest, run in to the toggle (and not drawn). */
export const OFF: Where = { open: 0, moving: false, dipping: false, level: 1 };

/** One drain or fill, from where the effect was when it began. */
export interface Motion {
  direction: "drain" | "fill";
  /** `open` as the motion starts. */
  from: number;
  /** The two dips play first (only a drain from the whole effect). */
  dips: boolean;
  /** Dips and run-out, in ms. */
  duration: number;
}

export interface Flip {
  /** The toggle's state after the press: the choice to store. */
  choice: boolean;
  /** What moves next; null when the effect is simply as the press leaves it. */
  motion: Motion | null;
}

/** The run-out's length for a motion's `from`, in ms. */
export function runMs(direction: Motion["direction"], from: number): number {
  const distance = direction === "drain" ? from : 1 - from;
  return RUN_MS * Math.max(MIN_RUN, Math.min(1, distance));
}

/** A motion from `from`, or null when there is nowhere to go. */
export function motionFrom(
  direction: Motion["direction"],
  from: number,
  dips: boolean,
): Motion | null {
  if (direction === "drain" ? from <= 0 : from >= 1) return null;
  const dipped = dips && direction === "drain";
  return {
    direction,
    from,
    dips: dipped,
    duration: (dipped ? DIPS_MS : 0) + runMs(direction, from),
  };
}

/** A drain of the whole effect, dips and all, that no press of the toggle started (the automatic drain). */
export function drainWhole(): Motion {
  const motion = motionFrom("drain", 1, true);
  if (!motion) throw new Error("the whole effect always drains");
  return motion;
}

/**
 * A press of the toggle while the effect is `where`, `wasOn` being the
 * toggle's state before it. The press turns a motion round from where the
 * edge is, with no dips; one during the dips, before anything has drained, puts
 * the effect back on at once.
 */
export function flip(where: Where, wasOn: boolean): Flip {
  const choice = !wasOn;
  const direction = choice ? "fill" : "drain";
  return {
    choice,
    motion: motionFrom(direction, where.open, !where.moving),
  };
}

/** `p` (0 to 1) of the way through a run: a drain eases in, a fill eases out. */
function eased(direction: Motion["direction"], p: number): number {
  return direction === "drain" ? p * p : 1 - (1 - p) * (1 - p);
}

/** The strength the dips give at `elapsed` ms. */
function levelAt(elapsed: number): number {
  let level = 1;
  for (const step of DIPS) if (elapsed >= step.at) level = step.level;
  return level;
}

/** Where `motion` has got to `elapsed` ms after it began. */
export function whereAt(motion: Motion, elapsed: number): Where {
  const target = motion.direction === "drain" ? 0 : 1;
  const dipsMs = motion.dips ? DIPS_MS : 0;
  const t = Math.max(0, elapsed);
  if (t < dipsMs)
    return {
      open: motion.from,
      moving: true,
      dipping: true,
      level: levelAt(t),
    };
  const run = motion.duration - dipsMs;
  const p = Math.min(1, (t - dipsMs) / run);
  const open =
    motion.from + (target - motion.from) * eased(motion.direction, p);
  return {
    open: p >= 1 ? target : open,
    moving: t < motion.duration,
    dipping: false,
    level: 1,
  };
}
