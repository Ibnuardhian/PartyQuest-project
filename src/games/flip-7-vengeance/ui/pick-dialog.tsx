"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { GameButton } from "@/components/ui/game-ui";
import { CardFace, cardLabel } from "@/games/flip-7-vengeance/ui/card-face";
import type { FirstPick } from "@/games/flip-7-vengeance/ui/choices";

/** Keeps Swap's first card in sight while the second is chosen; `onChange` takes it back. */
export function FirstPickNote({ first, name, onChange }: { first: FirstPick; name: string; onChange: (() => void) | null }) {
  return <div className="f7v-first-pick">
    <CardFace card={first.card} size="mini" tip={false} focusable={false} />
    <p>Kartu pertama: <b>{cardLabel(first.card)}</b> milik {name}</p>
    {onChange && <button type="button" className="f7v-chip-button" onClick={onChange}>Ganti</button>}
  </div>;
}

/**
 * The one modal of a pick, for a phone with a TV connected (it shows no other rows): the players, then the chosen
 * player's row. `onBack` returns to the players; a required pick itself cannot be dismissed.
 */
export function PickDialog({ title, openId, onBack, children }: {
  title: string;
  /** The player whose row is showing, or null for the list of players. */
  openId: string | null;
  onBack: (() => void) | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  // The button just tapped is gone once the view changes: keep the keyboard on the next thing to choose.
  useEffect(() => { ref.current?.querySelector<HTMLElement>(".f7v-card-pick, .f7v-row-confirm button, .f7v-choice-item")?.focus(); }, [openId]);
  // Browsers close a modal on a second Escape even when `cancel` is prevented, so a closed one is shown again.
  return <dialog ref={ref} className="f7v-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onBack?.(); }}
    onClose={() => { if (ref.current && !ref.current.open) { onBack?.(); ref.current.showModal(); } }}>
    <p className="f7v-dialog-title">{title}</p>
    {children}
    {onBack && <GameButton wide variant="secondary" onClick={onBack}>Kembali ke pemain</GameButton>}
  </dialog>;
}
