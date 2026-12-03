import { describe, expect, test } from "bun:test";
import {
  DEFAULT_THEME,
  loadCrtChoice,
  loadTheme,
  nextTheme,
  saveCrt,
  saveTheme,
  swatch,
  THEMES,
} from "../src/lib/themes";

const memory = (): Pick<Storage, "getItem" | "setItem"> => {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
  };
};
const broken = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

describe("themes", () => {
  test("eight themes, paper the default", () => {
    expect(Object.keys(THEMES)).toEqual([
      "tokyo-night",
      "gruvbox",
      "paper",
      "issho-light",
      "issho-dark",
      "nord",
      "rose-pine",
      "starship",
    ]);
    expect(DEFAULT_THEME).toBe("paper");
    expect(THEMES["issho-dark"].ac).toBe("#DEA92C");
  });

  test("T cycles through the list and wraps", () => {
    expect(nextTheme("tokyo-night")).toBe("gruvbox");
    expect(nextTheme("starship")).toBe("tokyo-night");
  });

  test("nothing stored, junk stored or a throwing storage gives paper", () => {
    expect(loadTheme(memory())).toBe("paper");
    const junk = memory();
    junk.setItem("theme", "solarized");
    expect(loadTheme(junk)).toBe("paper");
    expect(loadTheme(broken)).toBe("paper");
    expect(loadTheme(undefined)).toBe("paper");
  });

  test("a saved theme loads back; saving to a broken storage is silent", () => {
    const s = memory();
    saveTheme(s, "nord");
    expect(loadTheme(s)).toBe("nord");
    expect(() => saveTheme(broken, "nord")).not.toThrow();
  });

  test("the crt choice reads as on, off or nothing, and is written only as on or off", () => {
    const s = memory();
    expect(loadCrtChoice(s)).toBeNull();
    saveCrt(s, true);
    expect(loadCrtChoice(s)).toBe("on");
    saveCrt(s, false);
    expect(loadCrtChoice(s)).toBe("off");
    s.setItem("crt", "sideways");
    expect(loadCrtChoice(s)).toBeNull();
  });

  test("storage unavailable: the crt choice reads as nothing and a write does not throw", () => {
    expect(loadCrtChoice(broken)).toBeNull();
    expect(loadCrtChoice(undefined)).toBeNull();
    expect(() => saveCrt(broken, false)).not.toThrow();
  });

  test("the swatch is the background over the accent, split on the diagonal", () => {
    expect(swatch(THEMES.paper)).toBe(
      "linear-gradient(135deg, #f2eede 50%, #cc3e28 50%)",
    );
    expect(swatch(THEMES["issho-dark"])).toBe(
      "linear-gradient(135deg, #0D1330 50%, #DEA92C 50%)",
    );
  });
});
