// The crt effect and the switch-on as the specs read and drive them (#206):
// the root, the toggle, the stored choice, the switch-on's phases and the
// ring, and a fade held on its first frame. Shared by the switch-on, the crt
// choice, the flip and the automatic drain specs.
import type { Page } from "@playwright/test";
import { CRT_KEY } from "../src/lib/themes";

export const root = (page: Page) => page.locator("html");

export const toggle = (page: Page) =>
  page.getByRole("button", { name: "crt effect" });

/** The stored crt choice: "on", "off" or null. */
export const stored = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), CRT_KEY);

/** A visitor who chose `choice` in an earlier session: stored before the first load, never rewritten. */
export const chose = (page: Page, choice: "on" | "off") =>
  page.addInitScript(
    ([key, c]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, c);
    },
    [CRT_KEY, choice] as const,
  );

/** `data-switch-on` now (null: absent). */
export const phase = (page: Page) =>
  root(page).evaluate((r) => r.dataset.switchOn ?? null);

/**
 * Record, from the first moment of every load, every value `data-switch-on`
 * takes (null: removed), in order, and every time the toggle gets a ring.
 */
export async function recordPhases(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __phases: (string | null)[];
      __rings: number;
    };
    w.__phases = [];
    w.__rings = 0;
    new MutationObserver((records) => {
      const v = document.documentElement.getAttribute("data-switch-on");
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

/** The phases `recordPhases` saw. */
export const phases = (page: Page): Promise<(string | null)[]> =>
  page.evaluate(
    () => (window as unknown as { __phases: (string | null)[] }).__phases,
  );

/** How many rings `recordPhases` saw. */
export const rings = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __rings: number }).__rings);

/**
 * Hold the fade on its first frame, so an input can arrive "during" it on any
 * machine and it ends only when `endFade` says. Only the play state changes:
 * the attribute and the keyframes are the page's own.
 */
export async function freezeFade(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // an init script runs before the document has a root element, so the rule
    // is an adopted sheet, not a <style> appended to <html>
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      'html[data-switch-on="fade"] .picture{animation-play-state:paused!important}',
    );
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  });
}

/** The switch-on settles on its own: its 900 ms fade ends. */
export const endFade = (page: Page) =>
  page.evaluate(() => {
    for (const a of document.querySelector(".picture")?.getAnimations() ?? [])
      a.finish();
  });
