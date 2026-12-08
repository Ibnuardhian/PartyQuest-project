"use client";

import "./tv-pair.css";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "@/components/site/qr-code";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";
import { FilledInput, GameButton, GameCard, GameCardHeading, GameCardSection, GameField } from "@/components/ui/game-ui";
import { cleanPairingCode, cleanRoomCode, formatLinkCode, PAIR_CODE_LENGTH } from "@/components/tv/pair-codes";

interface TvPairScreenProps {
  /** Game key: the header icon, and which game's rooms may claim this TV. */
  gameKey: string;
  /** The game's theme class on <main>. */
  themeClass: string;
  /** What this game's TV shows (and keeps hidden). */
  description: string;
  /** The game's TV route; the paired screen opens at `${tvPath}/<room code>`. */
  tvPath: string;
  footerLeft: string;
  footerRight: string;
}

/** How often a waiting TV asks whether the host has claimed its code. */
const POLL_MS = 2000;

/**
 * Pairing screen for a shared TV. By default the TV types nothing: it shows a code and a QR code, the host claims it
 * from the phone, and the TV opens the room by itself (device-code pairing). Typing the host's codes is the fallback.
 */
export function TvPairScreen({ gameKey, themeClass, description, tvPath, footerLeft, footerRight }: TvPairScreenProps) {
  const [manual, setManual] = useState(false);
  return <main className={`page-shell ${themeClass}`}>
    <SiteHeader icon={gameKey}><span className="topbar-note">Layar TV</span></SiteHeader>
    <section className="tvp-page">
      <GameCard aria-labelledby="tvp-title" className={`tvp-card${manual ? "" : " tvp-card-wide"}`}>
        <GameCardSection>
          <GameCardHeading kicker="LAYAR TV" title="Hubungkan TV" id="tvp-title" description={description} />
          {manual ? <ManualPairForm tvPath={tvPath} onBack={() => setManual(false)} /> : <CodeWait gameKey={gameKey} tvPath={tvPath} onManual={() => setManual(true)} />}
        </GameCardSection>
      </GameCard>
    </section>
    <SiteFooter left={footerLeft} right={footerRight} />
  </main>;
}

/** Shows this TV's code and QR code, and polls until the host claims it. A code that runs out is replaced by itself. */
function CodeWait({ gameKey, tvPath, onManual }: { gameKey: string; tvPath: string; onManual: () => void }) {
  const router = useRouter();
  const [link, setLink] = useState<{ code: string; secret: string; expiresAt: number } | null>(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const renew = () => { setLink(null); setRound((value) => value + 1); };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/tv/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gameKey }) });
        const payload = await response.json() as { data?: { code: string; minutes: number; secret: string }; error?: { message?: string } };
        if (cancelled) return;
        if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Kode TV belum dapat dibuat."); return; }
        setError("");
        setLink({ code: payload.data.code, secret: payload.data.secret, expiresAt: Date.now() + payload.data.minutes * 60_000 });
      } catch {
        if (!cancelled) setError("TV belum tersambung ke internet.");
      }
    })();
    return () => { cancelled = true; };
  }, [gameKey, round]);

  useEffect(() => {
    if (!link) return;
    let stopped = false;
    let inFlight = false;
    const expire = () => { stopped = true; setLink(null); setRound((value) => value + 1); };
    const tick = async () => {
      if (stopped || inFlight || document.hidden) return;
      if (Date.now() >= link.expiresAt) { expire(); return; }
      inFlight = true;
      try {
        // The secret travels with the code it belongs to, so a second, overlapping request cannot mix them up.
        const response = await fetch("/api/tv/link/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: link.secret }) });
        const payload = await response.json() as { data?: { status: string; roomCode?: string } };
        if (stopped) return;
        if (payload.data?.status === "paired" && payload.data.roomCode) {
          stopped = true;
          router.push(`${tvPath}/${payload.data.roomCode}`);
        } else if (payload.data?.status === "expired") {
          expire();
        }
      } catch {
        // A dropped request is retried on the next tick.
      } finally {
        inFlight = false;
      }
    };
    const timer = window.setInterval(() => void tick(), POLL_MS);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [link, router, tvPath]);

  return <div className="tvp-wait">
    {error ? <div className="tvp-wait-main">
      <p className="tvp-error" role="alert">{error}</p>
      <GameButton variant="primary" onClick={renew}>Coba lagi</GameButton>
    </div> : <div className="tvp-wait-grid">
      <div className="tvp-wait-main">
        <span className="tvp-label">Kode TV</span>
        <strong className="tvp-big" aria-label={link ? link.code.split("").join(" ") : undefined}>{link ? formatLinkCode(link.code) : "··· ···"}</strong>
        <ol className="tvp-steps">
          <li>Di HP host, pindai kode QR ini.</li>
          <li>Atau di lobi room, pilih <b>Hubungkan layar TV</b> lalu ketik kode ini.</li>
        </ol>
        <p className="tvp-status" role="status">{link ? "Menunggu HP host. TV terbuka sendiri setelah terhubung." : "Membuat kode…"}</p>
      </div>
      {link && <QrCode path={`/tv-link/${link.code}`} label="Pindai dengan HP host" className="tvp-qr" />}
    </div>}
    <div className="tvp-alt">
      <GameButton onClick={onManual}>Ketik kode dari HP host</GameButton>
      <p className="tvp-keys">Kode berganti sendiri setelah 10 menit.</p>
    </div>
  </div>;
}

/**
 * Fallback: the TV types the room code and the host's 6-digit code. Built for a remote or a keyboard: the room field
 * is focused on load, a full code moves on by itself, the last digit connects, and Up/Down move like Tab.
 */
function ManualPairForm({ tvPath, onBack }: { tvPath: string; onBack: () => void }) {
  const router = useRouter();
  const roomInput = useRef<HTMLInputElement>(null);
  const pairInput = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [roomCode, setRoomCode] = useState("");
  const [pairingCode, setPairingCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { roomInput.current?.focus(); }, []);

  async function connect(room: string, pairing: string) {
    if (busy || room.length !== PAIR_CODE_LENGTH || pairing.length !== PAIR_CODE_LENGTH) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${room}/tv/pair`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pairingCode: pairing }) });
      const payload = await response.json() as { error?: { code?: string; message?: string } };
      if (response.ok) { router.push(`${tvPath}/${room}`); return; }
      setError(payload.error?.message ?? "TV belum dapat dihubungkan.");
      if (payload.error?.code === "room_not_found") {
        // The room code is the wrong one: keep the TV code and send the remote back to the room field.
        roomInput.current?.focus();
        roomInput.current?.select();
      } else {
        // A wrong or expired TV code: clear it and wait for the new one from the host.
        setPairingCode("");
        pairInput.current?.focus();
      }
    } catch {
      setError("TV belum dapat dihubungkan. Periksa koneksi internet TV.");
      pairInput.current?.focus();
    }
    setBusy(false);
  }

  function changeRoom(value: string) {
    const next = cleanRoomCode(value);
    setRoomCode(next);
    setError("");
    if (next.length === PAIR_CODE_LENGTH) pairInput.current?.focus();
  }

  function changePairing(value: string) {
    const next = cleanPairingCode(value);
    setPairingCode(next);
    setError("");
    if (next.length === PAIR_CODE_LENGTH) {
      if (roomCode.length === PAIR_CODE_LENGTH) void connect(roomCode, next);
      else roomInput.current?.focus();
    }
  }

  /** D-pad and arrow keys: Up/Down step through room code, TV code, and the button. Left/Right stay in the text. */
  function moveFocus(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const order = [roomInput.current, pairInput.current, button.current].filter((node): node is HTMLInputElement | HTMLButtonElement => Boolean(node) && !node?.disabled);
    const at = order.indexOf(document.activeElement as HTMLInputElement | HTMLButtonElement);
    if (at < 0) return;
    const next = order[at + (event.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void connect(roomCode, pairingCode);
  }

  return <form className="tvp-form" onSubmit={submit} onKeyDown={moveFocus}>
    <ol className="tvp-steps">
      <li>Di HP host, buka lobi room, pilih <b>Hubungkan layar TV</b>, lalu <b>Buat kode untuk diketik di TV</b>.</li>
      <li>Ketik kode room dan kode TV yang muncul di HP itu.</li>
    </ol>
    <GameField label="Kode room" htmlFor="tvp-room">
      <FilledInput ref={roomInput} id="tvp-room" code className="tvp-code" maxLength={PAIR_CODE_LENGTH} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next" value={roomCode} onChange={(event) => changeRoom(event.target.value)} placeholder="ABC234" aria-describedby="tvp-keys" />
    </GameField>
    <GameField label="Kode TV (6 angka)" htmlFor="tvp-pair">
      <FilledInput ref={pairInput} id="tvp-pair" code className="tvp-code" inputMode="numeric" maxLength={PAIR_CODE_LENGTH} autoComplete="one-time-code" enterKeyHint="go" value={pairingCode} onChange={(event) => changePairing(event.target.value)} placeholder="123456" aria-describedby="tvp-keys" />
    </GameField>
    {error && <p className="tvp-error" role="alert">{error}</p>}
    <GameButton ref={button} variant="primary" wide className="tvp-connect" disabled={busy || roomCode.length !== PAIR_CODE_LENGTH || pairingCode.length !== PAIR_CODE_LENGTH}>{busy ? "Menghubungkan…" : "Hubungkan"}</GameButton>
    <p className="tvp-keys" id="tvp-keys">Kotak berikutnya terpilih sendiri setelah 6 karakter, dan TV langsung terhubung setelah angka terakhir. Pakai Tab atau panah atas/bawah untuk pindah kotak.</p>
    <GameButton type="button" onClick={onBack}>Kembali ke kode TV</GameButton>
  </form>;
}
