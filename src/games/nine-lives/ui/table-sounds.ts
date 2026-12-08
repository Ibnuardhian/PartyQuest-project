"use client";

import { useEffect, useRef } from "react";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { sfx, type SfxKey } from "@/games/nine-lives/ui/sfx";

export interface SoundOptions {
  /** The TV plays every table sound. A phone plays them only when no TV is connected; with a TV it keeps the personal ones. */
  mode: "tv" | "phone";
  viewerId?: string | null;
  tvConnected?: boolean;
}

const EFFECT_SOUND: Partial<Record<string, SfxKey>> = { SKIP: "skip", REVERSE: "reverse", SUPER_STEAL: "steal-armed", SET_TO_0: "set", SET_TO_9: "set" };

/** Which sounds a change in the public table deserves (pure, so it can be tested). Delays line up with the animations. */
export function soundsFor(before: NineLivesPublicState, after: NineLivesPublicState, options: SoundOptions): Array<{ key: SfxKey; delay: number }> {
  const table = options.mode === "tv" || !options.tvConnected;
  const mine = (id: string | null | undefined) => options.mode === "phone" && !!id && id === options.viewerId;
  const sounds: Array<{ key: SfxKey; delay: number }> = [];
  const played = after.topDiscardCard && after.topDiscardCard.id !== before.topDiscardCard?.id ? after.topDiscardCard : null;
  if (played && table) {
    sounds.push({ key: "card-play", delay: 0 });
    const effect = EFFECT_SOUND[played.effect];
    if (effect && after.currentTotal <= 9) sounds.push({ key: effect, delay: 180 });
  }
  if (after.cardsDrawnFromPile > before.cardsDrawnFromPile && (table || mine(after.lastPlayedByPlayerId))) sounds.push({ key: "card-draw", delay: 450 });
  const bustNow = after.phase === "BUST_ANIMATION" || after.phase === "SUPER_STEAL_SELECT";
  if (bustNow && before.phase === "PLAYING" && (table || mine(after.bustPlayerId))) sounds.push({ key: "bust", delay: 150 });
  if (after.phase === "BUST_ANIMATION" && before.phase !== "BUST_ANIMATION" && table) sounds.push({ key: "loot", delay: 950 });
  if (after.phase === "PLAYING" && after.currentTotal >= 8 && after.currentTotal <= 9 && before.currentTotal < 8 && table) sounds.push({ key: "warning", delay: 350 });
  if (after.phase === "GAME_OVER" && before.phase !== "GAME_OVER" && table) sounds.push({ key: "win", delay: 400 });
  const turnOf = (pub: NineLivesPublicState) => (pub.phase === "PLAYING" ? pub.players[pub.currentTurnIndex]?.id : null);
  if (mine(turnOf(after)) && turnOf(before) !== turnOf(after)) sounds.push({ key: "turn", delay: 500 });
  return sounds;
}

/** Plays the sounds for each change of the public table; the first state seen is only a baseline (a refresh stays quiet). */
export function useTableSounds(pub: NineLivesPublicState | null, options: SoundOptions) {
  const previous = useRef<NineLivesPublicState | null>(null);
  const { mode, viewerId, tvConnected } = options;
  useEffect(() => {
    if (!pub) return;
    const before = previous.current;
    previous.current = pub;
    if (!before) return;
    for (const sound of soundsFor(before, pub, { mode, viewerId, tvConnected })) sfx().play(sound.key, sound.delay);
  }, [pub, mode, viewerId, tvConnected]);
}
