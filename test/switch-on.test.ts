import { describe, expect, test } from "bun:test";
import { decide, headScript, SESSION_KEY } from "../src/lib/switch-on";
import type { CrtChoice } from "../src/lib/themes";

// The spec's table (#206, "The crt choice and the decision"), row by row.
const plays = { switchOn: true, crt: "on", drain: true } as const;
const keeps = { switchOn: true, crt: "on", drain: false } as const;
const on = { switchOn: false, crt: "on", drain: false } as const;
const off = { switchOn: false, crt: "off", drain: false } as const;

const at = (choice: CrtChoice, reducedMotion: boolean, firstLoad: boolean) =>
  decide({ choice, reducedMotion, firstLoad });

describe("the decision", () => {
  test("no choice, no reduced motion, the session's first load: the switch-on plays, the effect starts on and drains", () => {
    expect(at(null, false, true)).toEqual(plays);
  });

  test("no choice, no reduced motion, a later load: no switch-on, the effect starts off", () => {
    expect(at(null, false, false)).toEqual(off);
  });

  test("no choice, reduced motion, any load: no switch-on, the effect starts off", () => {
    expect(at(null, true, true)).toEqual(off);
    expect(at(null, true, false)).toEqual(off);
  });

  test('stored "on", no reduced motion, the session\'s first load: the switch-on plays and the effect stays on', () => {
    expect(at("on", false, true)).toEqual(keeps);
  });

  test('stored "on", no reduced motion, a later load: no switch-on, the effect on', () => {
    expect(at("on", false, false)).toEqual(on);
  });

  test('stored "on", reduced motion, any load: no switch-on, the effect on', () => {
    expect(at("on", true, true)).toEqual(on);
    expect(at("on", true, false)).toEqual(on);
  });

  test('stored "off", whatever the motion or the load: no switch-on, the effect off', () => {
    for (const reduced of [false, true])
      for (const first of [false, true])
        expect(at("off", reduced, first)).toEqual(off);
  });
});

// The page as the head script sees it: storage that works, or throws on every
// touch, and the reduced-motion query.
interface Page {
  localStorage: Storage;
  sessionStorage: Storage;
  matchMedia: (q: string) => { matches: boolean };
  document: { documentElement: { dataset: Record<string, string> } };
}

const storage = (): Storage => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
};

const denied = (): Storage =>
  new Proxy({} as Storage, {
    get() {
      throw new Error("denied");
    },
  });

function pageWith({
  crt,
  reduced = false,
  store = storage(),
  session = storage(),
}: {
  crt?: string;
  reduced?: boolean;
  store?: Storage;
  session?: Storage;
} = {}): Page {
  if (crt !== undefined) store.setItem("crt", crt);
  return {
    localStorage: store,
    sessionStorage: session,
    matchMedia: (q) => ({
      matches: reduced && q === "(prefers-reduced-motion: reduce)",
    }),
    // the static default the page is served with
    document: { documentElement: { dataset: { crt: "off" } } },
  };
}

/** A load of the page: run the inline head script, as built for the page, against it. */
function load(page: Page): Record<string, string> {
  page.document.documentElement.dataset = { crt: "off" };
  new Function("window", headScript())(page);
  return page.document.documentElement.dataset;
}

describe("the head script", () => {
  test("a new visitor's first load: the effect on, the switch-on and the drain marked, the session marked", () => {
    const page = pageWith();
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold", drain: "true" });
    expect(page.sessionStorage.getItem(SESSION_KEY)).not.toBeNull();
  });

  test("a later load of the session: the effect off, no mark, nothing saved", () => {
    const page = pageWith();
    load(page);
    expect(load(page)).toEqual({ crt: "off" });
    expect(page.localStorage.getItem("crt")).toBeNull();
  });

  test('a stored "on": the switch-on marked on the first load, never the drain; on without a mark on a later one', () => {
    const page = pageWith({ crt: "on" });
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold" });
    expect(load(page)).toEqual({ crt: "on" });
  });

  test('a stored "off": off and unmarked on every load', () => {
    const page = pageWith({ crt: "off" });
    expect(load(page)).toEqual({ crt: "off" });
    expect(load(page)).toEqual({ crt: "off" });
  });

  test("reduced motion with nothing stored: off and unmarked", () => {
    expect(load(pageWith({ reduced: true }))).toEqual({ crt: "off" });
  });

  test("storage unavailable: the choice counts as none, every load is the session's first, nothing throws", () => {
    const page = pageWith({ store: denied(), session: denied() });
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold", drain: "true" });
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold", drain: "true" });
  });

  test("a session marker that cannot be set: every load is the session's first", () => {
    const session = storage();
    session.setItem = () => {
      throw new Error("quota");
    };
    const page = pageWith({ session });
    load(page);
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold", drain: "true" });
  });

  test("no reduced-motion query: nothing throws", () => {
    const page = pageWith() as Partial<Page> as Page;
    // biome-ignore lint/suspicious/noExplicitAny: an old browser without matchMedia
    (page as any).matchMedia = undefined;
    expect(load(page)).toEqual({ crt: "on", switchOn: "hold", drain: "true" });
  });
});
