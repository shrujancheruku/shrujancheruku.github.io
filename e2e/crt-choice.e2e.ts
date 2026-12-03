// The crt choice and the session (#206, "The crt choice and the decision"):
// the effect's state as each load of a browser session begins, for each stored
// choice. Real visitors, so nothing is set up front but the stored choice.
import { expect, type Page } from "@playwright/test";
import { phones, ready, test } from "./desktop";

test.use({ visitor: "new" });

const root = (page: Page) => page.locator("html");

const stored = (page: Page) => page.evaluate(() => localStorage.getItem("crt"));

/** A visitor who chose `choice` in an earlier session: stored before the first load, never rewritten. */
const chose = (page: Page, choice: "on" | "off") =>
  page.addInitScript((c) => {
    if (localStorage.getItem("crt") === null) localStorage.setItem("crt", c);
  }, choice);

for (const [name, phone] of [
  ["wide screen", {}] as const,
  ...phones("Pixel 7"),
]) {
  test.describe(name, () => {
    test.use(phone);

    test("no stored choice: the effect on for the look, then drained by itself, leaving no mark; a reload lands with the effect off and nothing saved", async ({
      page,
    }) => {
      await ready(page);
      await expect(root(page)).toHaveAttribute("data-crt", "off", {
        timeout: 10_000,
      });
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      await page.reload();
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      await expect(
        page.getByRole("button", { name: "crt effect" }),
      ).toHaveAttribute("aria-pressed", "false");
      expect(await stored(page)).toBeNull();
    });

    test('a stored "on": the effect on, switch-on played and settled; on, with no switch-on, on a later load', async ({
      page,
    }) => {
      await chose(page, "on");
      await ready(page);
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      await page.reload();
      await expect(root(page)).toHaveAttribute("data-crt", "on");
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      expect(await stored(page)).toBe("on");
    });

    test('a stored "off": the effect off and unmarked on the first load and a later one', async ({
      page,
    }) => {
      await chose(page, "off");
      await ready(page);
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      await page.reload();
      await expect(root(page)).toHaveAttribute("data-crt", "off");
      await expect(root(page)).not.toHaveAttribute("data-switch-on");
      expect(await stored(page)).toBe("off");
    });
  });
}

test("only a flip of the toggle is saved: off, then on", async ({ page }) => {
  await ready(page);
  expect(await stored(page)).toBeNull();
  await page.keyboard.press("e");
  await expect(root(page)).toHaveAttribute("data-crt", "off");
  expect(await stored(page)).toBe("off");
  await page.getByRole("button", { name: "crt effect" }).click();
  await expect(root(page)).toHaveAttribute("data-crt", "on");
  expect(await stored(page)).toBe("on");
});

test("storage unavailable: every load is the session's first, and nothing throws", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"])
      Object.defineProperty(window, name, {
        get() {
          throw new Error("denied");
        },
      });
  });
  await ready(page);
  await expect(root(page)).toHaveAttribute("data-crt", "off", {
    timeout: 10_000,
  });
  await expect(root(page)).not.toHaveAttribute("data-switch-on");
  // the sequence plays again on this load: the effect starts on
  await page.reload();
  await expect(root(page)).toHaveAttribute("data-crt", "on");
  await expect(root(page)).toHaveAttribute("data-crt", "off", {
    timeout: 10_000,
  });
  await expect(root(page)).not.toHaveAttribute("data-switch-on");
  expect(errors).toEqual([]);
});
