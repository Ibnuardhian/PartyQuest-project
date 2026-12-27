import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { CARDS, type CardType } from "../cards";
import { gapAt, positionLabel } from "./screen";
import { Armed, Sheet } from "./sheet";

interface Props {
  /** Cards in the draw pile: there are `count` + 1 places. */
  count: number;
  /** Null when the turn has no time limit. */
  seconds: number | null;
  busy: boolean;
  deadline: ReactNode;
  error?: ReactNode;
  /** What goes back: a defused Exploding Cat, the Imploding Cat (face up), or a revived player's Barking Kitten. */
  card?: CardType;
  /** Zombie Kittens: cards still to be put back after this one. */
  more?: number;
  /** "Bury": the card just looked at goes back instead, under these words. */
  bury?: ReactNode;
  onSend: (position: number) => void;
}

/** Where the defused Exploding Cat (or the Imploding Cat) goes back. Nothing is sent until "Selipkan". */
export function ReinsertSheet({ count, seconds, busy, deadline, error, card = "bomb", more = 0, bury, onSend }: Props) {
  const [picked, setGap] = useState(0);
  const gap = Math.min(picked, count);
  const label = positionLabel(gap, count);

  // The page stays put while this is open: a drag must neither scroll it nor pull it to refresh.
  useEffect(() => {
    const styles = [document.documentElement.style, document.body.style];
    const before = styles.map(({ overflow, overscrollBehavior }) => ({ overflow, overscrollBehavior }));
    styles.forEach((style) => Object.assign(style, { overflow: "hidden", overscrollBehavior: "none" }));
    return () => styles.forEach((style, index) => Object.assign(style, before[index]));
  }, []);

  /** The whole picture is the drag target; the slider is there for the keyboard and screen readers. */
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const { top, height } = event.currentTarget.querySelector(".ec-pile")!.getBoundingClientRect();
    setGap(gapAt(event.clientY, top, height, count));
  };

  return <Sheet title={bury ? CARDS.bury.name : `Selipkan ${CARDS[card].name}`} deadline={deadline}>
    {error}
    {bury}
    {more > 0 && <p>Setelah ini masih {more} kartu lagi yang harus kamu selipkan.</p>}
    {card === "imploding" && <p>Kartu ini masuk lagi secara terbuka: semua melihatnya saat sampai di paling atas, dan yang menariknya gugur.</p>}
    <p>Hanya kamu yang tahu posisinya.{seconds === null ? "" : ` ${seconds} dtk`}</p>
    <p className="ec-gap" aria-live="polite">{label}</p>
    <div className="ec-pile-picker" style={{ "--ec-layers": Math.max(1, count) } as CSSProperties}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event); }}>
      <span className="ec-track"><input type="range" aria-label="Posisi di tumpukan, dari atas" aria-orientation="vertical" aria-valuetext={label} min={0} max={count} value={gap} onChange={(event) => setGap(Number(event.target.value))} onKeyDown={(event) => {
        // Up is always toward the top of the pile; browsers differ on vertical sliders.
        const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (!step) return;
        event.preventDefault();
        setGap(Math.max(0, Math.min(count, gap + step)));
      }} /></span>
      <div className="ec-pile" aria-hidden="true"><i style={{ top: `${(gap / Math.max(1, count)) * 100}%` }} /></div>
    </div>
    {/* The sheet opens unasked, often after the tap before it: a double tap must not put the card on top. */}
    <Armed><button type="button" className="ec-button" disabled={busy} onClick={() => onSend(gap)}>Selipkan</button></Armed>
  </Sheet>;
}
