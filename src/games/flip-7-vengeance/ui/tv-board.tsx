import type { CSSProperties, ReactNode } from "react";
import type { Card, Flip7PublicState, PlayerPublicState, PlayerStatus } from "@/games/flip-7-vengeance/contract";
import { isFlip7, liveRoundScore } from "@/games/flip-7-vengeance/rules";
import { ACTION_LABEL, CardBack, CardFace, cardLabel } from "@/games/flip-7-vengeance/ui/card-face";

export { ACTION_LABEL, cardLabel };

/** docs/03 §1: `2×2` for 2-4 players, `3×2` for 5-6, `4×2` for 7-8. Exposed as columns; the grid runs out of rows on its own. */
export function tvGridColumns(playerCount: number): number {
  if (playerCount <= 4) return 2;
  if (playerCount <= 6) return 3;
  return 4;
}

const nameOf = (pub: Flip7PublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "Pemain";

/** Indonesian prose for the Last Action Banner, one line per `LastAction.kind` (docs/05 task 3.1). */
export function lastActionText(pub: Flip7PublicState): string | null {
  const action = pub.lastAction;
  if (!action) return null;
  const name = (id: string | null) => nameOf(pub, id);
  const player = (id: string) => pub.players.find((candidate) => candidate.id === id);
  switch (action.kind) {
    case "HIT": {
      const card = action.card;
      const drawer = player(action.byPlayerId);
      const busted = drawer?.status === "BUST";
      const flip7 = !busted && isFlip7((drawer?.numberCards ?? []).filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER"));
      const suffix = busted ? " lalu BUST!" : flip7 ? " dan mencapai Flip 7!" : card?.kind === "NUMBER" && card.special === "UNLUCKY_7" ? " (Unlucky 7, baris dibersihkan)." : ".";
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
    case "FLIP7_BONUS":
      return action.targetPlayerId ? `${name(action.byPlayerId)} mencapai Flip 7 dan memberi -15 ke ${name(action.targetPlayerId)}.` : `${name(action.byPlayerId)} mencapai Flip 7 dan mengambil +15 untuk diri sendiri.`;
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
function pendingHighlight(pub: Flip7PublicState, playerId: string): "actor" | "target" | null {
  const pending = pub.pendingAction;
  if (pending) {
    if (pending.actorId === playerId) return "actor";
    if (pending.firstPlayerId === playerId || pending.secondPlayerId === playerId) return "target";
  }
  if (pub.pendingBrutalFlip7?.playerId === playerId) return "actor";
  return null;
}

/** One player's tile: name, total, status (never color-only), face-up cards, Negative Modifiers, provisional round score. */
function PlayerTile({ pub, player }: { pub: Flip7PublicState; player: PlayerPublicState }) {
  const size = pub.players.length <= 4 ? "tv" : "tv-small";
  const isTurn = pub.phase === "DRAWING" && pub.players[pub.currentPlayerIndex]?.id === player.id;
  const highlight = pendingHighlight(pub, player.id);
  const showRound = pub.phase !== "GAME_OVER";
  const roundScore = pub.phase === "ROUND_OVER" || pub.phase === "GAME_OVER" ? player.roundScore : liveRoundScore(player, pub.brutalMode);
  return <li className={`f7v-tv-player is-${player.status.toLowerCase()}${isTurn ? " is-turn" : ""}${highlight ? ` is-${highlight}` : ""}`}>
    <div className="f7v-tv-player-head">
      <span className="f7v-tv-player-name">{player.name}</span>
      {player.modifiers.length > 0 && <div className="f7v-tv-player-mods" aria-label={`Modifier aktif ${player.name}`}>
        {player.modifiers.map((card) => <CardFace key={card.id} card={card} size="mini" />)}
      </div>}
      <span className="f7v-tv-player-status">{statusLabel(player.status)}</span>
    </div>
    <div className={`f7v-tv-player-cards f7c-row is-${player.status.toLowerCase()}`} aria-label={`Kartu angka ${player.name}`}>
      {player.numberCards.length === 0 ? <span className="f7v-tv-empty">Belum ada kartu</span> : player.numberCards.map((card) => (player.status === "BUST" ? <CardBack key={card.id} size={size} /> : <CardFace key={card.id} card={card} size={size} />))}
      {player.status === "BUST" && <span className="f7c-stamp">BUST</span>}
    </div>
    <div className="f7v-tv-player-score">
      <b>{player.totalScore}</b> total
      {showRound && <small> &middot; ronde {roundScore >= 0 ? "+" : ""}{roundScore}</small>}
    </div>
    {isTurn && <span className="f7v-tv-turn-badge">GILIRANMU</span>}
    {highlight === "actor" && !isTurn && <span className="f7v-tv-turn-badge">MEMILIH</span>}
    {highlight === "target" && <span className="f7v-tv-turn-badge f7v-tv-turn-badge-target">TARGET</span>}
  </li>;
}

/** Pending-pick status, in prose, for the TV (read-only mirror of the phone's picker banner). */
function PendingBanner({ pub }: { pub: Flip7PublicState }) {
  const pending = pub.pendingAction;
  const brutal = pub.pendingBrutalFlip7;
  let content: ReactNode = null;
  if (pending) {
    const picking = pending.step === "CARD" || pending.step === "SECOND_CARD" ? "kartu" : "target";
    content = <>Menunggu {nameOf(pub, pending.actorId)} memilih {picking} untuk {ACTION_LABEL[pending.type]}&hellip;</>;
  }
  else if (brutal) content = <>{nameOf(pub, brutal.playerId)} mencapai Flip 7, memilih bonus&hellip;</>;
  if (!content) return null;
  return <p className="f7v-tv-pending-banner" role="status">{content}</p>;
}

/** Shared TV screen board (docs/03 §1): header meta row, Last Action Banner, and the responsive player grid. */
export function TvBoard({ pub }: { pub: Flip7PublicState }) {
  const banner = lastActionText(pub);
  const columns = tvGridColumns(pub.players.length);
  const pendingCard = pub.pendingAction?.card;
  return <div className={`f7v-tv-board${pub.brutalMode ? " is-brutal" : ""}`}>
    <div className="f7v-tv-meta">
      <span className="f7v-tv-meta-chip">Target {pub.targetScore}</span>
      {pub.brutalMode && <span className="f7v-tv-meta-chip f7v-tv-brutal">BRUTAL MODE</span>}
      <span className="f7v-tv-meta-chip">Sisa deck: {pub.drawPileCount}</span>
      {pub.suddenDeathContenderIds && <span className="f7v-tv-meta-chip f7v-tv-brutal">SUDDEN DEATH</span>}
    </div>
    <div className="f7v-tv-banner-slot">
      {banner && <p className="f7v-tv-banner" role="status">{banner}</p>}
      <PendingBanner pub={pub} />
    </div>
    <ol className="f7v-tv-grid" style={{ "--f7v-cols": columns } as CSSProperties}>
      {pub.players.map((player) => <PlayerTile key={player.id} pub={pub} player={player} />)}
    </ol>
    {pendingCard && <div key={pendingCard.id} className="f7v-tv-reveal" aria-hidden="true"><CardFace card={pendingCard} size="hero" tip={false} /></div>}
    {pub.phase === "GAME_OVER" && <p className="f7v-tv-final" role="status">
      {pub.winnerId ? `${nameOf(pub, pub.winnerId)} menang dengan ${pub.players.find((player) => player.id === pub.winnerId)?.totalScore} poin!` : "Permainan selesai."}
    </p>}
  </div>;
}
