import { describe, expect, it } from "vitest";
import { QUICK_RULES, RULE_SECTIONS } from "@/games/nine-lives/rules";
import { NINE_LIVES_THEME, PLAYER_COLORS, themeCssVariables, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";

describe("Nine Lives theme tokens (TASK-1.1)", () => {
  it("maps the table total to the zones of docs/03 §1.1", () => {
    expect([-2, 0, 5].map(totalZone)).toEqual(["safe", "safe", "safe"]);
    expect([6, 7].map(totalZone)).toEqual(["warning", "warning"]);
    expect(totalZone(8)).toBe("critical");
    expect(totalZone(9)).toBe("danger");
    expect([10, 17].map(totalZone)).toEqual(["bust", "bust"]);
    expect(TOTAL_ZONES.safe).toMatchObject({ color: "#10B981", background: "#ECFDF5", text: "#047857" });
  });

  it("offers 8 distinct player colors without red (K2)", () => {
    expect(PLAYER_COLORS).toHaveLength(8);
    expect(new Set(PLAYER_COLORS.map((color) => color.hex)).size).toBe(8);
    expect(new Set(PLAYER_COLORS.map((color) => color.key)).size).toBe(8);
    expect(PLAYER_COLORS.map((color) => color.hex)).not.toContain(TOTAL_ZONES.danger.color);
    expect(PLAYER_COLORS.map((color) => color.hex)).toEqual(expect.arrayContaining(["#06B6D4", "#84CC16"]));
  });

  it("exposes the platform accent and the theme surface as CSS variables", () => {
    const vars = themeCssVariables();
    expect(vars["--game-accent"]).toBe(NINE_LIVES_THEME.accent);
    expect(vars["--nl-canvas"]).toBe("#F8FAFC");
    expect(vars["--nl-text"]).toBe("#0F172A");
  });
});

describe("Nine Lives rules content (TASK-1.3)", () => {
  it("covers goal, setup, turns, bust and steals, special cards, and game end", () => {
    expect(RULE_SECTIONS.map((section) => section.id)).toEqual(["tujuan", "poin", "komposisi", "persiapan", "giliran", "meledak", "kartu-khusus", "rampas-9", "akhir"]);
    for (const section of RULE_SECTIONS) expect(section.items.length).toBeGreaterThan(0);
    const specials = RULE_SECTIONS.find((section) => section.id === "kartu-khusus")!.items.join(" ");
    for (const name of ["PUTAR BALIK", "LEWATI", "SET KE 0", "SET KE 9", "RAMPAS 9"]) expect(specials).toContain(name);
    expect(QUICK_RULES.length).toBeLessThanOrEqual(5);
  });
});
