import type { CSSProperties } from "react";
import { BUST_LIMIT, type NineLivesPublicState } from "@/games/nine-lives/contract";
import { describeBust } from "@/games/nine-lives/engine/engine";
import { playerColorHex, TOTAL_ZONES, totalZone } from "@/games/nine-lives/theme";
import { CardFace, ReverseIcon, SkipIcon } from "@/games/nine-lives/ui/card-face";
import { CLOCK_WARNING_MS, clockLeftMs, formatClock, secondsUntil } from "@/games/nine-lives/ui/clock";

const nameOf = (pub: NineLivesPublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "—";

/** One-line table status, the same on the TV and in the phone panel. */
export function statusLine(pub: NineLivesPublicState, now: number | null, viewerId?: string) {
  const turn = pub.players[pub.currentTurnIndex];
  switch (pub.phase) {
    case "PLAYING": return turn?.id === viewerId ? "GILIRAN KAMU" : `GILIRAN ${turn?.name.toUpperCase() ?? "—"}`;
    case "SUPER_STEAL_SELECT": {
      const seconds = secondsUntil(pub.phaseDeadlineAt, now);
      return `${nameOf(pub, pub.activeSuperStealByPlayerId).toUpperCase()} MEMILIH TARGET SUPER STEAL${seconds !== null ? ` · ${seconds} dtk` : ""}`;
    }
    case "BUST_ANIMATION": return `${nameOf(pub, pub.bustPlayerId).toUpperCase()} MELEDAK!`;
    case "GAME_OVER": return "PERMAINAN SELESAI";
  }
}

/**
 * The public table (docs/03 §2, Mode Ketegangan): total meter, direction, draw pile counter, top discard with the
 * loot on offer, and a pod per player. Only public state goes in, so the TV and every phone can draw it.
 */
export function TableBoard({ pub, now, variant, viewerId, showStatus = true }: { pub: NineLivesPublicState; now: number | null; variant: "tv" | "sheet"; viewerId?: string; showStatus?: boolean }) {
  const bust = pub.phase === "BUST_ANIMATION" && pub.lastBust;
  const zone = bust ? "bust" : totalZone(pub.currentTotal);
  const tone = TOTAL_ZONES[zone];
  const shownTotal = bust ? `${pub.lastBust!.bustTotal}!` : String(pub.currentTotal);
  const turnId = pub.phase === "PLAYING" ? pub.players[pub.currentTurnIndex]?.id : null;

  return <div className={`nl-board nl-board-${variant}`}>
    {showStatus && <p className={`nl-status${bust ? " is-bust" : ""}`} role="status">{statusLine(pub, now, viewerId)}</p>}

    <div className="nl-board-center">
      <div className={`nl-meter is-${zone}`} style={{ "--nl-zone": tone.color, "--nl-zone-bg": zone === "bust" ? "#FEF2F2" : tone.background, "--nl-zone-ink": zone === "bust" ? "#B91C1C" : tone.text } as CSSProperties}>
        <span className={`nl-direction${pub.direction === -1 ? " is-reverse" : ""}`} aria-label={pub.direction === 1 ? "Arah searah jarum jam" : "Arah berlawanan jarum jam"}>{pub.direction === 1 ? "↻" : "↺"}</span>
        <small>TOTAL MEJA</small>
        <strong>{shownTotal}</strong>
        <small>{bust ? "MELEDAK" : `Batas: ${BUST_LIMIT} · ${tone.label}`}</small>
      </div>
    </div>
    {pub.activeSuperStealByPlayerId && pub.phase === "PLAYING" && <p className="nl-steal-alert nl-board-note">⚡ SUPER STEAL ALERT (Milik {nameOf(pub, pub.activeSuperStealByPlayerId)})</p>}
    {bust && <p className="nl-bust-text nl-board-note">{describeBust({ public: pub }, pub.lastBust!)}</p>}

    <div className="nl-piles">
      <div className="nl-pile">
        <span className="nl-pile-back" aria-hidden="true" />
        <div><b>Draw Pile</b><span>Sisa: {pub.drawPileCount} kartu</span><small>Kartu ke-{pub.cardsDrawnFromPile} dari {pub.initialDrawPileCount}</small></div>
      </div>
      <div className="nl-pile">
        {pub.topDiscardCard ? <CardFace card={pub.topDiscardCard} size="sm" /> : <span className="nl-pile-empty" aria-hidden="true" />}
        <div><b>Discard Pile</b><span className="nl-loot">Potensi Jarahan: {pub.discardPileCount} kartu</span><small>{pub.topDiscardCard ? <>Terakhir: {pub.topDiscardCard.label}{pub.topDiscardCard.effect === "SUPER_STEAL" ? " SUPER STEAL" : ""}{pub.topDiscardCard.effect === "REVERSE" && <> <ReverseIcon size={14} /></>}{pub.topDiscardCard.effect === "SKIP" && <> <SkipIcon size={14} /></>}</> : "Belum ada kartu"}</small></div>
      </div>
    </div>

    <ol className="nl-pods" aria-label="Pemain menurut urutan duduk">
      {pub.players.map((player) => {
        const left = clockLeftMs(pub, player, now);
        const active = player.id === turnId;
        const winner = pub.phase === "GAME_OVER" && pub.winnerIds.includes(player.id);
        return <li key={player.id} className={`nl-pod${active ? " is-turn" : ""}${winner ? " is-winner" : ""}${pub.bustPlayerId === player.id && pub.phase === "BUST_ANIMATION" ? " is-bust" : ""}`} style={{ "--nl-player": playerColorHex(player.color) } as CSSProperties}>
          <span className="nl-pod-name">{player.name}{player.id === viewerId && <small> · kamu</small>}</span>
          <span className="nl-pod-stats"><span title="Kartu di tangan">🂠 ×{player.handCount}</span><span title="Tumpukan Poin">🏆 {player.scoreCount}</span></span>
          {!pub.untimed && <span className={`nl-pod-clock${left < CLOCK_WARNING_MS ? " is-low" : ""}${active ? " is-running" : ""}`}>⏱ {formatClock(left)}</span>}
        </li>;
      })}
    </ol>
  </div>;
}
