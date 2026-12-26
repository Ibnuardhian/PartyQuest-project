import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { CARDS, type Card } from "../cards";
import { CardFace, CardIcon } from "./card";
import { moveItem } from "./draft";
import { Sheet } from "./sheet";

interface Props {
  title: string;
  /** Top of the pile first. */
  cards: Card[];
  /** Seconds left on this player's clock; null when the clock is not theirs. */
  seconds: number | null;
  deadline: ReactNode;
  error?: ReactNode;
  /** This player's own cards, to compare with; left out while the hand is hidden. */
  hand?: Card[] | null;
  onClose?: () => void;
  /** "Alter the Future": the cards can be moved, and nothing is sent until saved. Without it they are read-only. */
  save?: { busy: boolean; send: (cardIds: string[]) => void };
}

/** Cards per row; five cards wrap to a second row. */
const COLUMNS = 3;

/** "See the Future" and "Alter the Future": the top cards in a numbered grid. */
export function FutureSheet({ title, cards, seconds, deadline, error, hand, onClose, save }: Props) {
  const [moved, setOrder] = useState(cards);
  const order = save ? moved : cards;
  const [drag, setDrag] = useState<{ from: number; dx: number; dy: number; width: number; height: number } | null>(null);
  const start = useRef<{ x: number; y: number; pointerId: number; width: number; height: number } | null>(null);
  const target = (from: number, dx: number, dy: number, width: number, height: number) =>
    Math.max(0, Math.min(order.length - 1, from + Math.round(dx / width) + COLUMNS * Math.round(dy / height)));
  const preview = drag ? moveItem(order, drag.from, target(drag.from, drag.dx, drag.dy, drag.width, drag.height)) : order;
  const move = (from: number, to: number) => setOrder((list) => moveItem(list, from, to));
  const handlers = (index: number) => save && {
    onPointerDown: (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const item = event.currentTarget.closest("li")!;
      // One slot is a card's column or row plus the grid gap (the swap button's width across).
      start.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, width: item.offsetWidth + 24, height: item.offsetHeight + 12 };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({ from: index, dx: 0, dy: 0, width: start.current.width, height: start.current.height });
    },
    onPointerMove: (event: PointerEvent<HTMLSpanElement>) => {
      const from = start.current;
      if (from?.pointerId === event.pointerId) setDrag({ from: index, dx: event.clientX - from.x, dy: event.clientY - from.y, width: from.width, height: from.height });
    },
    onPointerUp: (event: PointerEvent<HTMLSpanElement>) => {
      const from = start.current;
      if (from?.pointerId !== event.pointerId) return;
      start.current = null;
      setDrag(null);
      move(index, target(index, event.clientX - from.x, event.clientY - from.y, from.width, from.height));
    },
    onPointerCancel: () => { start.current = null; setDrag(null); },
  };

  const pill = seconds === null ? null : <span className={seconds <= 5 ? "ec-pill is-low" : "ec-pill"}>{seconds} dtk</span>;

  return <Sheet title={title} aside={pill} deadline={deadline} onClose={onClose}>
    {error}
    <p>{save && "Geser kartu atau ketuk < untuk menukar. "}<b>Nomor 1 ditarik pertama.</b></p>
    {/* The items keep their DOM order while dragged (moving the node would drop the pointer); only their picture shifts. */}
    <ol className={order.length > COLUMNS ? "ec-future ec-future-grid is-wrapped" : "ec-future ec-future-grid"}>{order.map((card, index) => {
      const place = preview.indexOf(card);
      const dragging = drag?.from === index;
      const shift = !drag ? undefined : dragging ? `${drag.dx}px ${drag.dy}px`
        : `${((place % COLUMNS) - (index % COLUMNS)) * drag.width}px ${(Math.floor(place / COLUMNS) - Math.floor(index / COLUMNS)) * drag.height}px`;
      return <li key={index}>
        <span className="ec-future-num" aria-hidden="true">{index + 1}</span>
        <span className={`ec-future-card${save ? " is-movable" : ""}${dragging ? " is-dragging" : ""}`} style={{ translate: shift }} {...handlers(index)}>
          <CardFace type={card.type} cardId={card.id} quiet />
          <span className="ec-future-name">{CARDS[card.type].name}</span>
        </span>
        {card.type === "imploding" && <span className="ec-future-state">{card.faceUp ? "terbuka" : "tertutup"}</span>}
        {save && index > 0 && <button type="button" className="ec-swap" aria-label={`Tukar kartu ${index} dan ${index + 1}`} onClick={() => move(index, index - 1)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>}
      </li>;
    })}</ol>
    {save && <button type="button" className="ec-button ec-future-save" disabled={save.busy} onClick={() => save.send(order.map((card) => card.id))}>Simpan urutan</button>}
    {hand && hand.length > 0 && <div className="ec-future-hand">
      <p>Kartu di tanganmu ({hand.length})</p>
      <ul className="ec-mini" aria-label="Kartu di tanganmu">{hand.map((card) => <li key={card.id}><CardIcon type={card.type} size={14} />{CARDS[card.type].name}</li>)}</ul>
    </div>}
  </Sheet>;
}
