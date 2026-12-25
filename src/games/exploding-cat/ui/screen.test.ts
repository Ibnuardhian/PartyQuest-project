import { describe, expect, it } from "vitest";
import { positionLabel, defuseCards, describePending, topSheet } from "./screen";

const quiet = { mine: false, nope: false, peek: false, panel: false };

describe("topSheet", () => {
  it("never lets an optional sheet cover something on a clock", () => {
    const all = { mine: true, nope: true, peek: true, panel: true };
    expect(topSheet({ ...all, phase: "defuse" })).toBe("decision");
    expect(topSheet({ ...all, mine: false, phase: "pending" })).toBe("nope");
    expect(topSheet({ ...quiet, mine: true, panel: true, peek: true, phase: "favor" })).toBeNull();
    expect(topSheet({ ...quiet, panel: true, peek: true, phase: "turn" })).toBe("peek");
    expect(topSheet({ ...quiet, panel: true, phase: "defuse" })).toBe("panel");
  });
});

describe("defuseCards", () => {
  it("offers the gold charm even behind two Defuses", () => {
    const hand = [{ id: "1", type: "defuse" as const }, { id: "2", type: "defuse" as const }, { id: "3", type: "gold-charm" as const }];
    expect(defuseCards(hand).map((card) => card.id)).toEqual(["1", "3"]);
  });
});

describe("describePending", () => {
  const nameOf = (id: string) => id.toUpperCase();
  const pending = { id: 1, actorId: "a", type: null, combo: "triple" as const, targetId: "b", named: "defuse" as const, discardId: null, nopes: 1, lastNoperId: "b" };

  it("names the card asked for and who noped", () => {
    expect(describePending({ pending, discardPile: [] }, nameOf)).toBe("A memainkan Kombo kembar 3, meminta Defuse ke B. Nope terakhir dari B.");
  });

  it("names the card a five-card combo takes", () => {
    const five = { ...pending, combo: "five" as const, targetId: null, named: null, discardId: "d", nopes: 0, lastNoperId: null };
    expect(describePending({ pending: five, discardPile: [{ id: "d", type: "skip" }] }, nameOf)).toBe("A memainkan Kombo 5 berbeda, mengambil Skip.");
  });
});

describe("positionLabel", () => {
  it("names both ends and counts one more place than there are cards", () => {
    expect(positionLabel(0, 11)).toBe("Paling atas (posisi 1 dari 12)");
    expect(positionLabel(2, 11)).toBe("Posisi 3 dari 12");
    expect(positionLabel(11, 11)).toBe("Paling bawah (posisi 12 dari 12)");
  });
});
