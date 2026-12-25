"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./exploding-cat.css";
import { AutoReturnNotice } from "@/components/lobby/auto-return-notice";
import { GameButton } from "@/components/ui/game-ui";
import { CARDS, CARD_TYPES, copiesIn, type Card, type CardType } from "@/games/exploding-cat/cards";
import type { ExplodingCatMove, ExplodingCatView } from "@/games/exploding-cat/contract";
import { charmChoices } from "@/games/exploding-cat/engine/engine";
import { describeEvent } from "@/games/exploding-cat/log";
import { comboOf } from "@/games/exploding-cat/rules";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { useRouter } from "next/navigation";

/**
 * Plain working controller for the Online Room (the designed screen is Fase 4): every move of `ExplodingCatMove`
 * as a text button.
 */

type Payload = ExplodingCatView & { stateVersion: number; serverNow?: number };
interface ApiPayload { data?: Payload; error?: { message?: string; code?: string } }

const POLL_MS = 1500;

export default function ExplodingCatOnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<string[]>([]);
  const [targetId, setTargetId] = useState("");
  const [named, setNamed] = useState("");
  const [discardId, setDiscardId] = useState("");
  const [as, setAs] = useState("");
  const [position, setPosition] = useState(0);
  const versionRef = useRef(0);
  /** Server clock minus this device's clock. */
  const [skew, setSkew] = useState(0);
  const router = useRouter();

  const apply = useCallback((next: Payload) => {
    if (next.stateVersion < versionRef.current) return;
    versionRef.current = next.stateVersion;
    if (next.serverNow !== undefined) setSkew(next.serverNow - Date.now());
    setView(next);
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`);
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) setError(payload.error?.message ?? "Permainan belum dapat dimuat.");
      else apply(payload.data);
    } catch {
      setError("Tidak bisa terhubung ke permainan. Memeriksa ulang...");
    }
  }, [sessionId, apply]);

  useRoomEvents(roomCode, load);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => { window.clearTimeout(first); window.clearInterval(poll); window.clearInterval(tick); };
  }, [load]);

  const send = useCallback(async (move: ExplodingCatMove) => {
    setBusy(true);
    setError(null);
    const expectedVersion = versionRef.current;
    // The same tap on the same state gets the same id, so the server applies it once.
    const action = { ...move, actionId: JSON.stringify([expectedVersion, move]) };
    try {
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion, action }) });
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) {
        if (payload.error?.code !== "version_conflict") setError(payload.error?.message ?? "Aksi belum tersimpan.");
      } else {
        apply(payload.data);
        setSelected([]);
        setTargetId("");
        setNamed("");
        setDiscardId("");
        setAs("");
      }
      void load();
    } catch {
      setError("Aksi belum terkirim. Periksa koneksi, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }, [sessionId, apply, load]);

  if (!view) return <main className="ec-theme ec-game"><p role="status">{error ?? "Memuat permainan..."}</p></main>;

  const table = view.public;
  const { phase, pending } = table;
  const nameOf = (id: string) => view.players.find((player) => player.id === id)?.name ?? "Pemain";
  const mine = view.waitingOnId === view.meId;
  const alive = table.players.find((player) => player.id === view.meId)?.alive ?? false;
  const seconds = table.deadline === null ? 0 : Math.max(0, Math.ceil((table.deadline - now - skew) / 1000));
  const picked = selected.flatMap((id) => view.hand.filter((card) => card.id === id));
  const one = picked.length === 1 ? picked[0]! : null;
  const mimic = one?.type === "gold-charm" && as ? (as as CardType) : undefined;
  const combo = comboOf(picked.map((card) => card.type));
  const choice = { ...(targetId && { targetId }), ...(named && { named: named as CardType }), ...(discardId && { discardId }) };
  const button = (label: string, move: ExplodingCatMove, disabled = false) => <GameButton key={"cardId" in move ? move.cardId : label} variant="primary" disabled={busy || disabled} onClick={() => void send(move)}>{label}</GameButton>;
  const choose = (label: string, value: string, set: (next: string) => void, options: Array<[string, string]>) => <label className="ec-field">{label}
    <select value={value} onChange={(event) => set(event.target.value)}>
      <option value="">-</option>
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
  const card = (item: Card, onClick?: () => void) => <button key={item.id} type="button" className="ec-card" aria-pressed={selected.includes(item.id)} disabled={!onClick} onClick={onClick}>{CARDS[item.type].name}</button>;
  const toggle = (id: string) => setSelected((list) => (list.includes(id) ? list.filter((other) => other !== id) : [...list, id]));
  const choiceFields = <>
    {choose("Sasaran", targetId, setTargetId, table.players.filter((player) => player.alive && player.id !== view.meId).map((player) => [player.id, `${nameOf(player.id)} (${player.handCount})`]))}
    {choose("Kartu yang diminta (kombo 3)", named, setNamed, CARD_TYPES.filter((type) => copiesIn(table.profile, type) > 0 && type !== "bomb" && type !== "burnt-charm").map((type) => [type, CARDS[type].name]))}
    {choose("Dari tumpukan buang (kombo 5)", discardId, setDiscardId, table.discardPile.map((item) => [item.id, CARDS[item.type].name]))}
  </>;

  return <main className="ec-theme ec-game">
    <h1>Exploding Cat</h1>
    <p role="status" aria-live="polite">
      {phase === "game-over" ? `${nameOf(table.winnerId!)} menang!`
        : phase === "pending" ? `Jendela Nope: ${seconds} detik`
          : `${mine ? "Giliranmu" : `Menunggu ${nameOf(view.waitingOnId!)}`} · ${seconds} detik`}
    </p>
    {error && <p className="ec-error" role="alert">{error}</p>}
    <p>Tumpukan: {table.drawPileCount} kartu · Buangan teratas: {table.discardPile.at(-1) ? CARDS[table.discardPile.at(-1)!.type].name : "kosong"} · Sisa giliran: {table.turnsOwed}</p>
    <ul className="ec-players">{table.players.map((player) => <li key={player.id}>
      {nameOf(player.id)}{player.id === view.meId ? " (kamu)" : ""}: {player.alive ? `${player.handCount} kartu` : "gugur"}
    </li>)}</ul>
    {table.revealed.length > 0 && <p>Diperlihatkan ke semua: {table.revealed.map((item) => CARDS[item.type].name).join(", ")}</p>}
    {view.peek && phase !== "alter" && <p>Intipanmu (atas dulu): {view.peek.map((item) => CARDS[item.type].name).join(", ")}</p>}

    {phase === "pending" && pending && <section className="ec-panel">
      <p>{nameOf(pending.actorId)} memainkan {pending.type ? CARDS[pending.type].name : "kombo"}{pending.targetId ? ` ke ${nameOf(pending.targetId)}` : ""}{pending.nopes % 2 === 1 ? " (sedang dibatalkan)" : ""}.</p>
      {alive && (pending.lastNoperId ?? pending.actorId) !== view.meId && view.hand.filter((item) => item.type === "nope").slice(0, 1)
        .map((item) => button("Nope!", { type: "nope", cardId: item.id, playId: pending.id, nopes: pending.nopes }))}
    </section>}

    {mine && phase === "turn" && <section className="ec-panel">
      {button("Tarik kartu", { type: "draw" })}
      {one?.type === "gold-charm" && choose("Jimat Emas sebagai", as, setAs, charmChoices(table.profile).map((type) => [type, CARDS[type].name]))}
      {picked.length > 0 && choiceFields}
      {one && button("Mainkan kartu", { type: "play", cardId: one.id, ...choice, ...(mimic && { as: mimic }) }, CARDS[one.type].timing !== "turn" && !mimic)}
      {combo && button("Mainkan kombo", { type: "combo", cardIds: picked.map((item) => item.id), ...choice })}
    </section>}

    {mine && phase === "target" && <section className="ec-panel">{choiceFields}{button("Kirim pilihan", { type: "choose-target", ...choice })}</section>}

    {mine && phase === "favor" && <section className="ec-panel"><p>Pilih satu kartu untuk {nameOf(pending!.actorId)}.</p>
      {one && button("Berikan kartu", { type: "give", cardId: one.id })}</section>}

    {mine && phase === "alter" && view.peek && <section className="ec-panel">
      <p>Ketuk kartu sesuai urutan baru (yang pertama jadi teratas).</p>
      <div className="ec-hand">{view.peek.map((item) => card(item, () => toggle(item.id)))}</div>
      <p>Urutan: {selected.map((id) => CARDS[view.peek!.find((item) => item.id === id)?.type ?? "nope"].name).join(", ") || "-"}</p>
      {button("Simpan urutan", { type: "reorder", cardIds: selected }, selected.length !== view.peek.length)}
    </section>}

    {mine && phase === "heck" && view.held && <section className="ec-panel"><p>Kartu dari dasar: {CARDS[view.held.type].name}</p>
      {button("Simpan", { type: "place-held", choice: "keep" })}{button("Taruh di atas", { type: "place-held", choice: "top" })}</section>}

    {mine && phase === "duel-place" && <section className="ec-panel"><p>Jimat mana yang kamu letakkan di depanmu?</p>
      {button("Jimat Emas", { type: "place-charms", keep: "gold-charm" })}{button("Jimat Gosong", { type: "place-charms", keep: "burnt-charm" })}</section>}

    {view.duelKeep && <p>Di depanmu: {CARDS[view.duelKeep].name}. Menunggu lawan menukar atau tidak.</p>}
    {mine && phase === "duel-swap" && <section className="ec-panel"><p>Jimat tertutup: tukar dengan milik lawan?</p>
      {button("Tukar", { type: "answer-duel", swap: true })}{button("Biarkan", { type: "answer-duel", swap: false })}</section>}

    {mine && phase === "defuse" && <section className="ec-panel">
      <p>{table.danger?.source === "bomb" ? "Kamu menarik Exploding Cat!" : "Kamu memegang Jimat Gosong!"}</p>
      {view.hand.filter((item) => item.type === "defuse" || item.type === "gold-charm").map((item) => button(`Pakai ${CARDS[item.type].name}`, { type: "defuse", cardId: item.id }))}
      {button("Menyerah", { type: "give-up" })}
    </section>}

    {mine && phase === "reinsert" && <section className="ec-panel">
      <label className="ec-field">Selipkan di celah (0 = teratas, {table.drawPileCount} = terbawah)
        <input type="number" min={0} max={table.drawPileCount} value={position} onChange={(event) => setPosition(Number(event.target.value))} />
      </label>
      {button("Selipkan", { type: "reinsert", position })}
    </section>}

    {phase === "game-over" && <AutoReturnNotice onReturn={() => router.push(`/room/${roomCode}`)} />}

    <h2>Kartumu ({view.hand.length})</h2>
    <div className="ec-hand">{view.hand.map((item) => card(item, () => toggle(item.id)))}</div>
    {one && <p>{CARDS[one.type].description}</p>}

    <h2>Log</h2>
    <ol className="ec-log" reversed>{[...table.log].reverse().map((event) => <li key={event.seq}>{describeEvent(event, nameOf)}</li>)}</ol>
  </main>;
}
