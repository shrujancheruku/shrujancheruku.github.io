import { expect, test } from "bun:test";
import {
  brightnessLift,
  crtMotion,
  edgeMask,
  edgeRadius,
  edgeReach,
  feather,
  maskAverage,
  scanline,
  scanlineAverage,
  shouldDraw,
} from "../src/lib/crt";

test("draws only while the effect is on and the tab is visible", () => {
  expect(shouldDraw({ on: true, hidden: false })).toBe(true);
  expect(shouldDraw({ on: false, hidden: false })).toBe(false);
  expect(shouldDraw({ on: true, hidden: true })).toBe(false);
});

test("reduced motion freezes flicker and the rolling band, nothing else", () => {
  expect(crtMotion(false)).toEqual({ flicker: 1, band: 1 });
  expect(crtMotion(true)).toEqual({ flicker: 0, band: 0 });
});

test("the mask and the scanlines each darken by their average", () => {
  // The RGB mask averages (1 + .84 + .84) / 3 across each pixel column triple.
  expect(maskAverage()).toBeCloseTo((1 + 0.84 + 0.84) / 3, 9);
  // The scanline factor 1 - .24 · (1 - s)² averages 1 - .24 · 3/8 over a period.
  expect(scanlineAverage()).toBeCloseTo(1 - 0.24 * (3 / 8), 9);
  let sum = 0;
  const n = 3000;
  for (let i = 0; i < n; i++) sum += scanline((3 * i) / n);
  expect(sum / n).toBeCloseTo(scanlineAverage(), 4);
});

test("the brightness lift is the inverse of the mask and scanline averages", () => {
  const lift = brightnessLift();
  expect(lift).toBeGreaterThan(1);
  expect(lift * maskAverage() * scanlineAverage()).toBeCloseTo(1, 9);
});

// ---- the edge of a drain or a fill: a soft mask around the toggle

test("the edge is soft: up to 220 px wide, and 60% of the radius as it gets small", () => {
  expect(feather(1000)).toBe(220);
  expect(feather(367)).toBeCloseTo(220, 9);
  expect(feather(100)).toBe(60);
  expect(feather(14)).toBeCloseTo(8.4, 9);
  expect(feather(0)).toBe(0);
});

test("the edge starts past the far corner, so a whole effect has no edge on the screen", () => {
  // a 1000 x 600 picture, toggle at (900, 20): the far corner is the bottom left
  const corner = Math.hypot(900, 580);
  expect(
    edgeReach({ width: 1000, height: 600 }, { x: 900, y: 20 }),
  ).toBeCloseTo(corner + 220, 9);
});

test("the edge runs from past the far corner to the toggle's own size", () => {
  expect(edgeRadius(1, 14, 1200)).toBe(1200);
  expect(edgeRadius(0, 14, 1200)).toBe(14);
  expect(edgeRadius(0.5, 14, 1200)).toBeCloseTo(607, 9);
});

test("the mask is a radial gradient: solid inside, clear past the radius, no hard edge", () => {
  expect(edgeMask({ x: 900, y: 20 }, 400)).toBe(
    "radial-gradient(circle at 900px 20px, #000 180px, transparent 400px)",
  );
  // small: the feather is 60% of the radius, so the solid core is the other 40%
  expect(edgeMask({ x: 10, y: 5 }, 14)).toBe(
    "radial-gradient(circle at 10px 5px, #000 5.6px, transparent 14px)",
  );
});
