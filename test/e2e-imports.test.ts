import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Every e2e spec runs as the desktop under test's visitor (`later` unless it
// says otherwise), so each takes `test` from e2e/desktop.ts, never straight
// from Playwright (#206, Testing Decisions).

const dir = join(import.meta.dir, "..", "e2e");
const specs = readdirSync(dir).filter((f) => f.endsWith(".e2e.ts"));

/** The names a source imports from `module`, `type` imports left out. */
function namesFrom(source: string, module: string): string[] {
  const from = new RegExp(
    String.raw`import\s*(type\s+)?\{([^}]*)\}\s*from\s*["']${module}["']`,
    "g",
  );
  return [...source.matchAll(from)].flatMap(([, wholeType, names = ""]) =>
    wholeType
      ? []
      : names
          .split(",")
          .map((n) => n.trim())
          .filter((n) => n && !n.startsWith("type "))
          .map((n) => n.split(/\s+as\s+/)[0] ?? n),
  );
}

test("there are specs to check", () => {
  expect(specs.length).toBeGreaterThan(40);
});

test("the import check sees a direct import of Playwright's test, however it is written", () => {
  expect(
    namesFrom(
      'import { expect, test } from "@playwright/test";',
      "@playwright/test",
    ),
  ).toContain("test");
  expect(
    namesFrom(
      'import {\n  expect,\n  test as it,\n} from "@playwright/test";',
      "@playwright/test",
    ),
  ).toContain("test");
  expect(
    namesFrom(
      'import { expect, type Page } from "@playwright/test";',
      "@playwright/test",
    ),
  ).not.toContain("test");
});

for (const spec of specs)
  test(`${spec} takes test from the desktop under test, not from Playwright`, () => {
    const source = readFileSync(join(dir, spec), "utf8");
    expect(namesFrom(source, "@playwright/test")).not.toContain("test");
  });
