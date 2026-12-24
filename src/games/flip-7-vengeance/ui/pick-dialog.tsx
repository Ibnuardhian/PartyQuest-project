"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { GameButton } from "@/components/ui/game-ui";
import { CardFace, cardLabel } from "@/games/flip-7-vengeance/ui/card-face";
import type { Choice } from "@/games/flip-7-vengeance/ui/choices";

/**
 * The one modal of a pick. With `list` set (a TV is connected, so the phone shows no other rows) it offers the
 * choices; once one is `selected` it asks to confirm it, with the card shown large.
 */
export function PickDialog({ title, list, selected, busy, nameOf, extra, onSelect, onConfirm, onCancel }: {
  title: string;
  list: Choice[] | null;
  selected: Choice | null;
  busy: boolean;
  nameOf: (playerId: string) => string;
  /** A choice that needs no confirmation, under the list. */
  extra?: ReactNode;
  onSelect: (choice: Choice) => void;
  onConfirm: (choice: Choice) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  // Escape only steps back from a confirmation; a required pick stays on screen.
  // Browsers close a modal on a second Escape even when `cancel` is prevented, so a closed one is shown again.
  return <dialog ref={ref} className="f7v-dialog" aria-label={selected?.question ?? title} onCancel={(event) => { event.preventDefault(); onCancel(); }}
    onClose={() => { if (ref.current && !ref.current.open) { onCancel(); ref.current.showModal(); } }}>
    {selected ? <>
      <p className="f7v-dialog-title">{selected.question}</p>
      {selected.card && <div className="f7v-pending-card"><CardFace card={selected.card} size="hero" tip={false} /></div>}
      {selected.risk && <p className="f7v-risk-badge">{selected.risk}</p>}
      <div className="f7v-action-pair">
        <GameButton wide autoFocus variant="secondary" disabled={busy} onClick={onCancel}>Batal</GameButton>
        <GameButton wide variant="primary" disabled={busy} onClick={() => onConfirm(selected)}>Ya</GameButton>
      </div>
    </> : <>
      <p className="f7v-dialog-title">{title}</p>
      <ul className="f7v-choice-list">
        {list?.map((choice) => <li key={choice.id}><button type="button" className="f7v-choice-item" disabled={busy} onClick={() => onSelect(choice)}>
          {choice.cardId && choice.card
            ? <><CardFace card={choice.card} size="mini" focusable={false} tip={false} /><span>{cardLabel(choice.card)}</span></>
            : <span>{choice.label ?? nameOf(choice.playerId)}</span>}
          {choice.risk && <span className="f7v-risk-badge">{choice.risk}</span>}
        </button></li>)}
      </ul>
      {extra}
    </>}
  </dialog>;
}
