import { mustAct, type AdapterSandbox, type DevScenario } from "@/dev/adapter-sandbox";
import type { Card, NumberCard } from "@/games/flip-7-vengeance/contract";
import type { Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { wouldBust } from "@/games/flip-7-vengeance/rules";

/**
 * Ready-made situations for `/dev`. Cards are only moved from the draw pile of a fresh round, never made up, and a
 * pending decision is reached by a real HIT on a card placed on top. The viewer is the seat on turn.
 */

/** Changes the engine state and keeps the public copy and its pile counts in step. */
function rig(sandbox: AdapterSandbox, change: (state: Flip7EngineState) => void): AdapterSandbox {
  const state = structuredClone(sandbox.secretState) as Flip7EngineState;
  change(state);
  state.public.drawPileCount = state.drawPile.length;
  const publicState = { ...state.public, players: state.public.players.map((player) => ({ ...player, alive: true })) };
  return { ...sandbox, secretState: state, publicState: publicState as unknown as AdapterSandbox["publicState"] };
}

function take(state: Flip7EngineState, fits: (card: Card) => boolean): Card {
  const index = state.drawPile.findIndex(fits);
  if (index < 0) throw new Error("Kartu yang dibutuhkan sudah habis.");
  return state.drawPile.splice(index, 1)[0]!;
}

/** A number card without a special effect. */
const plain = (card: Card): card is NumberCard => card.kind === "NUMBER" && card.special === null;

/** Deals `count` different numbers to a seat, taking the most plentiful first so a full table never runs short. */
function fill(state: Flip7EngineState, seat: number, count: number) {
  const row = state.public.players[seat]!.numberCards as NumberCard[];
  for (let index = 0; index < count; index += 1) {
    const left = state.drawPile.filter(plain).filter((card) => !row.some((held) => held.value === card.value));
    const copies = (value: number) => left.filter((card) => card.value === value).length;
    const best = left.reduce((found, card) => (copies(card.value) > copies(found.value) ? card : found));
    row.push(take(state, (card) => card === best) as NumberCard);
  }
}

/** The viewer draws the card that fits, with these numbers already on the table. */
function drawing(fresh: AdapterSandbox, rowSize: number, fits: (card: Card) => boolean) {
  const viewerId = (fresh.secretState as Flip7EngineState).public.players[0]!.id;
  const ready = rig(fresh, (state) => {
    state.public.players.forEach((_, seat) => fill(state, seat, rowSize));
    state.drawPile.unshift(take(state, fits));
  });
  return { sandbox: mustAct(ready, viewerId, { type: "hit" }), viewerId };
}

const action = (kind: "SWAP" | "STEAL" | "DISCARD") => (card: Card) => card.kind === "ACTION" && card.action === kind;

const situations: DevScenario[] = [
  { name: "Swap menunggu", build: (fresh) => drawing(fresh, 3, action("SWAP")) },
  { name: "Steal menunggu", build: (fresh) => drawing(fresh, 3, action("STEAL")) },
  { name: "Discard menunggu", build: (fresh) => drawing(fresh, 3, action("DISCARD")) },
  { name: "Negative Modifier menunggu", build: (fresh) => drawing(fresh, 3, (card) => card.kind === "MODIFIER" && card.effect === "-6") },
  {
    name: "12 pemain, baris penuh",
    players: 12,
    build: (fresh) => ({
      viewerId: (fresh.secretState as Flip7EngineState).public.players[0]!.id,
      sandbox: rig(fresh, (state) => {
        // One card per seat per pass, so no seat drains a value before the others get one.
        for (let pass = 0; pass < 6; pass += 1) state.public.players.forEach((_, seat) => fill(state, seat, 1));
        for (const player of state.public.players.slice(0, 6)) player.modifiers.push(take(state, (card) => card.kind === "MODIFIER"));
      }),
    }),
  },
  {
    name: "Hampir BUST (HIT berikutnya)",
    build: (fresh) => {
      const viewerId = (fresh.secretState as Flip7EngineState).public.players[0]!.id;
      const sandbox = rig(fresh, (state) => {
        fill(state, 0, 4);
        const row = state.public.players[0]!.numberCards as NumberCard[];
        state.drawPile.unshift(take(state, (card) => plain(card) && wouldBust(row, card)));
        state.public.players.slice(1).forEach((_, index) => fill(state, index + 1, 2));
      });
      return { sandbox, viewerId };
    },
  },
  {
    name: "Bonus Flip 7 (Brutal)",
    settings: { brutalMode: true },
    build: (fresh) => {
      const viewerId = (fresh.secretState as Flip7EngineState).public.players[0]!.id;
      const ready = rig(fresh, (state) => {
        fill(state, 0, 6);
        state.public.players.slice(1).forEach((_, index) => fill(state, index + 1, 3));
        const held = (state.public.players[0]!.numberCards as NumberCard[]).map((card) => card.value);
        state.drawPile.unshift(take(state, (card) => plain(card) && !held.includes(card.value)));
      });
      return { sandbox: mustAct(ready, viewerId, { type: "hit" }), viewerId };
    },
  },
];

export const flip7Scenarios = situations.map((item) => ({ ...item, group: item.name.endsWith("menunggu") ? "Kartu menunggu dipilih" : "Meja, risiko, dan bonus" }));
