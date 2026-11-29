// Turns a stream of wheel deltas into at most one step per gesture.
//
// A trackpad flick keeps sending events for a second or more after the
// fingers lift, and on a busy page those events can arrive hundreds of ms
// apart. A gap alone cannot tell such a tail from a new gesture, but its
// magnitude can: a tail decays. So after a step, an event is the tail while
// it comes the same way as the one before and within `tailMs` of it, unless
// it is a new push. A delta that turns round, or comes after a silence the
// page did not cause (`QUIET_MS`), is a new gesture too.
//
// A trackpad's deltas jump about from one event to the next (23, 37, 17,
// 13, 63), so no one event's rise marks a new push. What does is a pause: a
// push hard on the last flick cuts its tail short, the trackpad goes quiet
// for a few events' time (`PAUSE_MS`), then the push ramps up out of it (7,
// a pause, 1, 5, 9, 28, 46, 80). Mid-flick a trackpad does not pause. So for
// `RAMP_MS` after a pause, an event is a new push if it rises past what the
// tail sent before the pause: more than doubles it, is big enough to step,
// and is more per event. A pause spends itself on the step it starts, and a
// flick that steps on its way up (3, 9, 30, then 70) has no pause in it.
//
// On a busy page Chromium coalesces queued wheel events into one: it sums
// their deltas and keeps the latest one's time. Events queue only while the
// page is busy, so the caller says how long it was (`stall`, the longest
// stretch without a frame since the event before), and an event that comes
// after such a stall, where the events had been coming `cadence` apart,
// stands for about stall / cadence of them: a tail's merged sum can be
// several times what came before. Per event it still does not rise, and a
// new flick out of a decayed tail does.
//
// A mouse wheel sends equal notches, each a gesture of its own. Equal deltas
// are tail only when they come close together, as momentum does; an equal
// delta big enough to step on its own, `steadyMs` or more after the last, is
// a new notch.
//
// The caller says when a step's motion runs (`moving`) and when it ends
// (`still`): on a busy page it can start late and end well after the event
// that asked for it. While it runs, a shrinking delta is tail however long the
// page kept it waiting. The gate is never shut, though: a new gesture during
// a motion steps at once, and the caller decides what that step does (turn
// the motion back, or wait for it to end).

export interface WheelGateOptions {
  /** The longest gap between two events of one gesture's tail, in ms. */
  tailMs: number;
  /** The shortest gap at which an equal, step-sized delta is a new notch, in ms. */
  steadyMs: number;
  /** How much delta, summed, makes a step. */
  threshold: number;
}

export interface WheelGate {
  /**
   * Feed one wheel event; returns the step to take now: 1, -1 or 0. `stall`
   * is the longest the page went without a frame since the event before, in
   * ms: how long events could have queued to be merged into this one.
   */
  feed(time: number, delta: number, stall?: number): 1 | -1 | 0;
  /**
   * Note a wheel event that something else used, such as a window scrolling
   * its own content. It never steps, but the rest of its gesture is tail, so
   * a flick that scrolls a window to its end does not carry on into a step.
   */
  absorb(time: number, delta: number): void;
  /** A step's motion is running: its gesture's tail stays tail until `still`. */
  moving(): void;
  /** The motion ended. */
  still(): void;
}

/**
 * The shortest cadence a gap is measured against, in ms: events closer
 * together than this (a burst, or a 240 Hz device) count as this far apart.
 */
const MIN_CADENCE_MS = 8;

/** How far back before a pause the tail's level is read, in ms. */
const LEVEL_MS = 50;

/**
 * The shortest silence that ends a gesture when the page was not busy, in
 * ms: a trackpad's own pauses within a flick (the fingers lifting, momentum
 * taking over) are under 70.
 */
const QUIET_MS = 150;

/**
 * The shortest pause a new push may rise out of, in ms: a few times a
 * trackpad's cadence of 8. The recorded pushes paused 25 to 80.
 */
const PAUSE_MS = 25;

/** How long after such a pause a new push may take to rise, in ms. */
const RAMP_MS = 150;

export function createWheelGate({
  tailMs,
  steadyMs,
  threshold,
}: WheelGateOptions): WheelGate {
  /** A step's motion is running. */
  let moving = false;
  /** After a step, until a new gesture starts: the events are its tail. */
  let inTail = false;
  let last = Number.NEGATIVE_INFINITY;
  let previous = 0;
  /**
   * The cadence the device sends at: the last gap shorter than `tailMs`,
   * kept across silences. Until one is seen, the shortest: a step's own
   * re-tile can merge the rest of its flick into the very next event.
   */
  let cadence = MIN_CADENCE_MS;
  let sum = 0;
  /** The largest delta of the gesture being stepped: its tail decays from it. */
  let peak = 0;
  /** The events of the last `LEVEL_MS`, as [time, delta], oldest first. */
  let recent: [number, number][] = [];
  /** The last pause in the events: when, and the tail's level before it. */
  let pause = { at: Number.NEGATIVE_INFINITY, level: 0 };

  const isTail = (
    time: number,
    gap: number,
    delta: number,
    before: number,
    stall: number,
  ): boolean => {
    if (Math.sign(delta) !== Math.sign(before)) return false;
    // a silence the page did not cause: the device stopped sending
    if (gap >= QUIET_MS && gap > 2 * stall) return false;
    const size = Math.abs(delta);
    if (time - pause.at <= RAMP_MS) {
      const was = pause.level;
      // how many events this one may be, coalesced while the page was busy:
      // a tail's merged sum can be many times its level, but never more per
      // event
      const merged = Math.max(1, Math.min(gap, stall) / cadence);
      const decayed = 2 * was <= peak;
      if (decayed && size > 2 * was && size >= threshold && size / merged > was)
        return false;
    }
    if (size === Math.abs(before) && gap >= steadyMs && size >= threshold)
      return false;
    return gap < tailMs || moving;
  };

  /** Note an event's time and delta; returns its gap and the delta before. */
  const note = (time: number, delta: number) => {
    const gap = time - last;
    const before = previous;
    if (gap >= PAUSE_MS) {
      // the tail's level before the pause, the same way as this event
      const level = Math.max(
        0,
        ...recent
          .filter(([, d]) => Math.sign(d) === Math.sign(delta))
          .map(([, d]) => Math.abs(d)),
      );
      if (level > 0) pause = { at: time, level };
    }
    recent = recent.filter(([t]) => time - t <= LEVEL_MS);
    recent.push([time, delta]);
    last = time;
    previous = delta;
    return { gap, before };
  };
  /** After an event is judged: its gap, if short, is the device's cadence. */
  const keep = (gap: number) => {
    if (gap < tailMs) cadence = Math.max(gap, MIN_CADENCE_MS);
  };

  return {
    feed(time, delta, stall = 0) {
      // horizontal-only events carry no vertical delta: they are not ours
      if (delta === 0) return 0;
      const { gap, before } = note(time, delta);
      const tail = inTail && isTail(time, gap, delta, before, stall);
      keep(gap);

      if (inTail) {
        if (tail) {
          peak = Math.max(peak, Math.abs(delta));
          return 0;
        }
        inTail = false;
        sum = 0;
      }

      // a pause or a change of direction starts a new gesture
      if (gap >= tailMs || Math.sign(delta) !== Math.sign(sum)) sum = 0;
      sum += delta;
      if (Math.abs(sum) < threshold) return 0;

      const direction = sum > 0 ? 1 : -1;
      sum = 0;
      inTail = true;
      peak = Math.abs(delta);
      // the pause this gesture rose out of is spent
      pause = { at: Number.NEGATIVE_INFINITY, level: 0 };
      return direction;
    },
    absorb(time, delta) {
      if (delta === 0) return;
      keep(note(time, delta).gap);
      sum = 0;
      if (!inTail) peak = 0;
      peak = Math.max(peak, Math.abs(delta));
      inTail = true;
    },
    moving() {
      moving = true;
    },
    still() {
      moving = false;
    },
  };
}
