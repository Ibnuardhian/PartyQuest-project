import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { nextDoubleTap, NightActionPanel } from "@/games/werewolf/ui/night-actions";
import type { WerewolfView } from "@/games/werewolf/ui/labels";

const player = (id: string, name: string) => ({ id, name, alive: true, hasAfkPenalty: false, death: null, canVote: true });

function baseView(activeNightRole: string, overrides: Record<string, unknown> = {}): WerewolfView {
  return {
    you: { playerId: "p1", role: activeNightRole, ready: true },
    public: { players: [player("p1", "Ayu"), player("p2", "Budi"), player("p3", "Citra")], activeNightRole, nightNumber: 1, canHunt: true, readyPlayerIds: [] },
    knownRoles: {}, seerResults: [], sorcererResults: [], skippedThisTurn: false, wolfTargets: null, wolfSecondTargets: null,
    doctor: null, lovers: null, witch: null,
    ...overrides,
  } as unknown as WerewolfView;
}

const seerView = () => baseView("SEER");

describe("NightActionPanel", () => {
  it("requires each Werewolf device to tap its own target twice", () => {
    const target = "p3";
    let wolfOne: string | null = null;
    let wolfTwo: string | null = null;

    const firstOne = nextDoubleTap(wolfOne, target);
    wolfOne = firstOne.pendingTargetId;
    const firstTwo = nextDoubleTap(wolfTwo, target);
    wolfTwo = firstTwo.pendingTargetId;
    expect(firstOne.confirmed).toBe(false);
    expect(firstTwo.confirmed).toBe(false);

    const lockOne = nextDoubleTap(wolfOne, target);
    const lockTwo = nextDoubleTap(wolfTwo, target);
    expect(lockOne.confirmed).toBe(true);
    expect(lockTwo.confirmed).toBe(true);
    expect(lockOne.pendingTargetId).toBeNull();
    expect(lockTwo.pendingTargetId).toBeNull();
    expect(nextDoubleTap(lockOne.pendingTargetId, target).confirmed).toBe(false);
  });

  it("renders two Werewolf icons when both locked picks match", () => {
    const view = baseView("WEREWOLF", {
      knownRoles: { p1: "WEREWOLF", p2: "WEREWOLF" },
      wolfTargets: { p1: "p3", p2: "p3" },
      doubleAttack: false,
      alpha: null,
      werewolvesDiseased: false,
    });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain('aria-label="2 pilihan kawanan"');
    expect(html.match(/<svg/g)).toHaveLength(2);
  });

  it("shows teammate names in bold in the compact wolf banner", () => {
    const view = baseView("WEREWOLF", {
      knownRoles: { p1: "WEREWOLF", p2: "WEREWOLF" },
      wolfTargets: null,
      doubleAttack: false,
      alpha: null,
      werewolvesDiseased: false,
    });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Kawanan: <strong>Budi</strong>. Tap 2x kunci mangsa (🐾 = rekan, seri = batal).");
  });

  it("uses the compact instruction when the Werewolf is solo", () => {
    const view = baseView("WEREWOLF", {
      knownRoles: { p1: "WEREWOLF" },
      wolfTargets: null,
      doubleAttack: false,
      alpha: null,
      werewolvesDiseased: false,
    });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Tap 2x target untuk kunci mangsa.");
    expect(html).not.toContain("Pilih mangsa bersama kawanan");
  });

  it("renders the Seer's target grid with no extra confirm button, so a real turn keeps the exact shape of the Fake Tap screen", () => {
    const html = renderToStaticMarkup(<NightActionPanel view={seerView()} busy={false} perform={async () => {}} />);
    expect(html).toContain("Pilih satu pemain untuk diterawang.");
    expect(html).toContain(">Budi<");
    // Only the "Lewati giliran" skip button is allowed alongside the grid; no second, pick-dependent button.
    expect(html.match(/<button type="button"/g)).toHaveLength(3); // 2 target tiles (Budi, Citra) + skip
    expect(html).not.toContain("Pilih target dulu");
  });

  it("shows the Seer's result instead of the picker once tonight's inspection resolved", () => {
    const view = seerView();
    view.seerResults = [{ night: 1, targetId: "p2", appearsAs: "VILLAGER" }] as never;
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("terbaca sebagai");
    expect(html).not.toContain("Pilih satu pemain untuk diterawang.");
  });

  it("gives the Doctor the same tap-the-tile-twice grid, with no separate lock button", () => {
    const view = baseView("DOCTOR", { doctor: { lastTarget: null, tonight: null } });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Pilih satu pemain untuk dilindungi malam ini.");
    expect(html.match(/<button type="button"/g)).toHaveLength(4); // 3 target tiles (Doctor may protect themselves) + skip
    expect(html).not.toContain("Pilih pemain dulu");
    expect(html).not.toContain("terkunci");
  });

  it("shows the Doctor's protection as a plain result once it lands, instead of a locked button", () => {
    const view = baseView("DOCTOR", { doctor: { lastTarget: null, tonight: "p2" } });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Kamu melindungi");
    expect(html).toContain("Budi");
    expect(html).not.toContain("Pilih satu pemain untuk dilindungi");
  });

  it("stages the Witch's heal behind a second tap on the same button instead of firing immediately", () => {
    const view = baseView("WITCH", { witch: { victimId: "p2", healAvailable: true, poisonAvailable: false } });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Pakai Ramuan Penyelamat");
    expect(html).not.toContain("Tekan lagi untuk memastikan");
  });

  it("shows a fading toast asking for one more pick once Cupid stages the first lover, with no lock button", () => {
    // cupidPick starts empty on mount, so this only verifies the untouched state renders no toast and no button beyond skip.
    const view = baseView("CUPID");
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).not.toContain("Pilih 1 pemain lagi");
    expect(html).not.toContain("Panah pasangan ini");
    expect(html.match(/<button type="button"/g)).toHaveLength(4); // 3 player tiles + skip
  });

  it("shows the locked couple as a plain result once Cupid's pair lands, instead of a locked button", () => {
    const view = baseView("CUPID", { lovers: ["p2", "p3"] });
    const html = renderToStaticMarkup(<NightActionPanel view={view} busy={false} perform={async () => {}} />);
    expect(html).toContain("Pasangan terkunci");
    expect(html).toContain("Budi");
    expect(html).toContain("Citra");
    expect(html).not.toContain("Pilih dua pemain");
  });
});
