import type { Card, Flip7PublicState, NumberCard } from "@/games/flip-7-vengeance/contract";
import { validActionTargets, validModifierTargets, wouldBust } from "@/games/flip-7-vengeance/rules";
import { ACTION_LABEL, cardLabel } from "@/games/flip-7-vengeance/ui/card-face";

/** One thing the viewer may pick right now, with the words and the card its confirmation shows. */
export interface Choice {
  id: string;
  /** Whose row the choice sits on. */
  playerId: string;
  /** Set when the choice is one card in that row, unset when it is the player. */
  cardId?: string;
  action: Record<string, unknown>;
  /** Words for the pick itself, where the player's name alone would not say what happens. */
  label?: string;
  question: string;
  card?: Card;
  risk: string | null;
}

/** Every legal pick for this viewer: a target player, a card in one row, or an opponent for the Brutal Flip 7 penalty. */
export function choicesFor(pub: Flip7PublicState, meId: string | null): Choice[] {
  const nameOf = (id: string) => (id === meId ? "kamu" : (pub.players.find((player) => player.id === id)?.name ?? "Pemain"));
  const numbersOf = (id: string) => pub.players.find((player) => player.id === id)?.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER") ?? [];

  if (pub.pendingBrutalFlip7) {
    if (pub.pendingBrutalFlip7.playerId !== meId) return [];
    return pub.players.filter((player) => player.id !== meId).map((player) => ({
      id: player.id,
      playerId: player.id,
      action: { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: player.id },
      label: `-15 ke ${player.name}`,
      question: `Kurangi 15 poin dari ${player.name}?`,
      risk: null,
    }));
  }

  const pending = pub.pendingAction;
  if (!pending || pending.actorId !== meId) return [];
  const label = ACTION_LABEL[pending.type];
  const targetOf = (id: string) => (id === meId ? "dirimu sendiri" : nameOf(id));

  if (pending.step === "PLAYER" || pending.step === "SECOND_PLAYER") {
    const ids = pending.type === "MODIFIER" ? validModifierTargets(pub.players, pub.brutalMode) : validActionTargets(pub.players, pending.type, pending.actorId);
    return ids
      .filter((id) => pending.step !== "SECOND_PLAYER" || id !== pending.firstPlayerId)
      .map((id) => ({
        id,
        playerId: id,
        action: { type: "pick-target-player", targetPlayerId: id },
        question: pending.type === "MODIFIER" ? `Pasang ${cardLabel(pending.card)} ke ${targetOf(id)}?` : `Pakai ${label} pada ${targetOf(id)}?`,
        card: pending.card,
        risk: null,
      }));
  }

  const rowId = pending.step === "CARD" ? pending.firstPlayerId! : pending.secondPlayerId!;
  const row = pub.players.find((player) => player.id === rowId);
  if (!row) return [];
  const cards = pending.type === "DISCARD" ? [...row.numberCards, ...row.modifiers] : row.numberCards;
  // A bust warning only where the receiving hand is known: Steal gives to the actor; Swap's second card trades both ways.
  const swapSecond = pending.type === "SWAP" && pending.step === "SECOND_CARD";
  const receiver = pending.type === "STEAL" ? pending.actorId : swapSecond ? pending.firstPlayerId! : null;
  const receiverCards = receiver ? numbersOf(receiver).filter((card) => !swapSecond || card.id !== pending.firstCardId) : [];
  const incoming = swapSecond ? numbersOf(pending.firstPlayerId!).find((card) => card.id === pending.firstCardId) : undefined;

  return cards.map((card) => {
    const busts: string[] = [];
    if (card.kind === "NUMBER" && receiver && wouldBust(receiverCards, card)) busts.push(nameOf(receiver));
    if (incoming && wouldBust(numbersOf(rowId).filter((other) => other.id !== card.id), incoming)) busts.push(nameOf(rowId));
    const question = pending.type === "STEAL" ? `Curi ${cardLabel(card)} dari ${nameOf(rowId)}?`
      : pending.type === "DISCARD" ? `Buang ${cardLabel(card)} milik ${nameOf(rowId)}?`
      : `Tukar ${cardLabel(card)} milik ${nameOf(rowId)}?`;
    return {
      id: card.id,
      playerId: rowId,
      cardId: card.id,
      action: { type: "pick-target-card", targetPlayerId: rowId, cardId: card.id },
      question,
      card,
      risk: busts.length ? `RISIKO BUST untuk ${busts.join(" dan ")}` : null,
    };
  });
}
