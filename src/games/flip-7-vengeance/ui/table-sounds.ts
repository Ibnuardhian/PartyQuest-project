"use client";

import { useEffect, useRef } from "react";
import type { Card, CardMove, Flip7Phase, Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { isFlip7 } from "@/games/flip-7-vengeance/rules";
import { sfx, type SfxKey } from "@/games/flip-7-vengeance/ui/sfx";

function numberCardsOf(player: { numberCards: readonly Card[] }) {
  return player.numberCards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER");
}

/**
 * Who plays what (one room, one speaker for the table):
 * - With a TV: the TV plays every table sound; every phone plays only its own sounds.
 * - Without a TV: the host phone is the table speaker; the other phones play only their own sounds.
 * A card drawn and a BUST sound on every screen. The only personal (phone-only) cue is "it's your turn / your
 * pick" (`turn`); every other sound is a table (a card drawn or played, STAY, BUST, Flip 7, Unlucky 7, Steal/Swap completing, a Brutal Strike).
 */
export interface SoundOptions {
  mode: "tv" | "phone";
  viewerId?: string | null;
  tvConnected?: boolean;
  isHost?: boolean;
}

/** True when this screen is the room's table speaker. */
export const isTableSpeaker = (options: SoundOptions) => options.mode === "tv" || (!options.tvConnected && !!options.isHost);

export interface Cue { key: SfxKey; delay: number }

/** Whichever player must act next, across the normal turn and every pending-pick phase ("Giliran pemain / pilih target"). */
function actingPlayerId(pub: Flip7PublicState): string | null {
  if (pub.pendingBrutalFlip7) return pub.pendingBrutalFlip7.playerId;
  if (pub.pendingAction) return pub.pendingAction.actorId;
  const phasesWithATurn: Flip7Phase[] = ["DRAWING"];
  if (!phasesWithATurn.includes(pub.phase)) return null;
  return pub.players[pub.currentPlayerIndex]?.id ?? null;
}

/** The sounds of the cards themselves, as they leave (`landed` false) and as they arrive; one of each per moment. */
export function moveCues(moves: readonly CardMove[], landed: boolean): SfxKey[] {
  const keys = new Set<SfxKey>();
  for (const { card, from, to } of moves) {
    if (!landed && from === "deck") keys.add("draw");
    // A Modifier or Action card played from one row onto another (or back onto its own).
    else if (!landed && to !== "discard" && card.kind !== "NUMBER") keys.add("play");
    if (landed && to !== "discard" && card.kind === "NUMBER" && card.special === "UNLUCKY_7") keys.add("unlucky7");
  }
  return [...keys];
}

/** Which sounds a change in the public table deserves on this screen (pure, so it can be tested). */
export function soundsFor(before: Flip7PublicState, after: Flip7PublicState, options: SoundOptions): Cue[] {
  const table = isTableSpeaker(options);
  const phone = options.mode === "phone";
  const me = phone ? options.viewerId ?? null : null;
  const cues: Cue[] = [];

  const action = after.lastAction;
  const seqChanged = !!action && action.seq !== (before.lastAction?.seq ?? 0);

  if (seqChanged && table) {
    switch (action!.kind) {
      case "STAY":
        cues.push({ key: "stay", delay: 0 });
        break;
      case "DISCARD":
        cues.push({ key: "play", delay: 0 });
        break;
      case "STEAL":
      case "SWAP":
        cues.push({ key: "play", delay: 0 });
        cues.push({ key: "steal-swap", delay: 180 });
        break;
      case "FLIP7_BONUS":
        // The Flip 7 fanfare already played when the 7th card landed; Brutal Mode's -15 choice only adds the strike.
        if (action!.targetPlayerId) cues.push({ key: "brutal-strike", delay: 0 });
        break;
      // Draws, and cards played onto a row, sound as they move (`moveCues`).
      default:
        break;
    }
  }

  // By the row, not by `lastAction`: a bust turns the row before the screen announces what happened.
  for (const player of after.players) {
    const was = before.players.find((candidate) => candidate.id === player.id);
    if (!was) continue;
    // Every screen hears a bust, like a draw (`useStagedTable`).
    if (player.status === "BUST" && was.status !== "BUST") cues.push({ key: "bust", delay: 0 });
    if (table && isFlip7(numberCardsOf(player)) && !isFlip7(numberCardsOf(was))) cues.push({ key: "flip7", delay: 0 });
  }

  if (me) {
    const now = actingPlayerId(after);
    const previously = actingPlayerId(before);
    if (now === me && previously !== me) cues.push({ key: "turn", delay: 400 });
  }

  return cues;
}

/** Plays the cues for each change of the public table; the first state seen is only a baseline (a refresh stays quiet). */
export function useTableSounds(pub: Flip7PublicState | null, options: SoundOptions) {
  const previous = useRef<Flip7PublicState | null>(null);
  const { mode, viewerId, tvConnected, isHost } = options;
  useEffect(() => {
    if (!pub) return;
    const before = previous.current;
    previous.current = pub;
    if (!before) return;
    for (const cue of soundsFor(before, pub, { mode, viewerId, tvConnected, isHost })) sfx().play(cue.key, cue.delay);
  }, [pub, mode, viewerId, tvConnected, isHost]);
}
