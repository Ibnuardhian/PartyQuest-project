import { Fragment } from "react";
import { TweenNumber } from "@/components/ui/tween-number";
import type { Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { hasZeroLock, scoreline } from "@/games/flip-7-vengeance/rules";
import { CardBack, CardFace, cardLabel } from "@/games/flip-7-vengeance/ui/card-face";
import type { Choice } from "@/games/flip-7-vengeance/ui/choices";

/** The one warning a player needs about their own row: The Zero, or how many 13s Lucky 13 still forgives. */
function warningFor(player: PlayerPublicState): string | null {
  const numbers = player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER");
  if (hasZeroLock(numbers)) return "Kamu memegang The Zero: skor ronde terkunci ke 0 dan kamu wajib terus HIT.";
  if (!numbers.some((card) => card.special === "LUCKY_13")) return null;
  return numbers.filter((card) => card.value === 13).length >= 2
    ? "Kamu sudah punya dua kartu 13: kartu 13 berikutnya tetap membuatmu BUST."
    : "Kamu memegang Lucky 13: satu kartu 13 lagi masih aman, yang ketiga tetap BUST.";
}

/**
 * One player's row on the phone, and their only row: identity, live score, cards. While the viewer is picking, a
 * pickable row or card becomes a button and the rest dims.
 */
export function PlayerRow({ pub, player, mine, turn, picking, choices, onSelect }: {
  pub: Flip7PublicState;
  player: PlayerPublicState;
  mine: boolean;
  turn: boolean;
  /** The viewer is choosing something on the table right now. */
  picking: boolean;
  choices: Choice[];
  onSelect: (choice: Choice) => void;
}) {
  const score = scoreline(player, pub.phase, pub.brutalMode);
  const playerChoice = choices.find((choice) => !choice.cardId);
  const warning = mine ? warningFor(player) : null;
  const card = (item: Card, face: boolean) => {
    const choice = choices.find((candidate) => candidate.cardId === item.id);
    const view = face ? <CardFace card={item} size="mini" focusable={!choice} tip={!choice} /> : <CardBack size="mini" />;
    return choice
      ? <button type="button" key={item.id} className="f7v-card-pick" aria-label={`Pilih ${cardLabel(item)} milik ${player.name}`} onClick={() => onSelect(choice)}>{view}</button>
      // No wrapper: the STAY and BUST row styles target the card as a direct child.
      : <Fragment key={item.id}>{view}</Fragment>;
  };

  return <li className={`f7v-player f7v-player-${player.status.toLowerCase()}${mine ? " f7v-player-me" : ""}${turn ? " is-turn" : ""}${picking && choices.length === 0 ? " is-dimmed" : ""}${playerChoice ? " is-pickable" : ""}`}>
    <div className="f7v-player-head">
      <span className="f7v-player-name">{player.name}</span>
      {mine && <span className="f7c-badge">KAMU</span>}
      {turn && <span className="f7c-badge">GILIRAN</span>}
      {player.status !== "ACTIVE" && <span className="f7v-player-status">{player.status}</span>}
      <span className="f7v-player-score">
        <b aria-label={`Skor ${score.total}`}><TweenNumber value={score.total} /></b>
        <small>{score.round >= 0 ? "+" : ""}{score.round} ronde ini</small>
      </span>
    </div>
    <div className={`f7v-player-cards f7c-row is-${player.status.toLowerCase()}`}>
      {player.numberCards.length === 0 && player.modifiers.length === 0 && <span className="f7v-mini-empty">Belum ada kartu</span>}
      {player.numberCards.map((item) => card(item, player.status !== "BUST"))}
      {player.modifiers.map((item) => card(item, true))}
      {player.status === "BUST" && <span className="f7c-stamp">BUST</span>}
    </div>
    {warning && <p className="f7v-mini-warning" role="status">{warning}</p>}
    {playerChoice && <button type="button" className="f7v-row-pick" onClick={() => onSelect(playerChoice)}><span>{playerChoice.label ?? `Pilih ${mine ? "dirimu" : player.name}`}</span></button>}
  </li>;
}
