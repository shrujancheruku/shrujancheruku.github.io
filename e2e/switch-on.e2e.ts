// The switch-on (#206, "The switch-on"): the dark hold, the warm fade on a
// desktop whose windows are already in place, the cut and the failsafe.
// Phase order and end states, never a stopwatch: the two ceilings are read as
// declared timings through getAnimations(), and each also gets one real run
// asserting order and outcome only.
import { expect, type Page } from "@playwright/test";
import {
  barItem,
  expectStep,
  expectWorkspace,
  PHONES,
  ready,
  stepNow,
  test,
  workspaceOf,
} from "./desktop";
import { flick } from "./helpers";

test.use({ visitor: "new" });

const root = (page: Page) => page.locator("html");

/** Every value `data-switch-on` takes on this page, in order (null: removed). */
const phases = (page: Page): Promise<(string | null)[]> =>
  page.evaluate(
    () => (window as unknown as { __phases: (string | null)[] }).__phases,
  );

/** Record `data-switch-on` from the first moment of every load. */
async function recordPhases(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __phases: (string | null)[] };
    w.__phases = [];
    new MutationObserver(() => {
      const v = document.documentElement.getAttribute("data-switch-on");
      if (w.__phases.at(-1) !== v) w.__phases.push(v);
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-switch-on"],
    });
  });
}

/**
 * Hold the fade on its first frame, so an input can arrive "during" it on any
 * machine. Only the play state changes: the attribute and the keyframes are
 * the page's own.
 */
async function freezeFade(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const s = document.createElement("style");
    s.textContent =
      'html[data-switch-on="fade"] .picture{animation-play-state:paused!important}';
    document.documentElement.append(s);
  });
}

const pictureFilter = (page: Page) =>
  page
    .locator(".picture")
    .evaluate((e) => getComputedStyle(e as HTMLElement).filter);

const chose = (page: Page, choice: "on" | "off") =>
  page.addInitScript((c) => {
    if (localStorage.getItem("crt") === null) localStorage.setItem("crt", c);
  }, choice);

test.describe("the switch-on, in order", () => {
  test("no stored choice: hold, fade, the look, the drain, then absent; the effect ends off", async ({
    page,
  }) => {
    await recordPhases(page);
    await ready(page);
    await expect(root(page)).not.toHaveAttribute("data-switch-on", {
      timeout: 10_000,
    });
    expect(await phases(page)).toEqual([
      "hold",
      "fade",
      "preview",
      "drain",
      null,
    ]);
    await expect(root(page)).toHaveAttribute("data-crt", "off");
  });

  test('a stored "on": the switch-on plays and the effect is kept', async ({
    page,
  }) => {
    await chose(page, "on");
    await recordPhases(page);
    await ready(page);
    await expect(root(page)).not.toHaveAttribute("data-switch-on");
    expect(await phases(page)).toEqual(["hold", "fade", null]);
    await expect(root(page)).toHaveAttribute("data-crt", "on");
    expect(await page.evaluate(() => localStorage.getItem("crt"))).toBe("on");
  });

  test('a stored "off": no hold, no fade', async ({ page }) => {
    await chose(page, "off");
    await recordPhases(page);
    await ready(page);
    expect(await phases(page)).toEqual([]);
    expect(await pictureFilter(page)).toBe("none");
  });

  test("reduced motion: no hold, no fade", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await recordPhases(page);
    await ready(page);
    expect(await phases(page)).toEqual([]);
  });

  test("a later load of the session: no hold, no fade", async ({ page }) => {
    await ready(page);
    await expect(root(page)).not.toHaveAttribute("data-switch-on");
    await recordPhases(page);
    await page.reload();
    await ready(page);
    expect(await phases(page)).toEqual([]);
  });

  test("no WebGL 2: the same fade", async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        kind: string,
        ...rest: unknown[]
      ) {
        if (kind === "webgl2") return null;
        return (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof real;
    });
    await recordPhases(page);
    await ready(page);
    await expect(root(page)).not.toHaveAttribute("data-switch-on", {
      timeout: 10_000,
    });
    expect(await phases(page)).toEqual([
      "hold",
      "fade",
      "preview",
      "drain",
      null,
    ]);
  });
});

test.describe("the picture", () => {
  test("a wrapper in the screen holds the status bar, the windows and the crt canvas; the bezel and glass stay on the screen; nothing is transformed", async ({
    page,
  }) => {
    await freezeFade(page);
    await page.goto("/");
    await expect(root(page)).toHaveAttribute("data-switch-on", "fade");
    const shape = await page.evaluate(() => {
      const screen = document.querySelector(".screen");
      const picture = document.querySelector(".picture");
      return {
        direct: picture?.parentElement === screen,
        holds: ["header.bar", "main.area", "#crt-canvas"].map(
          (s) => picture?.querySelector(s) != null,
        ),
        transform: getComputedStyle(picture as Element).transform,
        screenFilter: getComputedStyle(screen as Element).filter,
        // the screen's glass is lit during the fade
        glass: getComputedStyle(screen as Element, "::after").content,
      };
    });
    expect(shape.direct).toBe(true);
    expect(shape.holds).toEqual([true, true, true]);
    expect(shape.transform).toBe("none");
    expect(shape.screenFilter).toBe("none");
    expect(shape.glass).not.toBe("none");
  });

  test("with the mark, CSS alone keeps the picture dark from first paint, on a near-black screen", async ({
    page,
  }) => {
    // the script never arrives: only the head script and CSS ran
    await page.route("**/_astro/*.js", (r) => r.abort());
    await page.goto("/");
    await expect(root(page)).toHaveAttribute("data-switch-on", "hold");
    expect(await pictureFilter(page)).toContain("brightness(0)");
    const screen = await page
      .locator(".screen")
      .evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(screen).toBe("rgb(5, 5, 6)");
  });
});

test.describe("the two ceilings, from declared timings", () => {
  test("the fade is 900 ms; it starts when the windows are placed, with none moving", async ({
    page,
  }) => {
    await freezeFade(page);
    await page.goto("/");
    await expect(root(page)).toHaveAttribute("data-switch-on", "fade");
    const timing = await page.evaluate(() =>
      document
        .querySelector(".picture")
        ?.getAnimations()
        .filter((a) => (a as CSSAnimation).animationName === "switch-on-fade")
        .map((a) => {
          const t = a.effect?.getComputedTiming();
          return { duration: t?.duration, delay: t?.delay };
        }),
    );
    expect(timing).toEqual([{ duration: 900, delay: 0 }]);
    // the windows are already in place
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-retiling",
      "false",
    );
    expect(
      await page.locator(".pane[data-window]:visible").count(),
    ).toBeGreaterThan(0);
  });

  test("the failsafe lifts the dark 3 s after first paint, with no fade", async ({
    page,
  }) => {
    await page.route("**/_astro/*.js", (r) => r.abort());
    await page.goto("/");
    const timing = await page.evaluate(() =>
      document
        .querySelector(".picture")
        ?.getAnimations()
        .filter(
          (a) => (a as CSSAnimation).animationName === "switch-on-failsafe",
        )
        .map((a) => {
          const t = a.effect?.getComputedTiming();
          return { delay: t?.delay, short: Number(t?.duration) <= 1 };
        }),
    );
    expect(timing).toEqual([{ delay: 3000, short: true }]);
  });

  test("real run: with the script held back the dark lifts by itself, and the late script plays the ordinary first appearance", async ({
    page,
  }) => {
    await recordPhases(page);
    let release: () => void = () => {};
    const held = new Promise<void>((r) => {
      release = r;
    });
    await page.route("**/_astro/*.js", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("/", { waitUntil: "commit" });
    await expect(root(page)).toHaveAttribute("data-switch-on", "hold");
    await expect
      .poll(() => pictureFilter(page), { timeout: 8000 })
      .toBe("none");
    // no fade played, the mark is still the head script's
    expect(await phases(page)).toEqual(["hold"]);
    release();
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-ready",
      "true",
    );
    // the switch-on is forfeited, but the look and the drain still follow
    await expect(root(page)).not.toHaveAttribute("data-switch-on", {
      timeout: 10_000,
    });
    expect(await phases(page)).toEqual(["hold", "preview", "drain", null]);
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-retiling",
      "false",
      { timeout: 15_000 },
    );
  });
});

test.describe("the cut: the input still does its job", () => {
  test.beforeEach(async ({ page }) => {
    await freezeFade(page);
    await page.goto("/");
    await expect(root(page)).toHaveAttribute("data-switch-on", "fade");
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-ready",
      "true",
    );
  });

  /** The cut: the dark is gone at once, and the look and the drain still follow. */
  const cut = async (page: Page) => {
    await expect(root(page)).toHaveAttribute("data-switch-on", /preview|drain/);
    expect(await pictureFilter(page)).toBe("none");
    await expect(root(page)).not.toHaveAttribute("data-switch-on", {
      timeout: 10_000,
    });
    await expect(root(page)).toHaveAttribute("data-crt", "off");
  };

  test("a key cuts and steps", async ({ page }) => {
    await page.keyboard.press("ArrowDown");
    await cut(page);
    await expectStep(page, 1);
  });

  test("a scroll cuts and steps", async ({ page }) => {
    const at = { x: 640, y: 400 };
    await flick(page, at);
    await cut(page);
    await expectStep(page, 1);
  });

  test("a click cuts and lands on what it hit", async ({ page }) => {
    await (await barItem(page, "timeline")).click();
    await cut(page);
    await expectWorkspace(page, "timeline");
    expect(await workspaceOf(page)).toBe("timeline");
    expect(await stepNow(page)).toBeGreaterThan(0);
  });
});

test.describe("phone", () => {
  test.use(PHONES["Pixel 7"]);

  test("a tap cuts and lands on what it hit", async ({ page }) => {
    await freezeFade(page);
    await page.goto("/");
    await expect(root(page)).toHaveAttribute("data-switch-on", "fade");
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await (await barItem(page, "timeline")).tap();
    await expect(root(page)).toHaveAttribute("data-switch-on", /preview|drain/);
    await expectWorkspace(page, "timeline");
    await expect(root(page)).not.toHaveAttribute("data-switch-on", {
      timeout: 10_000,
    });
    await expect(root(page)).toHaveAttribute("data-crt", "off");
  });
});
