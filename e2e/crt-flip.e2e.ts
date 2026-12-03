// Drain and fill on a hand flip of the crt toggle (#206, "The drain and the
// fill"): the button or E turns the effect off by draining it into the toggle
// and on by filling it back out. Phase order and end states only, never a
// pixel: the screen, the toggle and the stored choice must agree when it ends.
// The few tests that step through a motion run it on page.clock, which moves
// timers, animation frames and performance.now (not CSS keyframes or
// transitions, which run on real time, so nothing here reads one).
import { expect, type Page } from "@playwright/test";
import { phones, ready, test } from "./desktop";

// The effect's own flips, for a visitor who kept it on.
test.use({ visitor: "kept" });

const root = (page: Page) => page.locator("html");
const toggle = (page: Page) => page.getByRole("button", { name: "crt effect" });
const canvas = (page: Page) => page.locator("#crt-canvas");
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("crt"));

/** `data-crt/data-crt-motion` now: "on/-", "on/drain", "on/fill" or "off/-". */
const state = (page: Page) =>
  root(page).evaluate((r) => `${r.dataset.crt}/${r.dataset.crtMotion ?? "-"}`);

/** Every state of those two attributes from the first moment of every load, in order. */
async function recordStates(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __states: string[] };
    w.__states = [];
    new MutationObserver(() => {
      const r = document.documentElement;
      if (!r.dataset.crt) return;
      const now = `${r.dataset.crt}/${r.dataset.crtMotion ?? "-"}`;
      if (w.__states.at(-1) !== now) w.__states.push(now);
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-crt", "data-crt-motion"],
    });
  });
}

const states = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __states: string[] }).__states);

type How = "button" | "E";

/** One hand flip, by real input. */
async function press(page: Page, how: How): Promise<void> {
  if (how === "E") await page.keyboard.press("e");
  else await toggle(page).click();
}

/** The screen, the toggle and the stored choice agree on `on`, with nothing moving. */
async function expectAgree(page: Page, on: boolean): Promise<void> {
  await expect(root(page)).not.toHaveAttribute("data-crt-motion");
  await expect(root(page)).toHaveAttribute("data-crt", on ? "on" : "off");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", String(on));
  await expect(page.locator("[data-crt-state]")).toHaveText(on ? "on" : "off");
  expect(await stored(page)).toBe(on ? "on" : "off");
  if (on) await expect(canvas(page)).toBeVisible();
  else await expect(canvas(page)).toBeHidden();
}

for (const [name, phone] of [
  ["wide screen", {}] as const,
  ...phones("Pixel 7"),
]) {
  test.describe(name, () => {
    test.use(phone);

    for (const how of ["button", "E"] as const) {
      test(`a hand flip by the ${how}: off drains into the toggle, on fills out of it, and the screen, the toggle and the stored choice agree`, async ({
        page,
      }) => {
        await recordStates(page);
        await ready(page);
        await expectAgree(page, true);

        await press(page, how);
        await expectAgree(page, false);
        expect(await states(page)).toEqual(["on/-", "on/drain", "off/-"]);

        await press(page, how);
        await expectAgree(page, true);
        expect(await states(page)).toEqual([
          "on/-",
          "on/drain",
          "off/-",
          "on/fill",
          "on/-",
        ]);
      });
    }

    test("the toggle, the tooltip and the stored choice change on the press; only the screen takes time", async ({
      page,
    }) => {
      await ready(page);
      // one task: the press, and what it left behind before any frame
      const off = await page.evaluate(() => {
        const button =
          document.querySelector<HTMLButtonElement>('[data-act="crt"]');
        button?.click();
        const r = document.documentElement;
        return {
          pressed: button?.getAttribute("aria-pressed"),
          tip: document.querySelector("[data-crt-state]")?.textContent,
          stored: localStorage.getItem("crt"),
          crt: r.dataset.crt,
          motion: r.dataset.crtMotion,
        };
      });
      expect(off).toEqual({
        pressed: "false",
        tip: "off",
        stored: "off",
        crt: "on",
        motion: "drain",
      });
      await expectAgree(page, false);

      const on = await page.evaluate(() => {
        const button =
          document.querySelector<HTMLButtonElement>('[data-act="crt"]');
        button?.click();
        const r = document.documentElement;
        return {
          pressed: button?.getAttribute("aria-pressed"),
          tip: document.querySelector("[data-crt-state]")?.textContent,
          stored: localStorage.getItem("crt"),
          crt: r.dataset.crt,
          motion: r.dataset.crtMotion,
        };
      });
      expect(on).toEqual({
        pressed: "true",
        tip: "on",
        stored: "on",
        crt: "on",
        motion: "fill",
      });
      await expectAgree(page, true);
    });

    test("a burst of quick presses, by the button and by E, ends with the screen, the toggle and the stored choice in agreement", async ({
      page,
    }) => {
      await recordStates(page);
      await ready(page);
      // an odd burst: the effect ends off
      for (const how of [
        "E",
        "button",
        "E",
        "E",
        "button",
        "E",
        "button",
      ] as const)
        await press(page, how);
      await expectAgree(page, false);
      // an even burst: back to off, from off
      for (const how of ["button", "E", "E", "button"] as const)
        await press(page, how);
      await expectAgree(page, false);
      await press(page, "E");
      await expectAgree(page, true);
      // the effect never moved without being on, and never went off mid-motion
      for (const s of await states(page))
        expect(["on/-", "on/drain", "on/fill", "off/-"]).toContain(s);
    });
  });
}

test.describe("turning round, stepped on page.clock", () => {
  /** A desktop whose timers and frames only move when the test says so. */
  async function paused(page: Page): Promise<void> {
    await page.clock.install();
    await ready(page);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000);
  }
  const glow = (page: Page) =>
    root(page).evaluate((r) => r.dataset.crtGlow ?? null);
  const opacity = (page: Page) =>
    canvas(page).evaluate((c) => (c as HTMLElement).style.opacity);

  test("the drain: two dips, then the run-out, behind a soft mask, ending off", async ({
    page,
  }) => {
    await paused(page);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/drain");
    // the dips are the canvas's opacity: 40%, full, 20%, full
    await page.clock.runFor(25);
    expect(await opacity(page)).toBe("0.4");
    expect(await glow(page)).toBe("off");
    await page.clock.runFor(50);
    expect(await opacity(page)).toBe("");
    expect(await glow(page)).toBe("on");
    await page.clock.runFor(95);
    expect(await opacity(page)).toBe("0.2");
    expect(await glow(page)).toBe("off");
    await page.clock.runFor(40);
    expect(await opacity(page)).toBe("");
    expect(await glow(page)).toBe("on");
    // the run-out: a soft mask-image, never a clip-path
    await page.clock.runFor(90);
    expect(await state(page)).toBe("on/drain");
    expect(await glow(page)).toBe("off");
    const shape = await canvas(page).evaluate((c) => {
      const s = getComputedStyle(c);
      return { mask: s.maskImage, clip: s.clipPath };
    });
    expect(shape.mask).toContain("radial-gradient");
    expect(shape.clip).toBe("none");
    await page.clock.runFor(1000);
    await expectAgree(page, false);
    expect(await glow(page)).toBeNull();
    await expect(canvas(page)).toHaveCSS("mask-image", "none");
  });

  test("a press during the dips puts the effect back on at once", async ({
    page,
  }) => {
    await recordStates(page);
    await paused(page);
    await page.keyboard.press("e");
    await page.clock.runFor(100);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/-");
    await expectAgree(page, true);
    await page.clock.runFor(1000);
    await expectAgree(page, true);
    expect(await states(page)).toEqual(["on/-", "on/drain", "on/-"]);
  });

  test("a press during the run-out fills back from where the edge is, and a press during that drains again, the effect never going off", async ({
    page,
  }) => {
    await recordStates(page);
    await paused(page);
    await page.keyboard.press("e");
    await page.clock.runFor(260 + 240);
    expect(await state(page)).toBe("on/drain");
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/fill");
    await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
    expect(await stored(page)).toBe("on");
    // the edge is part way: still masked
    await expect(canvas(page)).not.toHaveCSS("mask-image", "none");
    await page.clock.runFor(100);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/drain");
    expect(await stored(page)).toBe("off");
    await page.clock.runFor(1000);
    await expectAgree(page, false);
    expect(await states(page)).toEqual([
      "on/-",
      "on/drain",
      "on/fill",
      "on/drain",
      "off/-",
    ]);
  });

  test("a shorter distance takes less time", async ({ page }) => {
    await paused(page);
    await page.keyboard.press("e");
    // the run-out has only just begun: filling back is a short way
    await page.clock.runFor(260 + 30);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/fill");
    await page.clock.runFor(100);
    expect(await state(page)).toBe("on/fill");
    // well inside a whole fill (480 ms)
    await page.clock.runFor(100);
    expect(await state(page)).toBe("on/-");
    await expectAgree(page, true);
  });

  test("a press during a fill drains from there, with no dips", async ({
    page,
  }) => {
    await recordStates(page);
    await paused(page);
    await page.keyboard.press("e");
    await page.clock.runFor(1000);
    await expectAgree(page, false);
    await page.keyboard.press("e");
    await page.clock.runFor(200);
    expect(await state(page)).toBe("on/fill");
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/drain");
    // no dips: the canvas never dims
    await page.clock.runFor(25);
    expect(await opacity(page)).toBe("");
    await page.clock.runFor(1000);
    await expectAgree(page, false);
    expect(await states(page)).toEqual([
      "on/-",
      "on/drain",
      "off/-",
      "on/fill",
      "on/drain",
      "off/-",
    ]);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("hand flips are instant: no motion, the screen follows the press at once", async ({
    page,
  }) => {
    await recordStates(page);
    await ready(page);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("off/-");
    await expectAgree(page, false);
    await page.keyboard.press("e");
    expect(await state(page)).toBe("on/-");
    await expectAgree(page, true);
    expect(await states(page)).toEqual(["on/-", "off/-", "on/-"]);
  });
});

test.describe("a browser without WebGL 2", () => {
  test("the same drain and fill, the glow and the glass fading over the same times", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        id: string,
        ...rest: unknown[]
      ) {
        if (id === "webgl2") return null;
        return (real as (...a: unknown[]) => unknown).call(this, id, ...rest);
      } as typeof real;
    });
    await recordStates(page);
    await ready(page);
    await expect(canvas(page)).toHaveCSS("backdrop-filter", "none");
    await page.keyboard.press("e");
    await expectAgree(page, false);
    await page.keyboard.press("e");
    await expectAgree(page, true);
    expect(await states(page)).toEqual([
      "on/-",
      "on/drain",
      "off/-",
      "on/fill",
      "on/-",
    ]);
  });
});
