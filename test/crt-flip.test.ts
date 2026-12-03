import { expect, test } from "bun:test";
import { flip, OFF, ON, whereAt } from "../src/lib/crt-flip";

// The flip motion (#206, "The drain and the fill"): where the effect is, a
// press of the toggle, and what moves next. `open` is how much of the screen
// the effect covers: 1 whole, 0 run in to the toggle.

test("off by hand from the whole effect plays the whole drain: two dips, then the run-out", () => {
  const { choice, motion } = flip(ON, true);
  expect(choice).toBe(false);
  expect(motion).toEqual({
    direction: "drain",
    from: 1,
    dips: true,
    duration: 740,
  });
});

test("on by hand from the run-in effect plays the fill: the run-out reversed, no dips", () => {
  const { choice, motion } = flip(OFF, false);
  expect(choice).toBe(true);
  expect(motion).toEqual({
    direction: "fill",
    from: 0,
    dips: false,
    duration: 480,
  });
});

// ---- turning round

const drain = flip(ON, true).motion;
const fill = flip(OFF, false).motion;

test("a press during the run-out of a drain fills back from where the edge is, with no dips", () => {
  if (!drain) throw new Error("no drain");
  const where = whereAt(drain, 260 + 240); // halfway through the run-out
  expect(where.moving).toBe(true);
  expect(where.dipping).toBe(false);
  expect(where.open).toBeGreaterThan(0);
  expect(where.open).toBeLessThan(1);
  const turned = flip(where, false);
  expect(turned.choice).toBe(true);
  expect(turned.motion?.direction).toBe("fill");
  expect(turned.motion?.from).toBe(where.open);
  expect(turned.motion?.dips).toBe(false);
});

test("a press during a fill drains from where the edge is, with no dips, even from nearly whole", () => {
  if (!fill) throw new Error("no fill");
  for (const elapsed of [60, 240, 450]) {
    const where = whereAt(fill, elapsed);
    const turned = flip(where, true);
    expect(turned.choice).toBe(false);
    expect(turned.motion?.direction).toBe("drain");
    expect(turned.motion?.from).toBe(where.open);
    expect(turned.motion?.dips).toBe(false);
  }
});

test("a shorter distance takes less time", () => {
  if (!drain || !fill) throw new Error("no motion");
  // a drain that has only just begun has little way to fill back; one that has run most of the way, a long one
  const nearlyGone = flip(whereAt(drain, 260 + 460), false).motion;
  const justStarted = flip(whereAt(drain, 260 + 40), false).motion;
  expect(justStarted?.duration).toBeLessThan(nearlyGone?.duration ?? 0);
  // a fill that has only just begun has little left to drain back
  const fresh = flip(whereAt(fill, 40), true).motion;
  const late = flip(whereAt(fill, 440), true).motion;
  expect(fresh?.duration).toBeLessThan(late?.duration ?? 0);
  // and never longer than a whole run-out
  for (const m of [nearlyGone, justStarted, fresh, late])
    expect(m?.duration).toBeLessThanOrEqual(480);
});

test("a press during the dips puts the effect back on at once, whatever the dip", () => {
  if (!drain) throw new Error("no drain");
  for (const elapsed of [0, 30, 100, 170, 259]) {
    const where = whereAt(drain, elapsed);
    expect(where.dipping).toBe(true);
    expect(where.open).toBe(1);
    expect(flip(where, false)).toEqual({ choice: true, motion: null });
  }
});

test("a press the moment the run-out begins, before anything has drained, is also at once", () => {
  if (!drain) throw new Error("no drain");
  expect(flip(whereAt(drain, 260), false)).toEqual({
    choice: true,
    motion: null,
  });
});

test("every press changes the stored choice, at rest or moving", () => {
  if (!drain || !fill) throw new Error("no motion");
  expect(flip(ON, true).choice).toBe(false);
  expect(flip(OFF, false).choice).toBe(true);
  expect(flip(whereAt(drain, 100), false).choice).toBe(true);
  expect(flip(whereAt(drain, 400), false).choice).toBe(true);
  expect(flip(whereAt(fill, 200), true).choice).toBe(false);
});

// ---- where a motion is

test("the dips go to 40%, full, 20%, full over 260 ms", () => {
  if (!drain) throw new Error("no drain");
  const level = (ms: number) => whereAt(drain, ms).level;
  expect(level(0)).toBe(0.4);
  expect(level(49)).toBe(0.4);
  expect(level(50)).toBe(1);
  expect(level(149)).toBe(1);
  expect(level(150)).toBe(0.2);
  expect(level(189)).toBe(0.2);
  expect(level(190)).toBe(1);
  expect(level(259)).toBe(1);
  expect(level(400)).toBe(1);
});

test("the run-out eases in: slow to start, then quick, from whole to the toggle", () => {
  if (!drain) throw new Error("no drain");
  const open = (run: number) => whereAt(drain, 260 + run).open;
  expect(open(0)).toBe(1);
  expect(open(480)).toBe(0);
  expect(open(1000)).toBe(0);
  // eases in: by half the time less than half has gone
  expect(open(240)).toBeGreaterThan(0.5);
  expect(open(120)).toBeGreaterThan(open(240));
  expect(open(360)).toBeGreaterThan(open(480));
});

test("the fill eases out: quick to start, then slow, from the toggle to whole", () => {
  if (!fill) throw new Error("no fill");
  const open = (ms: number) => whereAt(fill, ms).open;
  expect(open(0)).toBe(0);
  expect(open(480)).toBe(1);
  expect(open(2000)).toBe(1);
  // eases out: by half the time more than half has come
  expect(open(240)).toBeGreaterThan(0.5);
  expect(open(120)).toBeLessThan(open(240));
});

test("the fill is the run-out reversed: the same edge, played backwards", () => {
  if (!drain || !fill) throw new Error("no motion");
  for (const run of [0, 100, 240, 380, 480]) {
    const drained = whereAt(drain, 260 + run).open;
    const filled = whereAt(fill, 480 - run).open;
    expect(filled).toBeCloseTo(drained, 9);
  }
});

test("a turned-round motion starts where the edge was and ends at the other end", () => {
  if (!drain) throw new Error("no drain");
  const turned = flip(whereAt(drain, 260 + 200), false).motion;
  if (!turned) throw new Error("no motion");
  expect(whereAt(turned, 0).open).toBeCloseTo(turned.from, 9);
  expect(whereAt(turned, turned.duration).open).toBe(1);
  expect(whereAt(turned, turned.duration - 1).moving).toBe(true);
  expect(whereAt(turned, turned.duration).moving).toBe(false);
  const back = flip(whereAt(turned, 30), true).motion;
  if (!back) throw new Error("no motion");
  expect(whereAt(back, back.duration).open).toBe(0);
});

test("a motion that has ended is at rest", () => {
  if (!drain || !fill) throw new Error("no motion");
  expect(whereAt(drain, 740 + 1)).toMatchObject({ open: 0, moving: false });
  expect(whereAt(fill, 480 + 1)).toMatchObject({ open: 1, moving: false });
});
