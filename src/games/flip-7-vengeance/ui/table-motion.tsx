"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { centerOf, fly, reducedMotion, type Point } from "@/components/ui/flight";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { CardBack, CardFace, type CardSize } from "@/games/flip-7-vengeance/ui/card-face";
import type { Frame } from "@/games/flip-7-vengeance/ui/staging";

/** The draw pile and the discard pile: where cards come from and go to. */
export function TablePiles({ pub, size }: { pub: Flip7PublicState; size: CardSize }) {
  return <div className="f7v-piles">
    <span className="f7v-pile"><span className="f7v-deck" data-f7v-deck><CardBack size={size} label="Deck" /></span><span>Sisa deck: {pub.drawPileCount}</span></span>
    <span className="f7v-pile">
      <span data-f7v-discard>{pub.topDiscard ? <CardFace card={pub.topDiscard} size={size} tip={false} /> : <span className={`f7c f7c-${size} f7v-pile-empty`} />}</span>
      <span>Buangan: {pub.discardPileCount}</span>
    </span>
  </div>;
}

/**
 * The cards of one picture in the air. A screen that does not show a row (a phone beside a TV shows only its own)
 * flies from or to the top edge; a move between two hidden rows is not drawn.
 */
export function CardFlights({ frame, scope, now, size, follow = false }: {
  frame: Frame;
  scope: RefObject<HTMLElement | null>;
  now: () => number;
  size: CardSize;
  /** Scroll the row being dealt to into view (a phone that is the table, where a BUST must be seen). */
  follow?: boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = scope.current;
    const host = layer.current;
    // A used Action card leaves for the discard pile alongside the move that matters, so follow that one.
    const moved = frame.flying.findLast((move) => move.to !== "discard") ?? frame.flying[0];
    if (!root || !host || !moved) return;
    // Before measuring, so the flight goes to where the row ends up.
    if (follow) root.querySelector(`[data-f7v-row="${moved.to === "discard" ? moved.from : moved.to}"]`)?.scrollIntoView({ block: "nearest" });
    const duration = frame.landsAt - now();
    if (duration < 120 || reducedMotion()) return;
    const find = (selector: string) => {
      const element = root.querySelector<HTMLElement>(selector);
      return element && centerOf(element).visible ? element : null;
    };
    const top = (): Point => {
      const box = host.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top };
    };
    const animations = frame.flying.flatMap((move, index) => {
      const node = host.children[index] as HTMLElement | undefined;
      const sourceRow = move.from === "deck" ? null : find(`[data-f7v-row="${move.from}"]`);
      const targetRow = move.to === "discard" ? null : find(`[data-f7v-row="${move.to}"]`);
      if (!node || (!sourceRow && !targetRow)) return [];
      const inRow = (row: HTMLElement | null) => row?.querySelector<HTMLElement>(`[data-card="${move.card.id}"]`) ?? null;
      const source = move.from === "deck" ? find("[data-f7v-deck]") : (inRow(sourceRow) ?? sourceRow?.querySelector(".f7c-row"));
      const target = move.to === "discard" ? find("[data-f7v-discard]") : (inRow(targetRow) ?? targetRow?.querySelector(".f7c-row"));
      // Same size as the slot it lands in (TV rows shrink their cards to fit).
      const slot = inRow(targetRow) ?? inRow(sourceRow);
      const card = node.firstElementChild as HTMLElement | null;
      if (slot && card) {
        card.style.setProperty("--w", `${slot.offsetWidth}px`);
        card.style.setProperty("--h", `${slot.offsetHeight}px`);
      }
      return [fly(host, node, source ? centerOf(source) : top(), target ? centerOf(target) : top(), { duration, spin: move.from === "deck" ? -10 : 8 })];
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, [frame, scope, now, follow]);

  return <div ref={layer} className="f7v-flight-layer" aria-hidden="true">
    {/* Keyed by the picture, so a finished flight is never reused for the next one. Drawn cards fly face down. */}
    {frame.flying.map((move) => <span key={`${frame.at}-${move.card.id}`}>{move.from === "deck" ? <CardBack size={size} /> : <CardFace card={move.card} size={size} tip={false} />}</span>)}
  </div>;
}
