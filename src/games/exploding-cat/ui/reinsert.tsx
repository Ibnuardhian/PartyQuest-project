import { useState, type ReactNode } from "react";
import { CARDS } from "../cards";
import { positionLabel, reinsertGap, type GapPreset } from "./screen";
import { Sheet } from "./sheet";

const PRESETS: ReadonlyArray<[GapPreset, string]> = [["top", "Paling atas"], ["middle", "Tengah"], ["bottom", "Paling bawah"], ["random", "Acak"]];

interface Props {
  /** Cards in the draw pile: there are `count` + 1 places. */
  count: number;
  seconds: number;
  busy: boolean;
  deadline: ReactNode;
  error?: ReactNode;
  /** The Imploding Cat goes back face up; otherwise it is a defused Exploding Cat. */
  imploding?: boolean;
  onSend: (position: number) => void;
}

/** Where the defused Exploding Cat (or the Imploding Cat) goes back. Nothing is sent until "Selipkan". */
export function ReinsertSheet({ count, seconds, busy, deadline, error, imploding, onSend }: Props) {
  const [picked, setGap] = useState(0);
  const gap = Math.min(picked, count);
  return <Sheet title={`Selipkan ${CARDS[imploding ? "imploding" : "bomb"].name}`} deadline={deadline}>
    {error}
    {imploding && <p>Kartu ini masuk lagi secara terbuka: semua melihatnya saat sampai di paling atas, dan yang menariknya gugur.</p>}
    <p>Hanya kamu yang tahu posisinya. {seconds} dtk</p>
    <div className="ec-presets" role="group" aria-label="Posisi cepat">
      {PRESETS.map(([preset, label]) => <button key={preset} type="button" className="ec-chip" aria-pressed={preset === "random" ? undefined : gap === reinsertGap(preset, count)} onClick={() => setGap(reinsertGap(preset, count))}>{label}</button>)}
    </div>
    <div className="ec-stepper">
      <button type="button" className="ec-ghost" aria-label="Satu posisi lebih atas" disabled={gap === 0} onClick={() => setGap(gap - 1)}>−</button>
      <p className="ec-gap" aria-live="polite">{positionLabel(gap, count)}</p>
      <button type="button" className="ec-ghost" aria-label="Satu posisi lebih bawah" disabled={gap === count} onClick={() => setGap(gap + 1)}>+</button>
    </div>
    <button type="button" className="ec-button" disabled={busy} onClick={() => onSend(gap)}>Selipkan</button>
  </Sheet>;
}
