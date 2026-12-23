import type { DevBotMove, DevBots } from "@/dev/adapter-sandbox";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { validActionTargets, validModifierTargets } from "@/games/flip-7-vengeance/rules";

/**
 * Three stand-in styles (docs/05 Fase 2 task 2.3): "aman" stays early and protects itself when picking a target,
 * "nekat" always hits and picks targets at random (including risky self-targets), "pemicu-flip7" always hits and
 * deliberately avoids self-targeting Negative Modifiers/Action cards so it can reach Flip 7 uninterrupted. The Zero
 * card forces a hit either way, same rule the phone UI enforces.
 */
const BOT_STYLES = ["aman", "nekat", "pemicu-flip7"] as const;
type BotStyle = (typeof BOT_STYLES)[number];
const styleOf = (seatIndex: number): BotStyle => BOT_STYLES[seatIndex % BOT_STYLES.length]!;

/** A repeatable scatter so "nekat" differs per step without real randomness (tests stay stable). */
const scatter = (seed: number) => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

function pickPlayer(options: readonly string[], selfId: string, style: BotStyle, seed: number): string | undefined {
  if (options.length === 0) return undefined;
  if (style === "nekat") return options[Math.floor(scatter(seed) * options.length)];
  const others = options.filter((id) => id !== selfId);
  return others[0] ?? options[0];
}

export const flip7Bots: DevBots = (sandbox, { exceptId }) => {
  const pub = sandbox.publicState as unknown as Flip7PublicState;
  const moves: DevBotMove[] = [];

  if (pub.phase === "DRAWING") {
    const current = pub.players[pub.currentPlayerIndex];
    if (current && current.id !== exceptId && current.status === "ACTIVE") {
      const holdsZero = current.numberCards.some((card) => card.kind === "NUMBER" && card.special === "ZERO");
      const style = styleOf(pub.players.indexOf(current));
      const stays = !holdsZero && style === "aman" && current.numberCards.length >= 4;
      moves.push({ userId: current.id, intent: { type: stays ? "stay" : "hit" } });
    }
    return moves;
  }

  const pending = pub.pendingAction;
  if (pending && pending.actorId !== exceptId) {
    const style = styleOf(pub.players.findIndex((player) => player.id === pending.actorId));
    if (pending.step === "PLAYER" || pending.step === "SECOND_PLAYER") {
      const options =
        pending.step === "PLAYER"
          ? pending.type === "MODIFIER"
            ? validModifierTargets(pub.players, pub.brutalMode)
            : validActionTargets(pub.players, pending.type, pending.actorId)
          : pub.players.filter((player) => player.status !== "BUST" && player.id !== pending.firstPlayerId).map((player) => player.id);
      const target = pickPlayer(options, pending.actorId, style, sandbox.version);
      if (target) moves.push({ userId: pending.actorId, intent: { type: "pick-target-player", targetPlayerId: target } });
    } else {
      // CARD / SECOND_CARD: only Steal/Swap/Discard reach here.
      const rowPlayerId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
      const row = pub.players.find((player) => player.id === rowPlayerId);
      const options = row ? (pending.type === "DISCARD" ? [...row.numberCards, ...row.modifiers] : row.numberCards) : [];
      const card = style === "nekat" ? options[Math.floor(scatter(sandbox.version) * options.length)] : options[0];
      if (card && rowPlayerId) moves.push({ userId: pending.actorId, intent: { type: "pick-target-card", targetPlayerId: rowPlayerId, cardId: card.id } });
    }
    return moves;
  }

  const brutalChoice = pub.pendingBrutalFlip7;
  if (brutalChoice && brutalChoice.playerId !== exceptId) {
    const style = styleOf(pub.players.findIndex((player) => player.id === brutalChoice.playerId));
    if (style === "nekat") {
      // Attack the current leader instead of keeping the bonus.
      const leader = [...pub.players].filter((player) => player.id !== brutalChoice.playerId).sort((a, b) => b.totalScore - a.totalScore)[0];
      if (leader) moves.push({ userId: brutalChoice.playerId, intent: { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: leader.id } });
      else moves.push({ userId: brutalChoice.playerId, intent: { type: "choose-flip7-bonus", mode: "self" } });
    } else {
      moves.push({ userId: brutalChoice.playerId, intent: { type: "choose-flip7-bonus", mode: "self" } });
    }
    return moves;
  }

  if (pub.phase === "ROUND_OVER") {
    const anyone = pub.players.find((player) => player.id !== exceptId);
    if (anyone) moves.push({ userId: anyone.id, intent: { type: "next-round" } });
  }
  return moves;
};
