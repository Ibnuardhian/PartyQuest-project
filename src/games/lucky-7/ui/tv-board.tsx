import type { CSSProperties, ReactNode } from "react";
import { BotTag } from "@/components/ui/bot-tag";
import type { Card, Lucky7PublicState, PlayerPublicState, PlayerStatus } from "@/games/lucky-7/contract";
import { isLucky7, scoreline } from "@/games/lucky-7/rules";
import { TweenNumber } from "@/components/ui/tween-number";
import { ACTION_LABEL, CardBack, CardFace, cardLabel } from "@/games/lucky-7/ui/card-face";
import { isDealing, rowView, still, type Frame } from "@/games/lucky-7/ui/staging";
import { TablePiles } from "@/games/lucky-7/ui/table-motion";

export { ACTION_LABEL, cardLabel };

/** docs/03 §1: `2×2` for 2-4 players, `3×2` for 5-6, four columns from 7 (`4×2`, `4×3` for 9-12). Exposed as columns; the grid runs out of rows on its own. */
export function tvGridColumns(playerCount: number): number {
  if (playerCount <= 4) return 2;
  if (playerCount <= 6) return 3;
  return 4;
}

const nameOf = (pub: Lucky7PublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "Pemain";

/** Indonesian prose for the Last Action Banner, one line per `LastAction.kind` (docs/05 task 3.1). */
export function lastActionText(pub: Lucky7PublicState): string | null {
  const action = pub.lastAction;
  if (!action) return null;
  const name = (id: string | null) => nameOf(pub, id);
  const player = (id: string) => pub.players.find((candidate) => candidate.id === id);
  switch (action.kind) {
    case "HIT": {
      const card = action.card;
      const drawer = player(action.byPlayerId);
      const busted = drawer?.status === "BUST";
      const lucky7 = !busted && isLucky7((drawer?.numberCards ?? []).filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER"));
      const suffix = busted ? " lalu BUST!" : lucky7 ? " dan mencapai Lucky 7!" : card?.kind === "NUMBER" && card.special === "UNLUCKY_7" ? " (Unlucky 7, baris dibersihkan)." : ".";
      return `${name(action.byPlayerId)} menarik kartu ${card ? cardLabel(card) : "?"}${suffix}`;
    }
    case "STAY":
      return `${name(action.byPlayerId)} STAY.`;
    case "MODIFIER":
      return `${name(action.targetPlayerId)} kena ${action.card ? cardLabel(action.card) : "modifier"} dari kartu yang ditarik ${name(action.byPlayerId)}.`;
    case "STEAL":
      return `${name(action.byPlayerId)} mencuri kartu ${action.card ? cardLabel(action.card) : ""} dari ${name(action.targetPlayerId)}.`;
    case "SWAP":
      return `${name(action.byPlayerId)} menukar kartu antara ${name(action.targetPlayerId)} dan ${name(action.secondTargetPlayerId)}.`;
    case "DISCARD":
      return `${name(action.byPlayerId)} membuang kartu ${action.card ? cardLabel(action.card) : ""} milik ${name(action.targetPlayerId)}.`;
    case "JUST_ONE_MORE":
      return `${name(action.byPlayerId)} memakai Just One More, ${name(action.targetPlayerId)} menarik satu kartu lagi${action.card ? ` (${cardLabel(action.card)})` : ""}.`;
    case "FLIP_FOUR":
      return `${name(action.byPlayerId)} memakai Flip Four, ${name(action.targetPlayerId)} menarik 4 kartu beruntun.`;
    case "LUCKY7_BONUS":
      return action.targetPlayerId ? `${name(action.byPlayerId)} mencapai Lucky 7 dan memberi -15 ke ${name(action.targetPlayerId)}.` : `${name(action.byPlayerId)} mencapai Lucky 7 dan mengambil +15 untuk diri sendiri.`;
    case "NEW_ROUND":
      return `Ronde baru dimulai, giliran pertama ${name(action.byPlayerId)}.`;
    default:
      return null;
  }
}

function statusLabel(status: PlayerStatus) {
  if (status === "STAY") return "STAY";
  if (status === "BUST") return "BUST";
  return "Aktif";
}

/** Reads whether a player is the active actor for the current pending step, for the grid's own highlight. */
function pendingHighlight(pub: Lucky7PublicState, playerId: string): "actor" | "target" | null {
  const pending = pub.pendingAction;
  if (pending) {
    if (pending.actorId === playerId) return "actor";
    if (pending.firstPlayerId === playerId || pending.secondPlayerId === playerId) return "target";
  }
  if (pub.pendingBrutalLucky7?.playerId === playerId) return "actor";
  return null;
}

/** One player's tile: name, total, status (never color-only), face-up cards, Negative Modifiers, provisional round score. */
function PlayerTile({ pub, player, motion }: { pub: Lucky7PublicState; player: PlayerPublicState; motion: Frame }) {
  const size = pub.players.length <= 4 ? "tv" : "tv-small";
  const isTurn = pub.phase === "DRAWING" && pub.players[pub.currentPlayerIndex]?.id === player.id;
  const highlight = pendingHighlight(pub, player.id);
  const showRound = pub.phase !== "GAME_OVER";
  const view = rowView(motion, player);
  const score = view.bust?.closed ? view.bust.score : scoreline(player, pub.phase, pub.brutalMode);
  const lucky7 = isLucky7(player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER"));
  return <li data-l7-row={player.id} className={`l7-tv-player is-${player.status.toLowerCase()}${lucky7 ? " is-lucky7" : ""}${isTurn ? " is-turn" : ""}${highlight ? ` is-${highlight}` : ""}`}>
    <div className="l7-tv-player-head">
      <span className="l7-tv-player-name">{player.name}<BotTag id={player.id} /></span>
      {view.modifiers.length > 0 && <div className="l7-tv-player-mods" aria-label={`Modifier aktif ${player.name}`}>
        {view.modifiers.map((card) => <CardFace key={card.id} card={card} size="mini" mark={view.mark(card)} />)}
      </div>}
      <span className="l7-tv-player-status">{lucky7 ? "LUCKY 7" : statusLabel(player.status)}</span>
    </div>
    <div className={`l7-tv-player-cards l7c-row is-${player.status.toLowerCase()}`} aria-label={`Kartu angka ${player.name}`}>
      {view.numbers.length === 0 ? <span className="l7-tv-empty">Belum ada kartu</span> : view.numbers.map((card) => (player.status === "BUST"
        ? <CardBack key={card.id} size={size} cardId={card.id} mark={view.mark(card)} />
        : <CardFace key={card.id} card={card} size={size} mark={view.mark(card)} />))}
      {player.status === "BUST" && <span className="l7c-stamp">BUST</span>}
      {lucky7 && <span className="l7c-stamp l7-stamp-lucky7">LUCKY 7</span>}
    </div>
    <div className="l7-tv-player-score">
      <b><TweenNumber value={score.total} /></b>
      {showRound && <small> &middot; {score.round >= 0 ? "+" : ""}{score.round} ronde ini</small>}
    </div>
    {view.bust && !view.bust.closed && view.bust.card.kind === "NUMBER" && <p className="l7-bust-note" role="status">Angka {view.bust.card.value} kembar!</p>}
    {isTurn && <span className="l7-tv-turn-badge">GILIRANMU</span>}
    {highlight === "actor" && !isTurn && <span className="l7-tv-turn-badge">MEMILIH</span>}
    {highlight === "target" && <span className="l7-tv-turn-badge l7-tv-turn-badge-target">TARGET</span>}
  </li>;
}

/** Pending-pick status, in prose, for the TV (read-only mirror of the phone's picker banner). */
function PendingBanner({ pub }: { pub: Lucky7PublicState }) {
  const pending = pub.pendingAction;
  const brutal = pub.pendingBrutalLucky7;
  let content: ReactNode = null;
  if (pending) {
    const picking = pending.step === "CARD" || pending.step === "SECOND_CARD" ? "kartu" : "target";
    content = <>Menunggu {nameOf(pub, pending.actorId)} memilih {picking} untuk {ACTION_LABEL[pending.type]}&hellip;</>;
  }
  else if (brutal) content = <>{nameOf(pub, brutal.playerId)} mencapai Lucky 7, memilih bonus&hellip;</>;
  if (!content) return null;
  return <p className="l7-tv-pending-banner" role="status">{content}</p>;
}

/** Shared TV screen board (docs/03 §1): header meta row, Last Action Banner, and the responsive player grid. */
export function TvBoard({ pub, motion = still(pub) }: { pub: Lucky7PublicState; motion?: Frame }) {
  const banner = lastActionText(pub);
  const columns = tvGridColumns(pub.players.length);
  const pendingCard = pub.pendingAction?.card;
  return <div className={`l7-tv-board${pub.brutalMode ? " is-brutal" : ""}`}>
    <div className="l7-tv-meta">
      <span className="l7-tv-meta-chip">Target {pub.targetScore}</span>
      {pub.brutalMode && <span className="l7-tv-meta-chip l7-tv-brutal">BRUTAL MODE</span>}
      {pub.suddenDeathContenderIds && <span className="l7-tv-meta-chip l7-tv-brutal">SUDDEN DEATH</span>}
      <TablePiles pub={pub} size="mini" />
    </div>
    <div className="l7-tv-banner-slot">
      {banner && <p className="l7-tv-banner" role="status">{banner}</p>}
      {!isDealing(motion) && <PendingBanner pub={pub} />}
    </div>
    <ol className="l7-tv-grid" style={{ "--l7-cols": columns } as CSSProperties}>
      {pub.players.map((player) => <PlayerTile key={player.id} pub={pub} player={player} motion={motion} />)}
    </ol>
    {pendingCard && <div key={pendingCard.id} className="l7-tv-reveal" aria-hidden="true"><CardFace card={pendingCard} size="hero" tip={false} /></div>}
    {pub.phase === "GAME_OVER" && <p className="l7-tv-final" role="status">
      {pub.winnerId ? `${nameOf(pub, pub.winnerId)} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai."}
    </p>}
  </div>;
}
