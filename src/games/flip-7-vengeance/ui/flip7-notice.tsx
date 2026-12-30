import type { Card, Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { FLIP_7_BONUS, isFlip7 } from "@/games/flip-7-vengeance/rules";

/** What the Flip 7 bonus did, once it is settled: while the Brutal choice is still open there is nothing to tell. */
export function flip7Notice(pub: Flip7PublicState): { key: string; text: string } | null {
  if (pub.phase === "PENDING_BRUTAL_FLIP7_CHOICE" || (pub.phase === "GAME_OVER" && pub.winnerId === null)) return null;
  const winner = pub.players.find((player) => isFlip7(player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER")));
  if (!winner) return null;
  const action = pub.lastAction;
  const target = action?.kind === "FLIP7_BONUS" ? pub.players.find((player) => player.id === action.targetPlayerId) : undefined;
  return {
    key: `${winner.id}-${action?.seq ?? 0}`,
    text: target ? `${winner.name} memilih -${FLIP_7_BONUS} poin untuk ${target.name}` : `Flip 7! Skor ${winner.name} +${FLIP_7_BONUS}`,
  };
}

/** A short pop-up over the top of the phone and the TV. CSS takes it away, so a reload shows it once more at most. */
export function Flip7Toast({ pub }: { pub: Flip7PublicState }) {
  const notice = flip7Notice(pub);
  return notice && <p key={notice.key} className="f7v-toast" role="status">{notice.text}</p>;
}
