import { expect } from "@playwright/test";
import {
  ready as boot,
  expectStep,
  goTo,
  settle,
  stepOf,
  test,
  type WorkspaceId,
  workspaceOf,
} from "./desktop";
import { flick } from "./helpers";

const DESCRIPTION =
  "I design things and I build them. Give me a problem, not a spec.";

const ADDRESSES: [string, WorkspaceId, string][] = [
  ["/", "opening", "Shrujan Cheruku — Senior Product Engineer"],
  ["/timeline/", "timeline", "Timeline — Shrujan Cheruku"],
  ["/work/", "projects", "Projects — Shrujan Cheruku"],
  ["/about/", "about", "About — Shrujan Cheruku"],
  ["/now/", "sabbatical", "Sabbatical — Shrujan Cheruku"],
  ["/contact/", "contact", "Contact — Shrujan Cheruku"],
];

for (const [path, workspace, title] of ADDRESSES) {
  test(`${path} loads straight into its workspace`, async ({ page }) => {
    await boot(page, path);
    expect(await workspaceOf(page)).toBe(workspace);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      DESCRIPTION,
    );
    expect(new URL(page.url()).pathname).toBe(path);
  });
}

test("a project's address opens its step with the repository name as title", async ({
  page,
}) => {
  await boot(page, "/work/unmacos/");
  await expectStep(page, await stepOf(page, "projects", 3));
  await expect(page).toHaveTitle("unmacos — Shrujan Cheruku");
  await expect(page.locator('meta[name="description"]')).not.toHaveAttribute(
    "content",
    DESCRIPTION,
  );
});

test("scrolling changes address and title and adds no history entry", async ({
  page,
}) => {
  await boot(page, "/");
  const before = await page.evaluate(() => history.length);
  await flick(page, { x: 640, y: 400 });
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/timeline/");
  await expect(page).toHaveTitle("Timeline — Shrujan Cheruku");
  // the timeline scrolls its own entries under a wheel, so leave it by key
  await page.keyboard.press("ArrowDown");
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/work/");
  await expect(page).toHaveTitle("Projects — Shrujan Cheruku");
  await flick(page, { x: 640, y: 400 });
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/work/rapid-radiology/");
  await expect(page).toHaveTitle("rapid-radiology — Shrujan Cheruku");
  await page.keyboard.press("ArrowUp");
  await settle(page);
  await page.keyboard.press("ArrowUp");
  await settle(page);
  await page.keyboard.press("ArrowUp");
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await page.evaluate(() => history.length)).toBe(before);
});

test("a workspace key or a status bar item adds an entry, and Back undoes it", async ({
  page,
}) => {
  await boot(page, "/");
  const before = await page.evaluate(() => history.length);
  await goTo(page, "timeline");
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/timeline/");
  await goTo(page, "contact", "click");
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/contact/");
  expect(await page.evaluate(() => history.length)).toBe(before + 2);

  await page.goBack();
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/timeline/");
  expect(await workspaceOf(page)).toBe("timeline");
  await expect(page).toHaveTitle("Timeline — Shrujan Cheruku");
  await page.goBack();
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/");
  expect(await workspaceOf(page)).toBe("opening");
});

test("Back after scrolling past a jump returns to the jump's origin, not the scroll", async ({
  page,
}) => {
  await boot(page, "/");
  await goTo(page, "about");
  await settle(page);
  await page.keyboard.press("ArrowDown"); // about -> sabbatical, replaces
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/now/");
  await page.goBack();
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/");
});

test("an unknown path boots the desktop with a not-found terminal offering the six workspaces", async ({
  page,
}) => {
  await boot(page, "/no/such/place/");
  await expect(page).toHaveTitle("Not found — Shrujan Cheruku");
  const term = page.locator('.pane[data-window="notfound"]');
  await expect(term).toBeVisible();
  await expect(term).toContainText("/no/such/place/");
  await expect(term.locator("a")).toHaveCount(6);
  // the six places, numbered in the story's order, each linking to its address
  await expect(term.locator("li")).toHaveText([
    /^1\s+opening$/,
    /^2\s+timeline$/,
    /^3\s+projects$/,
    /^4\s+about$/,
    /^5\s+sabbatical$/,
    /^6\s+contact$/,
  ]);
  expect(
    await term
      .locator("a")
      .evaluateAll((els) => els.map((e) => e.getAttribute("href"))),
  ).toEqual(["/", "/timeline/", "/work/", "/about/", "/now/", "/contact/"]);

  await term.getByRole("link", { name: "timeline" }).click();
  await settle(page);
  expect(new URL(page.url()).pathname).toBe("/timeline/");
  await expect(page).toHaveTitle("Timeline — Shrujan Cheruku");
  await expect(term).toBeHidden();
  await page.goBack();
  await settle(page);
  await expect(page).toHaveTitle("Not found — Shrujan Cheruku");
  await expect(term).toBeVisible();
});
