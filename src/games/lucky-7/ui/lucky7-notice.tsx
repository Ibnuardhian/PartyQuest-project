import type { Card, Lucky7PublicState } from "@/games/lucky-7/contract";
import { LUCKY_7_BONUS, isLucky7 } from "@/games/lucky-7/rules";

/** What the Lucky 7 bonus did, once it is settled. While cards still fly the table already holds the seventh card in an earlier phase. */
export function lucky7Notice(pub: Lucky7PublicState): { key: string; text: string } | null {
  // Settled means the round is over; a game the host stopped has no winner.
  if (pub.phase !== "ROUND_OVER" && !(pub.phase === "GAME_OVER" && pub.winnerId !== null)) return null;
  const winner = pub.players.find((player) => isLucky7(player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER")));
  if (!winner) return null;
  const action = pub.lastAction;
  const target = action?.kind === "LUCKY7_BONUS" ? pub.players.find((player) => player.id === action.targetPlayerId) : undefined;
  return {
    key: `${winner.id}-${action?.seq ?? 0}`,
    text: target ? `${winner.name} memilih -${LUCKY_7_BONUS} poin untuk ${target.name}` : `Lucky 7! Skor ${winner.name} +${LUCKY_7_BONUS}`,
  };
}

/** A short pop-up over the top of the phone and the TV. CSS takes it away, so a reload shows it once more at most. */
export function Lucky7Toast({ pub }: { pub: Lucky7PublicState }) {
  const notice = lucky7Notice(pub);
  return notice && <p key={notice.key} className="l7-toast" role="status">{notice.text}</p>;
}
