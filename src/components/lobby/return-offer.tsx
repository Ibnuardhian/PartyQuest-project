"use client";

import "./return-offer.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Asks a player who dropped out of a round whether to go back to that room. It checks when a page opens and when the
 * phone comes back (screen on, network up). TV screens are never asked.
 */
export function ReturnOffer() {
  const pathname = usePathname();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const skip = /^\/(dev|tv-link)\b|\/tv(\/|$)/.test(pathname);

  const check = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const response = await fetch("/api/return-offer", { cache: "no-store" });
      const payload = await response.json() as { data?: { code: string | null } };
      if (response.ok) setCode(payload.data?.code ?? null);
    } catch { /* offline: the next wake-up asks again */ }
  }, []);

  useEffect(() => {
    if (skip) return;
    const run = () => void check();
    run();
    document.addEventListener("visibilitychange", run);
    window.addEventListener("online", run);
    return () => {
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("online", run);
    };
  }, [check, skip, pathname]);

  const open = Boolean(code) && !skip;
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const send = (accept: boolean) => fetch("/api/return-offer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accept, code }) });

  // "Tidak" closes at once: the question must never hold the screen because the answer could not be saved.
  function decline() {
    setError("");
    setCode(null);
    void send(false).catch(() => { /* offline: the next wake-up asks again */ });
  }

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const response = await send(true);
      const payload = await response.json() as { data?: { code: string }; error?: { message?: string } };
      if (!response.ok || !payload.data) { setError(payload.error?.message ?? "Belum dapat kembali ke room."); return; }
      // A full load, so the lobby starts from the restored seat even when this page is that room already.
      window.location.assign(`/room/${payload.data.code}`);
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;
  return <dialog ref={dialog} className="ro" aria-labelledby="ro-title" onCancel={(event) => { event.preventDefault(); setCode(null); }}>
    <h2 id="ro-title" className="ro-title">Kembali ke Room {code}?</h2>
    <p className="ro-text">Kamu terputus saat permainan berjalan dan bot menggantikanmu. Room ini sudah bisa kamu masuki lagi.</p>
    {error && <p className="ro-error" role="alert">{error}</p>}
    <button type="button" className="ro-button" disabled={busy} onClick={() => void accept()}>Kembali ke room</button>
    <button type="button" className="ro-button is-quiet" onClick={decline}>Tidak</button>
  </dialog>;
}
