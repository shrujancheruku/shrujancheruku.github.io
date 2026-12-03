// The decision at the start of every load: whether the switch-on plays, the
// crt effect's starting state, and whether the automatic drain follows. Pure,
// no DOM. The inline head script is built from `arrive`, `decide` and
// `loadCrtChoice` (their source is written into the page), so each of them
// must stand alone: nothing from outside its own body, not even a module's
// constants.

import { CRT_KEY, loadCrtChoice } from "./themes";

/** The visitor's own crt choice: "on", "off", or nothing (they never flipped the toggle). */
export type CrtChoice = "on" | "off" | null;

export interface Arrival {
  /** The stored crt choice. */
  choice: CrtChoice;
  /** The visitor prefers reduced motion. */
  reducedMotion: boolean;
  /** No load of this browser session came before this one. */
  firstLoad: boolean;
}

export interface Decision {
  /** The switch-on plays on this load. */
  switchOn: boolean;
  /** The crt effect's state as the load begins. */
  crt: "on" | "off";
  /** The automatic drain follows the switch-on. */
  drain: boolean;
}

/** The sessionStorage key a load sets as it begins, so later loads of the session know they are later. */
export const SESSION_KEY = "switched-on";

/** The decision for one load (the spec's table, #206). */
export function decide({
  choice,
  reducedMotion,
  firstLoad,
}: Arrival): Decision {
  const switchOn = choice !== "off" && !reducedMotion && firstLoad;
  const crt = choice === "on" || (choice === null && switchOn) ? "on" : "off";
  return { switchOn, crt, drain: switchOn && choice === null };
}

/** What the head script touches of the page. */
interface ArrivingPage {
  localStorage: Storage;
  sessionStorage: Pick<Storage, "getItem" | "setItem">;
  matchMedia?: (query: string) => { matches: boolean };
  document: { documentElement: { dataset: DOMStringMap } };
}

/**
 * The load begins, before first paint: read the choice, the motion preference
 * and the session marker, set the marker, and mark the root with the decision
 * (`data-crt`, and `data-switch-on="hold"` when the switch-on plays). Storage
 * that throws counts as no choice and no marker; nothing here throws.
 */
export function arrive(
  page: ArrivingPage,
  rules: { decide: typeof decide; loadCrtChoice: typeof loadCrtChoice },
  keys: { crt: string; session: string },
): Decision {
  const attempt = <T>(read: () => T): T | undefined => {
    try {
      return read();
    } catch {
      return undefined;
    }
  };
  // reaching localStorage at all can throw (storage blocked)
  const choice =
    attempt(() => rules.loadCrtChoice(page.localStorage, keys.crt)) ?? null;
  const marked = attempt(() => page.sessionStorage.getItem(keys.session));
  attempt(() => page.sessionStorage.setItem(keys.session, "1"));
  const decision = rules.decide({
    choice,
    reducedMotion:
      attempt(
        () => page.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
      ) === true,
    firstLoad: marked === null || marked === undefined,
  });
  const root = page.document.documentElement;
  root.dataset.crt = decision.crt;
  if (decision.switchOn) root.dataset.switchOn = "hold";
  return decision;
}

/** The inline head script's source: `arrive`, `decide` and `loadCrtChoice` themselves, written into the page. */
export function headScript(): string {
  const keys = JSON.stringify({ crt: CRT_KEY, session: SESSION_KEY });
  return `(${arrive})(window, { decide: ${decide}, loadCrtChoice: ${loadCrtChoice} }, ${keys});`;
}
