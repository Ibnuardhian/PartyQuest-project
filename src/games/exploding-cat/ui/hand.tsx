import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Card } from "../cards";
import { CardFace } from "./card";
import { dragMode, dropIndex, FAN_ROW, handLayout, moveItem, nameFits } from "./draft";

interface Props {
  cards: Card[];
  /** `gestureKey` of the table right now. */
  moment: string;
  selected: readonly string[];
  partners: ReadonlySet<string>;
  /** The last card tapped: it stays popped up while it is selected. */
  tappedId: string | null;
  onTap: (cardId: string, x: number, y: number) => void;
  onPlay: (cardId: string) => void;
  onReorder: (from: number, to: number) => void;
  dropHint: (cardId: string) => { ok: boolean; text: string };
}

interface Drag { id: string; moment: string; dx: number; dy: number; mode: "tap" | "reorder" | "play"; over: boolean }

/** The hand as a fan (two when long) that always fits. Drag within it to reorder, up onto the drop zone to play. */
export function Hand({ cards, moment, selected, partners, tappedId, onTap, onPlay, onReorder, dropHint }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ id: string; moment: string; x: number; y: number; pointerId: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const [width, setWidth] = useState(296);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [keyed, setKeyed] = useState<string | null>(null);

  useEffect(() => {
    const row = rowRef.current!;
    const observer = new ResizeObserver(() => setWidth(row.clientWidth));
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  // Moving a card's button (sort, a second finger) can drop pointer capture, and its release then misses the hand.
  useEffect(() => {
    const release = (event: globalThis.PointerEvent) => {
      if (start.current?.pointerId !== event.pointerId) return;
      start.current = null;
      setDrag(null);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);

  const ids = cards.map((card) => card.id);
  // A card that left the hand mid-drag takes its button with it, so no pointerup ever comes.
  if (drag && !ids.includes(drag.id)) setDrag(null);
  useEffect(() => {
    if (start.current && !cards.some((card) => card.id === start.current!.id)) start.current = null;
  }, [cards]);

  const { card: cardWidth, rows, slots: resting } = handLayout(cards.length, width);
  const from = drag ? ids.indexOf(drag.id) : -1;
  const to = drag && from >= 0 && drag.mode === "reorder" ? dropIndex(resting, from, drag.dx, drag.dy) : from;
  const focusId = drag ? null : hover ?? keyed ?? (tappedId && selected.includes(tappedId) ? tappedId : null);
  const places = from >= 0 ? moveItem(ids, from, to) : ids;
  const { slots } = handLayout(cards.length, width, focusId ? ids.indexOf(focusId) : null);
  /** How far the hand reaches above this card: a lift within it is a move to the back row. */
  const above = (cardId: string) => (resting[ids.indexOf(cardId)]?.row ?? 0) * FAN_ROW;

  const overZone = (x: number, y: number) => {
    const box = zoneRef.current?.getBoundingClientRect();
    return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  };
  const stop = () => { start.current = null; setDrag(null); };
  const handlers = (cardId: string) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      skipClick.current = false;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      start.current = { id: cardId, moment, x: event.clientX, y: event.clientY, pointerId: event.pointerId, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      const down = start.current;
      // Hover follows the mouse moving, not cards sliding under a still pointer, so the fan cannot flicker.
      if (!down) return void (event.pointerType === "mouse" && setHover(cardId));
      if (down.pointerId !== event.pointerId) return;
      const dx = event.clientX - down.x;
      const dy = event.clientY - down.y;
      const mode = dragMode(dx, dy, above(down.id));
      if (mode === "tap" && !down.moved) return;
      down.moved = true;
      setDrag({ id: down.id, moment: down.moment, dx, dy, mode: mode === "tap" ? "reorder" : mode, over: mode === "play" && overZone(event.clientX, event.clientY) });
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      const down = start.current;
      if (!down || down.pointerId !== event.pointerId) return;
      stop();
      if (!down.moved) return;
      skipClick.current = true;
      const dx = event.clientX - down.x;
      const dy = event.clientY - down.y;
      if (dragMode(dx, dy, above(down.id)) === "play") {
        // Only the zone on screen plays, and only what it was showing when the drag began.
        if (down.moment === moment && overZone(event.clientX, event.clientY)) onPlay(down.id);
        return;
      }
      const at = ids.indexOf(down.id);
      if (at < 0) return;
      const next = dropIndex(resting, at, dx, dy);
      if (next !== at) onReorder(at, next);
    },
    onPointerCancel: stop,
  });

  const hint = drag?.mode !== "play" || from < 0 ? null
    : drag.moment === moment ? dropHint(drag.id) : { ok: false, text: "Keadaan meja berubah. Lepas, lalu ulangi." };

  return <div className="ec-hand-area">
    {hint && <div ref={zoneRef} className={`ec-drop${drag!.over ? " is-over" : ""}${hint.ok ? "" : " is-no"}`} role="status">{hint.text}</div>}
    <div ref={rowRef} className="ec-hand" style={{ height: 118 + (rows - 1) * FAN_ROW }} role="group" aria-label={`Kartumu, ${cards.length} kartu`} onPointerLeave={() => setHover(null)}>
      {cards.map((card, index) => {
        const dragging = drag?.id === card.id;
        const popped = focusId === card.id;
        const place = places.indexOf(card.id);
        const chosen = selected.includes(card.id);
        const lift = popped ? -26 : chosen ? -18 : partners.has(card.id) ? -8 : 0;
        const { row } = resting[place]!;
        const size = resting.filter((slot) => slot.row === row).length;
        const inRow = place - resting.findIndex((slot) => slot.row === row);
        const angle = popped || chosen || dragging ? 0 : (inRow - (size - 1) / 2) * Math.min(2, 10 / Math.max(1, size - 1));
        const slot = dragging ? resting[index]! : from >= 0 ? resting[place]! : slots[index]!;
        const bare = !popped && !dragging && !nameFits(resting, place, cardWidth);
        return <CardFace key={card.id} type={card.type} selected={chosen} hint={partners.has(card.id)} button={{
          className: `${popped ? "is-popped" : ""}${dragging ? " is-dragging" : ""}${bare ? " is-bare" : ""}`,
          style: { left: slot.left, bottom: (rows - 1 - slot.row) * FAN_ROW, width: cardWidth, zIndex: dragging || popped ? undefined : place, transform: dragging ? `translate(${drag.dx}px, ${drag.dy}px)` : `translateY(${lift}px) rotate(${angle}deg)` },
          ...handlers(card.id),
          onClick: (event) => {
            if (skipClick.current) return void (skipClick.current = false);
            onTap(card.id, event.clientX, event.clientY);
          },
          onFocus: (event) => setKeyed(event.currentTarget.matches(":focus-visible") ? card.id : null),
          onBlur: () => setKeyed(null),
          // A held Enter must not read as a double tap.
          onKeyDown: (event) => { if (event.repeat && event.key === "Enter") event.preventDefault(); },
        }} />;
      })}
    </div>
  </div>;
}
