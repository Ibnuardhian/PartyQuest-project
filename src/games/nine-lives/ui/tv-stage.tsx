"use client";

import "./nine-lives.css";
import { useCallback, useEffect, useState } from "react";
import { QrCode } from "@/components/site/qr-code";
import { EffectToast } from "@/games/nine-lives/ui/effect-toast";
import type { NineLivesTvView } from "@/games/nine-lives/server/online";
import { useServerNow } from "@/games/nine-lives/ui/clock";
import { RulesSheet } from "@/games/nine-lives/ui/rules-sheet";
import { TableBoard } from "@/games/nine-lives/ui/table-board";

interface TvData {
  room: { code: string; status: string; gameKey: string };
  members: Array<{ name: string; online: boolean; ready: boolean }>;
  session: { sessionId: string; stateVersion: number; status: string; view: NineLivesTvView } | null;
  serverNow: number;
}

/**
 * Shared screen (docs/03 §2, Mode Ketegangan): the public table only. Before a round it shows the join QR and who is
 * in; during a round the total meter, piles, and player pods. Reads `/api/rooms/<code>/tv` (the dev bench answers it too).
 */
export default function NineLivesTvStage({ code }: { code: string }) {
  const [data, setData] = useState<TvData | null>(null);
  const [receivedAt, setReceivedAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [rules, setRules] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/rooms/${code}/tv`, { cache: "no-store" });
      const payload = await response.json() as { data?: TvData; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Data TV belum dapat dimuat."); return; }
      setData(payload.data);
      setReceivedAt(Date.now());
      setError("");
    } catch {
      setError("Koneksi terputus, mencoba lagi…");
    }
  }, [code]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), 1500);
    return () => { window.clearTimeout(first); window.clearInterval(poll); };
  }, [load]);

  const now = useServerNow(data?.serverNow ?? null, receivedAt);
  const pub = data?.session?.view.public ?? null;

  return <main className="nine-lives-theme nl-tv">
    <header className="nl-tv-head">
      <span className="nl-tv-room">ROOM {code}</span>
      <span className="nl-tv-title">NINE LIVES <small>• EDISI INDONESIA</small></span>
      <button type="button" className="nl-chip-button" onClick={() => setRules(true)}>? Aturan</button>
    </header>
    {pub && <EffectToast pub={pub} viewerId={null} />}
    {pub ? <TableBoard pub={pub} now={now} variant="tv" /> : <section className="nl-tv-lobby">
      <div className="nl-tv-qr"><QrCode path={`/room/${code}`} label="Pindai untuk bergabung" /></div>
      <div>
        <p className="nl-tv-pill">NINE LIVES • EDISI INDONESIA</p>
        <strong className="nl-tv-code">{code}</strong>
        <p className="nl-muted">Scan QR pakai kamera HP untuk ambil 4 kartumu.</p>
        <ul className="nl-tv-members">{(data?.members ?? []).map((member, index) => <li key={`${member.name}-${index}`}>{member.name}{member.ready ? " ✓" : ""}</li>)}</ul>
      </div>
    </section>}
    {error && <p className="nl-error" role="alert">{error}</p>}
    {rules && <RulesSheet onClose={() => setRules(false)} />}
  </main>;
}
