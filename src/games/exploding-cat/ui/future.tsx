import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { CARDS, type Card } from "../cards";
import { CardFace, CardIcon } from "./card";
import { moveItem } from "./draft";
import { Sheet } from "./sheet";

interface Props {
  title: string;
  /** Top of the pile first. */
  cards: Card[];
  note: string;
  deadline: ReactNode;
  error?: ReactNode;
  /** This player's own cards, to compare with; left out while the hand is hidden. */
  hand?: Card[] | null;
  onClose?: () => void;
  /** "Alter the Future": the cards can be moved, and nothing is sent until saved. Without it they are read-only. */
  save?: { busy: boolean; send: (cardIds: string[]) => void };
}

/** "See the Future" and "Alter the Future": the top cards in a numbered row. */
export function FutureSheet({ title, cards, note, deadline, error, hand, onClose, save }: Props) {
  const [moved, setOrder] = useState(cards);
  const order = save ? moved : cards;
  const [drag, setDrag] = useState<{ from: number; dx: number; slot: number } | null>(null);
  const start = useRef<{ x: number; pointerId: number; slot: number } | null>(null);
  const target = (from: number, dx: number, slot: number) => Math.max(0, Math.min(order.length - 1, from + Math.round(dx / slot)));
  const drop = drag ? target(drag.from, drag.dx, drag.slot) : null;
  const preview = drag ? moveItem(order, drag.from, drop!) : order;
  const move = (from: number, to: number) => setOrder((list) => moveItem(list, from, to));
  const handlers = (index: number) => save && {
    onPointerDown: (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const item = event.currentTarget.closest("li")!;
      start.current = { x: event.clientX, pointerId: event.pointerId, slot: item.offsetWidth + 6 };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ from: index, dx: 0, slot: start.current.slot });
    },
    onPointerMove: (event: PointerEvent<HTMLSpanElement>) => {
      const from = start.current;
      if (from?.pointerId === event.pointerId) setDrag({ from: index, dx: event.clientX - from.x, slot: from.slot });
    },
    onPointerUp: (event: PointerEvent<HTMLSpanElement>) => {
      const from = start.current;
      if (from?.pointerId !== event.pointerId) return;
      start.current = null;
      setDrag(null);
      move(index, target(index, event.clientX - from.x, from.slot));
    },
    onPointerCancel: () => { start.current = null; setDrag(null); },
  };

  return <Sheet title={title} deadline={deadline} onClose={onClose}>
    {error}
    <p><b>Nomor 1 ditarik pertama.</b> {note}</p>
    {/* The items keep their DOM order while dragged (moving the node would drop the pointer); only their picture shifts. */}
    <ol className="ec-future">{order.map((card, index) => {
      const place = preview.indexOf(card);
      const dragging = drag?.from === index;
      const shift = drag ? (dragging ? drag.dx : (place - index) * drag.slot) : 0;
      return <li key={card.id}>
        <span className="ec-future-num" aria-hidden="true">{index + 1}</span>
        <span className={`ec-future-card${save ? " is-movable" : ""}${dragging ? " is-dragging" : ""}`} style={{ translate: `${shift}px` }} {...handlers(index)}><CardFace type={card.type} /></span>
        {card.type === "imploding" && <span className="ec-future-state">{card.faceUp ? "terbuka" : "tertutup"}</span>}
        {save && <span className="ec-future-move">
          <button type="button" className="ec-ghost" disabled={index === 0} aria-label={`Majukan ${CARDS[card.type].name} ke nomor ${index}`} onClick={() => move(index, index - 1)}>←</button>
          <button type="button" className="ec-ghost" disabled={index === order.length - 1} aria-label={`Mundurkan ${CARDS[card.type].name} ke nomor ${index + 2}`} onClick={() => move(index, index + 1)}>→</button>
        </span>}
      </li>;
    })}</ol>
    {save && <button type="button" className="ec-button" disabled={save.busy} onClick={() => save.send(order.map((card) => card.id))}>Simpan urutan</button>}
    {hand && hand.length > 0 && <>
      <p className="ec-hint">Kartu di tanganmu ({hand.length})</p>
      <ul className="ec-mini" aria-label="Kartu di tanganmu">{hand.map((card) => <li key={card.id}><CardIcon type={card.type} size={14} />{CARDS[card.type].name}</li>)}</ul>
    </>}
  </Sheet>;
}
