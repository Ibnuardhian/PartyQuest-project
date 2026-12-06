import type { DevBotMove, DevBots } from "@/dev/adapter-sandbox";
import type { Card, NineLivesPublicState, NineLivesSecretState } from "@/games/nine-lives/contract";
import { cardRank, totalAfter } from "@/games/nine-lives/deck";
import { autoPlayCard } from "@/games/nine-lives/engine/engine";

/** The three stand-in styles from docs/04 §7.5, handed out by seat so every game mixes them. */
export const BOT_STYLES = ["aman", "nekat", "peledak"] as const;
export type BotStyle = (typeof BOT_STYLES)[number];
export const botStyleOf = (seatIndex: number): BotStyle => BOT_STYLES[seatIndex % BOT_STYLES.length]!;

/** A repeatable scatter so "nekat" differs per step without real randomness (tests stay stable). */
const scatter = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

/**
 * Which card a bot plays: "aman" the lowest safe card (the K6 auto-play), "nekat" any card, "peledak" the card that
 * pushes the total highest (busts often, so Super Steal and the end of the game come quickly).
 */
export function chooseCard(hand: readonly Card[], total: number, style: BotStyle, seed: number): Card | null {
  if (hand.length === 0) return null;
  if (style === "aman") return autoPlayCard(hand, total);
  if (style === "nekat") return hand[Math.floor(scatter(seed) * hand.length)]!;
  return [...hand].sort((a, b) => totalAfter(total, b) - totalAfter(total, a) || cardRank(b) - cardRank(a))[0]!;
}

/**
 * Stand-in Nine Lives players for the dev sandbox. Dev only: they read the sandbox's secret state to see their own
 * hand, exactly like the real player would see it on their phone.
 */
export const nineLivesBots: DevBots = (sandbox, { exceptId }) => {
  const pub = sandbox.publicState as unknown as NineLivesPublicState;
  const secret = sandbox.secretState as NineLivesSecretState;
  const moves: DevBotMove[] = [];
  if (pub.phase === "PLAYING") {
    const turn = pub.players[pub.currentTurnIndex];
    if (turn && turn.id !== exceptId) {
      const card = chooseCard(secret.hands[turn.id] ?? [], pub.currentTotal, botStyleOf(turn.seatIndex), sandbox.version);
      if (card) moves.push({ userId: turn.id, intent: { type: "play-card", cardId: card.id } });
    }
  } else if (pub.phase === "SUPER_STEAL_SELECT") {
    const owner = pub.activeSuperStealByPlayerId;
    if (owner && owner !== exceptId) {
      const richest = [...pub.stealTargetIds].sort((a, b) => (secret.scorePiles[b]?.length ?? 0) - (secret.scorePiles[a]?.length ?? 0))[0];
      if (richest) moves.push({ userId: owner, intent: { type: "pick-steal-target", targetPlayerId: richest } });
    }
  }
  return moves;
};
