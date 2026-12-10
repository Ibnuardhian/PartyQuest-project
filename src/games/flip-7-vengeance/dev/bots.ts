import type { DevBotMove, DevBots } from "@/dev/adapter-sandbox";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";

/** Two stand-in styles (docs/05 Fase 1 v1 step 3): "aman" stops once it is holding 4+ cards, "nekat" always hits. The Zero card forces a hit either way, same rule the phone UI enforces. */
const BOT_STYLES = ["aman", "nekat"] as const;
const styleOf = (seatIndex: number) => BOT_STYLES[seatIndex % BOT_STYLES.length]!;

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
  } else if (pub.phase === "ROUND_OVER") {
    const anyone = pub.players.find((player) => player.id !== exceptId);
    if (anyone) moves.push({ userId: anyone.id, intent: { type: "next-round" } });
  }
  return moves;
};
