import type { Card, Flip7PublicState, NumberCard } from "@/games/flip-7-vengeance/contract";
import { rowCards, validActionTargets, validModifierTargets, wouldBust } from "@/games/flip-7-vengeance/rules";

/** One entry of the `pick-targets` intent. */
export interface PickTarget {
  targetPlayerId: string;
  cardId?: string;
}

/** What the viewer has tapped but not sent: the enlarged row, and Swap's first card. */
export interface Draft {
  playerId: string | null;
  first: Required<PickTarget> | null;
}

export const EMPTY_DRAFT: Draft = { playerId: null, first: null };

/**
 * One thing the viewer may tap right now. `action` sends the whole pick; `next` only changes what is selected on
 * this screen.
 */
export interface Choice {
  id: string;
  /** Whose row the choice sits on. */
  playerId: string;
  /** Set when the choice is one card in that row, unset when it is the player. */
  cardId?: string;
  action?: Record<string, unknown>;
  next?: Draft;
  /** Words for the button that commits a pick with no card. */
  label?: string;
  risk: string | null;
}

/** Swap's first card: the one selected here, or the one the server already holds (`locked`). */
export interface FirstPick {
  playerId: string;
  card: Card;
  locked: boolean;
}

export function swapFirst(pub: Flip7PublicState, meId: string | null, draft: Draft): FirstPick | null {
  const pending = pub.pendingAction;
  if (!pending || pending.actorId !== meId || pending.type !== "SWAP") return null;
  const locked = pending.step === "SECOND_PLAYER" || pending.step === "SECOND_CARD";
  const playerId = locked ? pending.firstPlayerId : draft.first?.targetPlayerId;
  const cardId = locked ? pending.firstCardId : draft.first?.cardId;
  // In the CARD step the server already holds the first player.
  if (pending.step === "CARD" && playerId !== pending.firstPlayerId) return null;
  const row = pub.players.find((player) => player.id === playerId);
  const card = row && rowCards(row).find((candidate) => candidate.id === cardId);
  return playerId && card ? { playerId, card, locked } : null;
}

/** The row to show enlarged: the one whose cards or commit button are on offer. */
export const openRowOf = (choices: readonly Choice[]): string | null => choices.find((choice) => choice.cardId || choice.action)?.playerId ?? null;

/** The Brutal chooser's one button: +15 for themselves, or -15 for the opponent they tapped. */
export function brutalBonus(pub: Flip7PublicState, meId: string | null, draft: Draft): { label: string; action: Record<string, unknown> } | null {
  if (!meId || pub.pendingBrutalFlip7?.playerId !== meId) return null;
  const target = pub.players.find((player) => player.id === draft.playerId && player.id !== meId);
  return target
    ? { label: `-15 ke ${target.name}`, action: { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: target.id } }
    : { label: "+15 untuk diri sendiri", action: { type: "choose-flip7-bonus", mode: "self" } };
}

/**
 * Everything the viewer may tap: a row to enlarge, and in the enlarged row either its cards or one commit button.
 * Covers a target player, a card pick, and the Brutal Flip 7 penalty.
 */
export function choicesFor(pub: Flip7PublicState, meId: string | null, draft: Draft = EMPTY_DRAFT): Choice[] {
  const nameOf = (id: string) => (id === meId ? "kamu" : (pub.players.find((player) => player.id === id)?.name ?? "Pemain"));
  const numbersOf = (id: string) => pub.players.find((player) => player.id === id)?.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER") ?? [];
  const select = (id: string): Choice => ({ id, playerId: id, next: { playerId: id, first: draft.first }, risk: null });

  if (pub.pendingBrutalFlip7) {
    if (pub.pendingBrutalFlip7.playerId !== meId) return [];
    // A tap only aims the penalty (a second one takes the aim back); `brutalBonus` is the one button that sends.
    return pub.players.filter((player) => player.id !== meId)
      .map((player) => ({ ...select(player.id), next: { playerId: player.id === draft.playerId ? null : player.id, first: null } }));
  }

  const pending = pub.pendingAction;
  if (!pending || pending.actorId !== meId) return [];
  const { type, step } = pending;
  const first = swapFirst(pub, meId, draft);
  const valid = type === "MODIFIER" ? validModifierTargets(pub.players, pub.brutalMode) : validActionTargets(pub.players, type, pending.actorId);
  // The row the server is already waiting on: a chosen player, or the only legal one, picked by the engine.
  const fixed = step === "CARD" ? pending.firstPlayerId! : step === "SECOND_CARD" ? pending.secondPlayerId! : null;
  // Swap's first row is only fixed until its card is selected; then the other players open up.
  const moveOn = step === "CARD" && first !== null;
  const rows = moveOn ? [fixed!, ...valid.filter((id) => id !== fixed)]
    : fixed ? [fixed]
    : step === "SECOND_PLAYER" ? valid.filter((id) => id !== pending.firstPlayerId)
    : valid;
  const openId = fixed && !moveOn ? fixed : draft.playerId;
  const takesCard = type === "STEAL" || type === "DISCARD" || type === "SWAP";
  const commit = (picks: PickTarget[]) => ({ type: "pick-targets", picks });

  // A Swap is between two players: the row of the card selected first is closed ("Ganti" takes the card back).
  return rows.filter((id) => id !== first?.playerId).flatMap((id): Choice[] => {
    if (id !== openId) return [select(id)];
    if (!takesCard) return [{ id, playerId: id, label: `Pakai ke ${id === meId ? "dirimu" : nameOf(id)}`, action: commit([{ targetPlayerId: id }]), risk: null }];
    const row = pub.players.find((player) => player.id === id);
    if (!row) return [];
    return rowCards(row).map((card) => {
      const pick = { targetPlayerId: id, cardId: card.id };
      const base = { id: card.id, playerId: id, cardId: card.id };
      // Swap's first card stays on this screen; "Ganti" takes it back.
      if (type === "SWAP" && !first) return { ...base, next: { playerId: id, first: pick }, risk: null };
      // A bust warning only where the receiving hand is known: Steal gives to the actor; Swap trades both ways.
      const receiver = type === "STEAL" ? pending.actorId : first?.playerId;
      const receiverCards = receiver ? numbersOf(receiver).filter((other) => other.id !== first?.card.id) : [];
      const busts: string[] = [];
      if (card.kind === "NUMBER" && receiver && wouldBust(receiverCards, card)) busts.push(nameOf(receiver));
      if (first?.card.kind === "NUMBER" && wouldBust(numbersOf(id).filter((other) => other.id !== card.id), first.card)) busts.push(nameOf(id));
      return {
        ...base,
        action: commit(first && !first.locked ? [{ targetPlayerId: first.playerId, cardId: first.card.id }, pick] : [pick]),
        risk: busts.length ? `RISIKO BUST untuk ${busts.join(" dan ")}` : null,
      };
    });
  });
}
