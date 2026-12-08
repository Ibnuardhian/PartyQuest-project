"use client";

import { useEffect, useRef } from "react";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { sfx, type SfxKey } from "@/games/nine-lives/ui/sfx";

/**
 * Who plays what (one room, one speaker for the table):
 * - With a TV: the TV plays every table sound; every phone plays only its own sounds.
 * - Without a TV: the host phone is the table speaker; the other phones play only their own sounds.
 * Own sounds (phones only): your turn, your card drawn, you gained points, you were robbed (plus a short vibration);
 * the card-select tap is played by the controller itself.
 */
export interface SoundOptions {
  mode: "tv" | "phone";
  viewerId?: string | null;
  tvConnected?: boolean;
  isHost?: boolean;
}

/** True when this screen is the room's table speaker. */
export const isTableSpeaker = (options: SoundOptions) => options.mode === "tv" || (!options.tvConnected && !!options.isHost);

const EFFECT_SOUND: Partial<Record<string, SfxKey>> = { SKIP: "skip", REVERSE: "reverse", SUPER_STEAL: "steal-armed", SET_TO_0: "set", SET_TO_9: "set" };

export interface Cue { key: SfxKey; delay: number; vibrate?: number[] }

/** Which sounds a change in the public table deserves on this screen (pure, so it can be tested). Delays follow the animations. */
export function soundsFor(before: NineLivesPublicState, after: NineLivesPublicState, options: SoundOptions): Cue[] {
  const table = isTableSpeaker(options);
  const phone = options.mode === "phone";
  const me = phone ? options.viewerId ?? null : null;
  const cues: Cue[] = [];
  const played = after.topDiscardCard && after.topDiscardCard.id !== before.topDiscardCard?.id ? after.topDiscardCard : null;
  if (played && table) {
    cues.push({ key: "card-play", delay: 0 });
    const effect = EFFECT_SOUND[played.effect];
    if (effect && after.currentTotal <= 9) cues.push({ key: effect, delay: 180 });
  }
  const drew = after.cardsDrawnFromPile > before.cardsDrawnFromPile;
  if (drew && (table || (me && after.lastPlayedByPlayerId === me))) cues.push({ key: "card-draw", delay: 450 });
  const bustNow = after.phase === "BUST_ANIMATION" || after.phase === "SUPER_STEAL_SELECT";
  if (bustNow && before.phase === "PLAYING" && table) cues.push({ key: "bust", delay: 150 });
  const settled = after.phase === "BUST_ANIMATION" && before.phase !== "BUST_ANIMATION" ? after.lastBust : null;
  if (settled && table) cues.push({ key: "loot", delay: 950 });
  if (settled && me) {
    if (settled.victimPlayerId === me && settled.stolenScoreCards > 0) cues.push({ key: "robbed", delay: 1300, vibrate: [90, 50, 90] });
    if (settled.receiverPlayerId === me && settled.stolenScoreCards + settled.sweptDiscardCards > 0) cues.push({ key: "gain", delay: 1500, vibrate: [40] });
  }
  if (after.phase === "PLAYING" && after.currentTotal >= 8 && after.currentTotal <= 9 && before.currentTotal < 8 && table) cues.push({ key: "warning", delay: 350 });
  if (after.phase === "GAME_OVER" && before.phase !== "GAME_OVER" && table) cues.push({ key: "win", delay: 400 });
  const turnOf = (pub: NineLivesPublicState) => (pub.phase === "PLAYING" ? pub.players[pub.currentTurnIndex]?.id : null);
  if (me && turnOf(after) === me && turnOf(before) !== me) cues.push({ key: "turn", delay: 500, vibrate: [60] });
  return cues;
}

/** Plays the cues for each change of the public table; the first state seen is only a baseline (a refresh stays quiet). */
export function useTableSounds(pub: NineLivesPublicState | null, options: SoundOptions) {
  const previous = useRef<NineLivesPublicState | null>(null);
  const { mode, viewerId, tvConnected, isHost } = options;
  useEffect(() => {
    if (!pub) return;
    const before = previous.current;
    previous.current = pub;
    if (!before) return;
    for (const cue of soundsFor(before, pub, { mode, viewerId, tvConnected, isHost })) {
      sfx().play(cue.key, cue.delay);
      if (cue.vibrate && !sfx().muted && typeof navigator !== "undefined" && "vibrate" in navigator) window.setTimeout(() => navigator.vibrate(cue.vibrate!), cue.delay);
    }
  }, [pub, mode, viewerId, tvConnected, isHost]);
}
