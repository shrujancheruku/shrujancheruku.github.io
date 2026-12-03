// The look and the automatic drain (#206, "The automatic drain"): 1.5 s after
// the switch-on settles, the effect drains by itself into its toggle, which
// pops with a ring. Phase order and end states, never a pixel. The stepped
// tests run on page.clock, which moves timers, animation frames and
// performance.now but not CSS animations (the 900 ms fade and the 3 s failsafe
// are CSS): the fade is held on its first frame and ended by hand, so the
// settle, and with it the 1.5 s look, starts exactly when the test says.
import { expect, type Page } from "@playwright/test";
import { addressesOf, phones, ready, test } from "./desktop";

test.use({ visitor: "new" });

const root = (page: Page) => page.locator("html");
const toggle = (page: Page) => page.getByRole("button", { name: "crt effect" });
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("crt"));
const phase = (page: Page) =>
  root(page).evaluate((r) => r.dataset.switchOn ?? null);
const motion = (page: Page) =>
  root(page).evaluate((r) => r.dataset.crtMotion ?? null);
const pressed = (page: Page) => toggle(page).getAttribute("aria-pressed");

/** Every value `data-switch-on` takes, and every time the toggle gets a ring, in order. */
async function record(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __phases: (string | null)[];
      __rings: number;
    };
    w.__phases = [];
    w.__rings = 0;
    new MutationObserver((records) => {
      const r = document.documentElement;
      const v = r.getAttribute("data-switch-on");
      if (w.__phases.at(-1) !== v) w.__phases.push(v);
      for (const m of records)
        if (
          m.attributeName === "data-ring" &&
          (m.target as HTMLElement).hasAttribute("data-ring")
        )
          w.__rings++;
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-switch-on", "data-ring"],
    });
  });
}
const phases = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __phases: (string | null)[] }).__phases,
  );
const rings = (page: Page) =>
  page.evaluate(() => (window as unknown as { __rings: number }).__rings);

/** Hold the fade on its first frame, so it ends only when `endFade` says. */
async function freezeFade(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const s = document.createElement("style");
    s.textContent =
      'html[data-switch-on="fade"] .picture{animation-play-state:paused!important}';
    document.documentElement.append(s);
  });
}

/** The switch-on settles on its own: its 900 ms fade ends. */
const endFade = (page: Page) =>
  page.evaluate(() => {
    for (const a of document.querySelector(".picture")?.getAnimations() ?? [])
      a.finish();
  });

/** The new visitor's desktop in the fade, its fade held, its clock held. */
async function inTheFade(page: Page, path = "/"): Promise<void> {
  await freezeFade(page);
  await page.clock.install();
  await page.goto(path);
  await expect(root(page)).toHaveAttribute("data-switch-on", "fade");
  await expect(page.locator("main.area")).toHaveAttribute("data-ready", "true");
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);
}

/** The new visitor's desktop in the 1.5 s look, its clock held. */
async function inTheLook(page: Page, path = "/"): Promise<void> {
  await inTheFade(page, path);
  await endFade(page);
  await expect(root(page)).toHaveAttribute("data-switch-on", "preview");
}

/** Past the look, to the first frame of the automatic drain. */
async function intoTheDrain(page: Page): Promise<void> {
  await page.clock.runFor(1500);
  expect(await phase(page)).toBe("drain");
}

for (const [name, phone] of [
  ["wide screen", {}] as const,
  ...phones("Pixel 7"),
]) {
  test.describe(name, () => {
    test.use(phone);

    test("no stored choice: preview 1.5 s after the settle, then the drain by itself, ending off with the toggle unpressed and nothing saved", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await pressed(page)).toBe("true");
      await page.clock.runFor(1499);
      expect(await phase(page)).toBe("preview");
      await page.clock.runFor(1);
      expect(await phase(page)).toBe("drain");
      expect(await motion(page)).toBe("drain");
      await page.clock.runFor(2000);
      expect(await phases(page)).toEqual([
        "hold",
        "fade",
        "preview",
        "drain",
        null,
      ]);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await motion(page)).toBeNull();
      expect(await pressed(page)).toBe("false");
      await expect(page.locator("[data-crt-state]")).toHaveText("off");
      expect(await stored(page)).toBeNull();
    });

    test("the toggle's pressed state flickers with the dips; on arrival the ring plays once, 600 ms", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await intoTheDrain(page);
      await page.clock.runFor(25);
      expect(await pressed(page)).toBe("false");
      await page.clock.runFor(50);
      expect(await pressed(page)).toBe("true");
      await page.clock.runFor(95);
      expect(await pressed(page)).toBe("false");
      await page.clock.runFor(40);
      expect(await pressed(page)).toBe("true");
      // the run-out: no ring yet
      expect(await rings(page)).toBe(0);
      await page.clock.runFor(1000);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await pressed(page)).toBe("false");
      expect(await rings(page)).toBe(1);
      await expect(toggle(page)).toHaveAttribute("data-ring", "");
      // the ring is a 600 ms animation on the toggle, in the accent colour
      const ring = await toggle(page).evaluate((b) =>
        b.getAnimations({ subtree: true }).map((a) => ({
          name: (a as CSSAnimation).animationName,
          duration: a.effect?.getComputedTiming().duration,
        })),
      );
      expect(ring.some((a) => a.duration === 600)).toBe(true);
      await page.clock.runFor(1000);
      await expect(toggle(page)).not.toHaveAttribute("data-ring");
      expect(await rings(page)).toBe(1);
    });

    test("the ring never plays on a hand flip", async ({ page }) => {
      await record(page);
      await inTheLook(page);
      await page.keyboard.press("e");
      await page.clock.runFor(3000);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      await page.keyboard.press("e");
      await page.clock.runFor(3000);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      await toggle(page).click();
      await page.clock.runFor(3000);
      expect(await rings(page)).toBe(0);
    });

    test("a flip during the look drains with no ring and saves off; the automatic drain never plays", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await page.clock.runFor(700);
      await page.keyboard.press("e");
      expect(await stored(page)).toBe("off");
      expect(await pressed(page)).toBe("false");
      expect(await phase(page)).toBeNull();
      await page.clock.runFor(5000);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await phases(page)).toEqual(["hold", "fade", "preview", null]);
      expect(await rings(page)).toBe(0);
      expect(await stored(page)).toBe("off");
    });

    test("a flip during the switch-on drains with no ring, saves off, and the look never starts", async ({
      page,
    }) => {
      await record(page);
      await inTheFade(page);
      await page.keyboard.press("e");
      await page.clock.runFor(5000);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await stored(page)).toBe("off");
      expect(await phases(page)).not.toContain("drain");
      expect(await phase(page)).toBeNull();
      expect(await rings(page)).toBe(0);
    });

    test("a flip during the automatic drain turns it round: it fills back, on is saved, no ring", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await intoTheDrain(page);
      await page.clock.runFor(260 + 400);
      expect(await motion(page)).toBe("drain");
      await page.keyboard.press("e");
      expect(await stored(page)).toBe("on");
      expect(await pressed(page)).toBe("true");
      expect(await phase(page)).toBeNull();
      expect(await motion(page)).toBe("fill");
      // it fills back from where the edge is: the edge was 400 ms into a
      // 480 ms run-out (about 30% open), so the way back is about 330 ms, less
      // than a whole fill (480 ms)
      // and the effect has not restarted from closed
      await page.clock.runFor(250);
      expect(await motion(page)).toBe("fill");
      await page.clock.runFor(120);
      expect(await motion(page)).toBeNull();
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await pressed(page)).toBe("true");
      expect(await stored(page)).toBe("on");
      expect(await rings(page)).toBe(0);
    });

    test("a press during the dips puts the effect back on at once", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await intoTheDrain(page);
      await page.clock.runFor(100);
      await toggle(page).click();
      expect(await motion(page)).toBeNull();
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await stored(page)).toBe("on");
      await page.clock.runFor(3000);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await rings(page)).toBe(0);
    });

    test("E during the dips of the automatic drain: no ring, the effect on and pressed, on saved", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await intoTheDrain(page);
      // 25 ms in, the dips have the effect dim and the toggle unpressed
      await page.clock.runFor(25);
      expect(await pressed(page)).toBe("false");
      await page.keyboard.press("e");
      expect(await rings(page)).toBe(0);
      await expect(toggle(page)).not.toHaveAttribute("data-ring");
      expect(await pressed(page)).toBe("true");
      await expect(page.locator("[data-crt-state]")).toHaveText("on");
      expect(await phase(page)).toBeNull();
      await page.clock.runFor(3000);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await stored(page)).toBe("on");
      expect(await rings(page)).toBe(0);
    });

    test("other inputs during the drain do their normal job and the drain plays out", async ({
      page,
    }) => {
      await record(page);
      await inTheLook(page);
      await intoTheDrain(page);
      await page.clock.runFor(300);
      const step = await page.locator("main.area").getAttribute("data-step");
      await page.keyboard.press("ArrowDown");
      await page.clock.runFor(3000);
      await expect(page.locator("main.area")).not.toHaveAttribute(
        "data-step",
        step ?? "0",
      );
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await rings(page)).toBe(1);
      expect(await stored(page)).toBeNull();
    });

    test("a stored on: no look, no drain, no ring", async ({ page }) => {
      await page.addInitScript(() => {
        if (localStorage.getItem("crt") === null)
          localStorage.setItem("crt", "on");
      });
      await record(page);
      await inTheFade(page);
      await endFade(page);
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      await page.clock.runFor(5000);
      expect(await phases(page)).toEqual(["hold", "fade", null]);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      expect(await pressed(page)).toBe("true");
      expect(await rings(page)).toBe(0);
    });

    test("no WebGL 2: the drain and the ring still play", async ({ page }) => {
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          kind: string,
          ...rest: unknown[]
        ) {
          if (kind === "webgl2") return null;
          return (real as (...a: unknown[]) => unknown).call(
            this,
            kind,
            ...rest,
          );
        } as typeof real;
      });
      await record(page);
      await inTheLook(page);
      await page.clock.runFor(1500 + 2000);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      expect(await phases(page)).toEqual([
        "hold",
        "fade",
        "preview",
        "drain",
        null,
      ]);
      expect(await rings(page)).toBe(1);
    });
  });
}

test.describe("once per session", () => {
  test("a deep address plays it; a reload during the look lands with the effect off and nothing saved", async ({
    page,
    browser,
  }) => {
    await ready(page);
    const deep = (await addressesOf(page)).find((a) => a !== "/") ?? "/";
    const fresh = await browser.newContext();
    const visit = await fresh.newPage();
    await record(visit);
    await visit.goto(deep);
    await expect(visit.locator("html")).toHaveAttribute(
      "data-switch-on",
      "preview",
    );
    await expect(visit.locator("html")).toHaveAttribute("data-crt", "on");
    await visit.reload();
    await ready(visit, deep);
    await expect(visit.locator("html")).not.toHaveAttribute("data-switch-on");
    await expect(visit.locator("html")).toHaveAttribute("data-crt", "off");
    expect(await stored(visit)).toBeNull();
    await fresh.close();
  });

  test("a reload after the drain, and Back, show the desktop at once with the effect off", async ({
    page,
  }) => {
    await ready(page);
    await expect(root(page)).toHaveAttribute("data-crt", "off", {
      timeout: 10_000,
    });
    await expect(root(page)).not.toHaveAttribute("data-switch-on");
    await page.reload();
    await ready(page);
    await expect(root(page)).toHaveAttribute("data-crt", "off");
    await expect(root(page)).not.toHaveAttribute("data-switch-on");
    expect(await stored(page)).toBeNull();
  });

  test("the resume and Back: the desktop is there at once, effect off, no switch-on, nothing saved", async ({
    page,
  }) => {
    await ready(page);
    await expect(root(page)).toHaveAttribute("data-crt", "off", {
      timeout: 10_000,
    });
    await page.goto("/resume/");
    await page.goBack();
    await expect(page.locator("main.area")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await expect(root(page)).toHaveAttribute("data-crt", "off");
    await expect(root(page)).not.toHaveAttribute("data-switch-on");
    expect(await stored(page)).toBeNull();
  });

  test("a fresh context plays the whole sequence again, as on the first load", async ({
    page,
    browser,
  }) => {
    await record(page);
    await ready(page);
    await expect(root(page)).toHaveAttribute("data-crt", "off", {
      timeout: 10_000,
    });
    const first = await phases(page);
    expect(first).toEqual(["hold", "fade", "preview", "drain", null]);
    const fresh = await browser.newContext();
    const again = await fresh.newPage();
    await record(again);
    await again.goto("/");
    await expect(again.locator("html")).toHaveAttribute("data-crt", "off", {
      timeout: 10_000,
    });
    await expect(again.locator("html")).not.toHaveAttribute("data-switch-on");
    expect(await phases(again)).toEqual(first);
    expect(await stored(again)).toBeNull();
    await fresh.close();
  });

  test("storage unavailable: every load plays the sequence and ends with the effect off and nothing saved", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      for (const name of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, name, {
          get() {
            throw new Error("denied");
          },
        });
    });
    await record(page);
    const whole = ["hold", "fade", "preview", "drain", null];
    for (const load of [() => page.goto("/"), () => page.reload()]) {
      await load();
      await expect(root(page)).toHaveAttribute("data-crt", "off", {
        timeout: 10_000,
      });
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      expect(await phases(page)).toEqual(whole);
      expect(await pressed(page)).toBe("false");
    }
  });
});

test.describe("the failsafe and the cut are followed by the look and the drain", () => {
  test("the failsafe: the late script's ordinary first appearance, then the look and the drain", async ({
    page,
  }) => {
    await record(page);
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
      .poll(
        () =>
          page
            .locator(".picture")
            .evaluate((e) => getComputedStyle(e as HTMLElement).filter),
        { timeout: 8000 },
      )
      .toBe("none");
    release();
    await expect(root(page)).toHaveAttribute("data-crt", "off", {
      timeout: 15_000,
    });
    expect(await phases(page)).toEqual(["hold", "preview", "drain", null]);
    expect(await rings(page)).toBe(1);
    expect(await stored(page)).toBeNull();
  });
});

test.describe("what page.clock moves", () => {
  test("timers, animation frames and performance.now, not CSS animations", async ({
    page,
  }) => {
    await page.clock.install();
    await ready(page);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000);
    await page.evaluate(() => {
      const w = window as unknown as {
        __probe: { timer: boolean; frames: number; t0: number };
      };
      w.__probe = { timer: false, frames: 0, t0: performance.now() };
      setTimeout(() => {
        w.__probe.timer = true;
      }, 100_000);
      const tick = () => {
        w.__probe.frames++;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const style = document.createElement("style");
      style.textContent =
        "@keyframes probe{from{opacity:1}to{opacity:.5}}#probe{animation:probe 60s linear}";
      document.head.append(style);
      const el = document.createElement("div");
      el.id = "probe";
      document.body.append(el);
    });
    await page.clock.runFor(120_000);
    const seen = await page.evaluate(() => {
      const w = window as unknown as {
        __probe: { timer: boolean; frames: number; t0: number };
      };
      const a = document.getAnimations().find((x) => {
        return (x as CSSAnimation).animationName === "probe";
      });
      return {
        timer: w.__probe.timer,
        frames: w.__probe.frames,
        elapsed: performance.now() - w.__probe.t0,
        state: a?.playState,
        time: Number(a?.currentTime ?? -1),
      };
    });
    expect(seen.timer).toBe(true);
    expect(seen.frames).toBeGreaterThan(1000);
    expect(seen.elapsed).toBeGreaterThanOrEqual(120_000);
    // 120 s of fake time passed; the 60 s CSS animation runs on real time
    expect(seen.state).toBe("running");
    expect(seen.time).toBeLessThan(30_000);
  });
});
