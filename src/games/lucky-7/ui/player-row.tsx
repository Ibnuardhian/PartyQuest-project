import { Fragment, useEffect, useRef } from "react";
import { BotTag } from "@/components/ui/bot-tag";
import { GameButton } from "@/components/ui/game-ui";
import { TweenNumber } from "@/components/ui/tween-number";
import type { Card, Lucky7PublicState, PlayerPublicState } from "@/games/lucky-7/contract";
import { hasZeroLock, isLucky7, scoreline } from "@/games/lucky-7/rules";
import { CardBack, CardFace, cardLabel } from "@/games/lucky-7/ui/card-face";
import type { Choice } from "@/games/lucky-7/ui/choices";
import { rowView, still, type Frame } from "@/games/lucky-7/ui/staging";

/** The one warning a player needs about their own row: The Zero, or how many 13s Lucky 13 still forgives. */
export function warningFor(player: PlayerPublicState): string | null {
  const numbers = player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER");
  if (hasZeroLock(numbers)) return "Kamu memegang The Zero: skor ronde terkunci ke 0, STAY tidak bisa, dan HIT berjalan otomatis.";
  if (!numbers.some((card) => card.special === "LUCKY_13")) return null;
  return numbers.filter((card) => card.value === 13).length >= 2
    ? "Kamu sudah punya dua kartu 13: kartu 13 berikutnya tetap membuatmu BUST."
    : "Kamu memegang Lucky 13: satu kartu 13 lagi masih aman, yang ketiga tetap BUST.";
}

/** What tapping a card in the enlarged row does: there is no confirmation, so the row says it first. */
function hintFor(pub: Lucky7PublicState, cards: Choice[], picked: boolean): string | null {
  if (cards.length === 0) return null;
  if (pub.pendingAction?.type === "STEAL") return "Ketuk satu kartu untuk mencurinya.";
  if (pub.pendingAction?.type === "DISCARD") return "Ketuk satu kartu untuk membuangnya.";
  if (cards[0]!.action) return "Ketuk satu kartu: keduanya langsung ditukar.";
  return picked ? "Kartu pertama dipilih. Sekarang pilih pemain lain." : "Ketuk kartu pertama yang akan ditukar.";
}

/**
 * One player's row on the phone, and their only row: identity, live score, cards. While the viewer is picking, a
 * pickable row becomes a button and the rest dims; the selected row enlarges, with its cards (or one commit button)
 * to tap.
 */
export function PlayerRow({ pub, player, mine, turn, picking, choices, onSelect, pickedId, aimed, busy, motion }: {
  pub: Lucky7PublicState;
  player: PlayerPublicState;
  mine: boolean;
  turn: boolean;
  /** The viewer is choosing something on the table right now. */
  picking: boolean;
  choices: Choice[];
  onSelect: (choice: Choice) => void;
  /** Swap's first card, marked wherever it lies. */
  pickedId?: string;
  /** The Brutal -15 is aimed at this row. */
  aimed?: boolean;
  busy?: boolean;
  /** Cards on the move and a bust being shown; absent when the table is at rest. */
  motion?: Frame;
}) {
  const view = rowView(motion ?? still(pub), player);
  const lucky7 = isLucky7(player.numberCards.filter((item): item is Extract<Card, { kind: "NUMBER" }> => item.kind === "NUMBER"));
  const score = view.bust?.closed ? view.bust.score : scoreline(player, pub.phase, pub.brutalMode);
  const playerChoice = choices.find((choice) => !choice.cardId);
  const cardChoices = choices.filter((choice) => choice.cardId);
  const confirm = playerChoice?.action ? playerChoice : null;
  const selector = playerChoice?.next ? playerChoice : null;
  const open = cardChoices.length > 0 || confirm !== null;
  const size = open ? "tv-small" : "mini";
  const picked = [...player.numberCards, ...player.modifiers].some((item) => item.id === pickedId);
  const hint = hintFor(pub, cardChoices, picked);
  const rowRef = useRef<HTMLLIElement>(null);
  // Opening the row moves focus to what can be tapped next, and keeps the row clear of the sticky bar.
  useEffect(() => {
    const row = rowRef.current;
    if (!open || !row) return;
    row.querySelector<HTMLElement>(".l7-card-pick, .l7-row-confirm button")?.focus({ preventScroll: true });
    // Inside the modal the title stays where it is.
    if (!row.closest("dialog")) row.scrollIntoView({ block: row.offsetHeight > window.innerHeight - 200 ? "start" : "nearest" });
  }, [open]);
  const warning = mine ? warningFor(player) : null;
  const card = (item: Card, face: boolean) => {
    const choice = cardChoices.find((candidate) => candidate.cardId === item.id);
    const mark = [view.mark(item), item.id === pickedId ? "is-picked" : ""].filter(Boolean).join(" ");
    const drawn = face ? <CardFace card={item} size={size} focusable={!choice} tip={!choice} mark={mark} /> : <CardBack size={size} cardId={item.id} mark={mark} />;
    return choice
      // `detail > 1` is the second tap of a double tap on the row, which must not commit a card.
      ? <button type="button" key={item.id} className="l7-card-pick" disabled={busy} aria-pressed={choice.next ? item.id === pickedId : undefined}
        aria-label={`Pilih ${cardLabel(item)} milik ${player.name}${choice.risk ? `. ${choice.risk}` : ""}`}
        onClick={(event) => { if (event.detail <= 1) onSelect(choice); }}>
        {drawn}
        {choice.risk && <span className="l7-card-risk">{choice.risk}</span>}
        {item.id === pickedId && <span className="l7-card-tag">DIPILIH</span>}
      </button>
      // No wrapper: the STAY and BUST row styles target the card as a direct child.
      : <Fragment key={item.id}>{drawn}</Fragment>;
  };

  return <li ref={rowRef} data-l7-row={player.id} aria-current={turn ? "true" : undefined} className={`l7-player l7-player-${player.status.toLowerCase()}${mine ? " l7-player-me" : ""}${turn ? " is-turn" : ""}${picking && choices.length === 0 ? " is-dimmed" : ""}${selector ? " is-pickable" : ""}${open ? " is-open" : ""}${aimed ? " is-aimed" : ""}`}>
    <div className="l7-player-head">
      <span className="l7-player-name">{mine && <span className="l7-me-dot" role="img" aria-label="Kamu" />}{player.name}<BotTag id={player.id} /></span>
      <span className="l7-player-score">
        <b aria-label={`Skor ${score.total}`}><TweenNumber value={score.total} /></b>
        <small>{score.round >= 0 ? "+" : ""}{score.round}<span className="l7-round-label"> ronde ini</span></small>
      </span>
    </div>
    {hint && <p className="l7-pick-hint">{hint}</p>}
    <div className={`l7-player-cards l7c-row is-${player.status.toLowerCase()}`}>
      {view.numbers.length === 0 && view.modifiers.length === 0 && view.held.length === 0 && <span className="l7-mini-empty">Belum ada kartu</span>}
      {view.numbers.map((item) => card(item, player.status !== "BUST"))}
      {view.modifiers.map((item) => card(item, true))}
      {view.held.map((item) => <CardFace key={item.id} card={item} size={size} mark={[view.mark(item), "is-held"].filter(Boolean).join(" ")} />)}
      {lucky7 ? <span className="l7c-stamp l7-stamp-lucky7">LUCKY 7</span>
        : player.status !== "ACTIVE" && <span className={`l7c-stamp${player.status === "STAY" ? " l7-stamp-stay" : ""}`}>{player.status}</span>}
    </div>
    {view.bust && !view.bust.closed && view.bust.card.kind === "NUMBER" && <p className="l7-bust-note" role="status">Angka {view.bust.card.value} kembar!</p>}
    {warning && <p className="l7-mini-warning" role="status">{warning}</p>}
    {confirm && <div className="l7-row-confirm"><GameButton wide variant="primary" disabled={busy} onClick={(event) => { if (event.detail <= 1) onSelect(confirm); }}>{confirm.label}</GameButton></div>}
    {selector && <button type="button" className="l7-row-pick" aria-label={`Pilih ${mine ? "dirimu" : player.name}`} aria-pressed={aimed} onClick={() => onSelect(selector)}><span>{aimed ? "Dipilih" : "Pilih"}<i> {mine ? "dirimu" : player.name}</i></span></button>}
  </li>;
}
