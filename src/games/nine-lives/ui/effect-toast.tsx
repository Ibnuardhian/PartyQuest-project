"use client";

import { useEffect, useState } from "react";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { ReverseIcon, SkipIcon } from "@/games/nine-lives/ui/card-face";

const TOAST_MS = 3800;

/** Wording for a Lewati / Putar Balik effect; the viewer is addressed directly ("Kamu"). */
export function effectMessage(pub: Pick<NineLivesPublicState, "players" | "lastEffect">, viewerId: string | null) {
  const effect = pub.lastEffect;
  if (!effect) return null;
  const name = (id: string | null) => (id && id === viewerId ? "Kamu" : pub.players.find((player) => player.id === id)?.name ?? "Pemain");
  if (effect.kind === "SKIP") return `${name(effect.skippedPlayerId)} dilewati oleh ${name(effect.byPlayerId) === "Kamu" ? "kamu" : name(effect.byPlayerId)}!`;
  return `Arah giliran berganti: sekarang ${effect.direction === 1 ? "searah" : "berlawanan"} jarum jam.`;
}

/** Shows each new effect once as a short toast; the effect present on first load is only a baseline (a refresh stays quiet). */
export function EffectToast({ pub, viewerId }: { pub: Pick<NineLivesPublicState, "players" | "lastEffect">; viewerId: string | null }) {
  const seq = pub.lastEffect?.seq ?? 0;
  const [baseline] = useState(seq);
  const [dismissed, setDismissed] = useState(baseline);
  useEffect(() => {
    if (seq === dismissed) return;
    const timer = window.setTimeout(() => setDismissed(seq), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [seq, dismissed]);

  const text = effectMessage(pub, viewerId);
  if (!pub.lastEffect || !text || seq === dismissed) return null;
  const skip = pub.lastEffect.kind === "SKIP";
  return <p className={`nl-toast is-${skip ? "skip" : "reverse"}`} role="status" aria-live="polite">
    {skip ? <SkipIcon size={20} label="" /> : <ReverseIcon size={20} label="" />} {text}
  </p>;
}
