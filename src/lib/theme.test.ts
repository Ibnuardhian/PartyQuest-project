import { describe, expect, it } from "vitest";
import { parsePreference, resolveTheme, THEME_INIT_SCRIPT, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";

/** Runs the inline head script against a fake document, storage, and media query. */
function runInitScript(stored: string | null, systemLight: boolean) {
  const dataset: Record<string, string> = {};
  const window = { matchMedia: () => ({ matches: systemLight }) };
  const document = { documentElement: { dataset } };
  const localStorage = { getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null) };
  new Function("window", "document", "localStorage", THEME_INIT_SCRIPT)(window, document, localStorage);
  return dataset;
}

describe("site theme", () => {
  it("treats anything but light or dark as system", () => {
    expect(parsePreference("light")).toBe("light");
    expect(parsePreference("dark")).toBe("dark");
    expect(parsePreference("system")).toBe("system");
    expect(parsePreference(null)).toBe("system");
    expect(parsePreference("blue")).toBe("system");
  });

  it("follows the system only when asked to", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
  });

  it("the head script resolves the same way as the module", () => {
    const cases: Array<[string | null, boolean]> = [[null, true], [null, false], ["light", false], ["dark", true], ["system", true], ["junk", false]];
    for (const [stored, systemLight] of cases) {
      const preference: ThemePreference = parsePreference(stored);
      expect(runInitScript(stored, systemLight)).toEqual({ theme: resolveTheme(preference, systemLight), themePref: preference });
    }
  });
});
