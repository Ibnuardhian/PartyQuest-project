import { describe, expect, it } from "vitest";
import type { Card, NineLivesPublicState } from "@/games/nine-lives/contract";
import { CARD_VARIANTS } from "@/games/nine-lives/deck";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { heartbeatEvery, soundsFor } from "@/games/nine-lives/ui/table-sounds";
import pack from "@/games/nine-lives/sfx/sfx-pack.json";
import { SFX_KEYS } from "@/games/nine-lives/ui/sfx";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): NineLivesPublicState => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;
const card = (effect: string, id = "card_01"): Card => { const variant = CARD_VARIANTS.find((item) => item.effect === effect)!; return { ...variant, id, variantNo: variant.no } as Card; };
const keys = (list: Array<{ key: string }>) => list.map((item) => item.key);

describe("soundsFor", () => {
  it("plays the card, its effect, and the draw on the TV", () => {
    const before = base();
    const after = { ...before, topDiscardCard: card("SKIP"), lastPlayedByPlayerId: "p1", cardsDrawnFromPile: before.cardsDrawnFromPile + 1, currentTotal: 2 };
    expect(keys(soundsFor(before, after, { mode: "tv" }))).toEqual(["card-play", "skip", "card-draw"]);
  });

  it("with a TV: phones play only their own sounds", () => {
    const before = base();
    const after = { ...before, topDiscardCard: card("NONE"), lastPlayedByPlayerId: "p1", cardsDrawnFromPile: before.cardsDrawnFromPile + 1, currentTurnIndex: 1 };
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p1", tvConnected: true, isHost: true }))).toEqual(["card-draw"]);
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p2", tvConnected: true }))).toEqual(["turn"]);
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p3", tvConnected: true }))).toEqual([]);
  });

  it("without a TV: the host phone is the table speaker, the others stay personal", () => {
    const before = base();
    const after = { ...before, topDiscardCard: card("SKIP"), lastPlayedByPlayerId: "p2", cardsDrawnFromPile: before.cardsDrawnFromPile + 1, currentTotal: 2 };
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p1", tvConnected: false, isHost: true }))).toEqual(["card-play", "skip", "card-draw"]);
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p3", tvConnected: false, isHost: false }))).toEqual([]);
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p2", tvConnected: false, isHost: false }))).toEqual(["card-draw"]);
  });

  it("tells the robbed and the receiving phone with their own sound and a vibration", () => {
    const before = base();
    const after: NineLivesPublicState = { ...before, phase: "BUST_ANIMATION", bustPlayerId: "p2", lastBust: { bustPlayerId: "p2", bustTotal: 11, receiverPlayerId: "p1", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 3, superSteal: false } };
    const robbed = soundsFor(before, after, { mode: "phone", viewerId: "p2", tvConnected: true });
    expect(keys(robbed)).toEqual(["robbed"]);
    expect(robbed[0]!.vibrate).toEqual([90, 50, 90]);
    expect(keys(soundsFor(before, after, { mode: "phone", viewerId: "p1", tvConnected: true }))).toEqual(["gain"]);
    expect(keys(soundsFor(before, after, { mode: "tv" }))).toEqual(["bust", "loot"]);
  });

  it("loops the heartbeat on the table speaker only, at 8 and faster at 9", () => {
    const pub = base();
    expect(heartbeatEvery({ ...pub, currentTotal: 7 }, { mode: "tv" })).toBeNull();
    expect(heartbeatEvery({ ...pub, currentTotal: 8 }, { mode: "tv" })).toBe(2000);
    expect(heartbeatEvery({ ...pub, currentTotal: 9 }, { mode: "tv" })).toBe(1100);
    expect(heartbeatEvery({ ...pub, currentTotal: 9 }, { mode: "phone", isHost: true, tvConnected: false })).toBe(1100);
    expect(heartbeatEvery({ ...pub, currentTotal: 9 }, { mode: "phone", isHost: true, tvConnected: true })).toBeNull();
    expect(heartbeatEvery({ ...pub, currentTotal: 9 }, { mode: "phone", isHost: false, tvConnected: false })).toBeNull();
    expect(heartbeatEvery({ ...pub, currentTotal: 9, phase: "BUST_ANIMATION" }, { mode: "tv" })).toBeNull();
    expect(keys(soundsFor({ ...pub, currentTotal: 5 }, { ...pub, currentTotal: 8 }, { mode: "tv" }))).toEqual([]);
  });

  it("plays bust, loot, and the win fanfare", () => {
    const before = base();
    expect(keys(soundsFor(before, { ...before, phase: "GAME_OVER" }, { mode: "tv" }))).toEqual(["win"]);
  });

  it("has an ElevenLabs prompt for every sound key", () => {
    expect(pack.items.map((item) => item.key).sort()).toEqual([...SFX_KEYS].sort());
    for (const item of pack.items) expect(item.duration).toBeGreaterThanOrEqual(0.5);
  });
});
