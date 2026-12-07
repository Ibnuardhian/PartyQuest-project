import type { NineLivesPublicState } from "@/games/nine-lives/contract";

const nameOf = (pub: NineLivesPublicState, id: string | null) => pub.players.find((player) => player.id === id)?.name ?? "?";
const scores = (pub: NineLivesPublicState) => pub.players.map((player) => `${player.name} ${player.scoreCount}`).join(", ");

/**
 * Dev sandbox log: what changed between two public states, in plain Indonesian lines (cards played, Rampas 9 armed or
 * expired, busts with the exact points moved, who got to pick, and score changes). `now` is the sandbox clock, used
 * to tell a pick made in time from one the server made after the 10 s ran out.
 */
export function describeNineLives(previous: unknown, next: unknown, now: number): string[] {
  const after = next as NineLivesPublicState;
  const before = previous as NineLivesPublicState | null;
  if (!before || after.players.length !== before.players.length) return [`Ronde baru. Skor awal: ${scores(after)}`];
  const lines: string[] = [];

  // A card was played (the Pot grew or the last player/card changed during PLAYING).
  const played = after.lastPlayedByPlayerId !== before.lastPlayedByPlayerId || after.topDiscardCard?.id !== before.topDiscardCard?.id;
  if (played && after.topDiscardCard && after.topDiscardCard.id !== before.topDiscardCard?.id) {
    const card = after.topDiscardCard;
    lines.push(`${nameOf(after, after.lastPlayedByPlayerId)} memainkan ${card.label}${card.effect !== "NONE" ? ` (${card.effect})` : ""}. Total ${before.currentTotal} -> ${after.currentTotal}${after.currentTotal > 9 ? " (MELEDAK)" : ""}.`);
  }

  if (after.activeSuperStealByPlayerId && after.activeSuperStealByPlayerId !== before.activeSuperStealByPlayerId && after.phase === "PLAYING") {
    lines.push(`Siaga Rampas 9 aktif milik ${nameOf(after, after.activeSuperStealByPlayerId)}. Berlaku hanya untuk ${nameOf(after, after.players[after.currentTurnIndex]?.id ?? null)}.`);
  } else if (before.activeSuperStealByPlayerId && !after.activeSuperStealByPlayerId && after.phase === "PLAYING") {
    lines.push(`Siaga Rampas 9 milik ${nameOf(after, before.activeSuperStealByPlayerId)} hangus (pemain berikutnya selamat).`);
  }

  if (after.phase === "SUPER_STEAL_SELECT" && before.phase !== "SUPER_STEAL_SELECT") {
    const targets = after.stealTargetIds.map((id) => `${nameOf(after, id)} (${after.players.find((player) => player.id === id)?.scoreCount ?? 0})`).join(", ");
    lines.push(`${nameOf(after, after.lastBust?.bustPlayerId ?? null)} meledak di ${after.lastBust?.bustTotal}. ${nameOf(after, after.activeSuperStealByPlayerId)} memilih target Rampas 9 (10 dtk). Pilihan: ${targets}.`);
  }

  const bust = after.lastBust;
  const bustChanged = bust && JSON.stringify(bust) !== JSON.stringify(before.lastBust) && (after.phase !== "SUPER_STEAL_SELECT");
  if (bust && bustChanged) {
    const timedOut = before.phase === "SUPER_STEAL_SELECT" && before.phaseDeadlineAt !== null && now >= Date.parse(before.phaseDeadlineAt);
    const how = bust.superSteal ? `RAMPAS 9 oleh ${nameOf(after, bust.receiverPlayerId)}${bust.victimPlayerId ? `, korban ${nameOf(after, bust.victimPlayerId)}${timedOut ? " (waktu habis, dipilih otomatis: poin terbanyak)" : " (dipilih pemain)"}` : ", tidak ada korban yang punya poin"}` : `rampasan biasa (maks 4) ke ${nameOf(after, bust.receiverPlayerId)}, korban ${nameOf(after, bust.victimPlayerId)}`;
    lines.push(`BUST ${nameOf(after, bust.bustPlayerId)} di ${bust.bustTotal}: ${how}. Poin diambil ${bust.stolenScoreCards}, Pot disapu ${bust.sweptDiscardCards}.`);
  }

  const changes = after.players.map((player) => ({ player, was: before.players.find((other) => other.id === player.id)?.scoreCount ?? player.scoreCount })).filter(({ player, was }) => player.scoreCount !== was);
  if (changes.length > 0) lines.push(`Skor: ${changes.map(({ player, was }) => `${player.name} ${was} -> ${player.scoreCount} (${player.scoreCount - was > 0 ? "+" : ""}${player.scoreCount - was})`).join(", ")}. Semua: ${scores(after)}`);

  if (after.phase === "GAME_OVER" && before.phase !== "GAME_OVER") lines.push(`Game selesai (${after.endReason ?? "-"}). Pemenang: ${after.winnerIds.map((id) => nameOf(after, id)).join(", ") || "-"}.`);
  return lines;
}
