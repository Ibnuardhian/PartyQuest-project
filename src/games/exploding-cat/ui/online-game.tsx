"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import "./exploding-cat.css";
import { useRouter } from "next/navigation";
import { AutoReturnNotice } from "@/components/lobby/auto-return-notice";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { CARDS, type Card, type CardType } from "../cards";
import { mayTargetSelf } from "../rules";
import type { ExplodingCatMove, ExplodingCatView } from "../contract";
import { charmChoices, type Choice } from "../engine/engine";
import { describeEvent } from "../log";
import { CardFace, CardIcon } from "./card";
import { DuelPlace, DuelSlots, DuelReveal, type Duel } from "./duel";
import { draftOf, gestureKey, groupCards, isDoubleTap, mergeHand, moveItem, moveOf, onePerType, partnersOf, playSet, requestable, shownGroup, sortHand, type Draft, type Tap } from "./draft";
import { FutureSheet } from "./future";
import { Hand } from "./hand";
import { announces, comboLabel, defuseCards, drawRisk, describePending, forgetsPeek, lostNotice, nopeLine, receivedNotice, topSheet } from "./screen";
import { ReinsertSheet } from "./reinsert";
import { QUICK_RULES, RULE_SECTIONS } from "./rules-text";
import { isMuted, playSound, setMuted, unlockAudio } from "./sfx";
import { Countdown, Sheet } from "./sheet";
import { AttackFire, CardBacks, RiskGauge, TurnArrow } from "./table-bits";

type Payload = ExplodingCatView & { stateVersion: number; serverNow?: number };
interface ApiPayload { data?: Payload; error?: { message?: string; code?: string } }

const POLL_MS = 1500;
const RECEIVED_MS = 4000;
/** As long as the reveal animation and its caption need. */
const REVEAL_MS = 4500;

export default function ExplodingCatOnlineGame({ roomCode, sessionId }: { roomCode: string; sessionId: string }) {
  const [view, setView] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** A failed poll; separate from a refused move, and gone with the next good one. */
  const [offline, setOffline] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  /** Server clock minus this device's clock. */
  const [skew, setSkew] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [choice, setChoice] = useState<Choice>({});
  const [mimic, setMimic] = useState<CardType | null>(null);
  const [sorted, setSorted] = useState(false);
  // Undefined until the player taps a heading (see shownGroup).
  const [openGroup, setOpenGroup] = useState<string | null | undefined>(undefined);
  const [picker, setPicker] = useState<{ key: string; open: boolean } | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [handHidden, setHandHidden] = useState(false);
  const [tappedId, setTappedId] = useState<string | null>(null);
  /** The card that just arrived, or the one just taken away. */
  const [got, setGot] = useState<NonNullable<ExplodingCatView["received"]> | null>(null);
  const [lost, setLost] = useState<NonNullable<ExplodingCatView["lost"]> | null>(null);
  const [reveal, setReveal] = useState<Duel | null>(null);
  /** The last loss and Armageddon seen; undefined until the first view. */
  const lostRef = useRef<string | null | undefined>(undefined);
  const duelRef = useRef<string | null | undefined>(undefined);
  const orderRef = useRef<string[] | null>(null);
  /** The last receipt seen; undefined until the first view. */
  const gotRef = useRef<string | null | undefined>(undefined);
  const pendingRef = useRef<ExplodingCatView["public"]["pending"]>(null);
  const lastTap = useRef<Tap | null>(null);
  const [seenPeek, setSeenPeek] = useState("");
  const [panel, setPanel] = useState<"log" | "rules" | null>(null);
  const [muted, setMutedState] = useState(isMuted);
  const versionRef = useRef(0);
  /** Phase and whose decision it is, to drop choices that belonged to an earlier one. */
  const sceneRef = useRef("");
  const heardRef = useRef<{ seq: number; mine: boolean } | null>(null);
  const router = useRouter();

  const apply = useCallback((next: Payload) => {
    if (next.stateVersion < versionRef.current) return;
    if (next.stateVersion > versionRef.current) setError(null);
    versionRef.current = next.stateVersion;
    const scene = `${next.public.phase}:${next.waitingOnId}`;
    if (scene !== sceneRef.current) {
      sceneRef.current = scene;
      setChoice({});
      setMimic(null);
      setPicker(null);
      setOpenGroup(undefined);
      // Cards picked in advance stay picked, except where one tap now means "give this away".
      if (next.public.phase === "favor" && next.waitingOnId === next.meId) setSelected([]);
    }
    // Display order and "already shown" live in this tab, so a poll or a reload changes neither.
    const store = `${sessionId}:${next.meId}`;
    orderRef.current = mergeHand(orderRef.current ?? storedOrder(store), next.hand.map((card) => card.id), Math.random);
    keepOrder(store, orderRef.current);
    setOrder(orderRef.current);
    const receipt = next.received;
    const key = receipt && `${receipt.seq}:${receipt.card.id}`;
    // The two notices share one spot, so the newer one replaces the other.
    const lostKey = next.lost ? `${next.lost.seq}` : null;
    const newReceipt = announces(gotRef.current, key);
    if (announces(lostRef.current, lostKey) && (!newReceipt || next.lost!.seq > receipt!.seq)) {
      setLost(next.lost);
      setGot(null);
    } else if (newReceipt) {
      setGot(receipt);
      setLost(null);
    }
    gotRef.current = key ?? gotRef.current ?? null;
    lostRef.current = lostKey ?? lostRef.current ?? null;
    const duelSeq = next.public.log.findLast((event) => event.kind === "duel")?.seq;
    const duelKey = duelSeq === undefined ? null : `${duelSeq}`;
    if (announces(duelRef.current, duelKey)) setReveal(next.public.lastDuel);
    duelRef.current = duelKey ?? duelRef.current ?? null;
    if (forgetsPeek(pendingRef.current, next)) setSeenPeek("");
    // Cards you are rearranging are already seen, so an Alter that times out does not reopen them as a peek.
    if (next.public.phase === "alter" && next.waitingOnId === next.meId && next.peek) setSeenPeek(next.peek.map((card) => card.id).sort().join());
    pendingRef.current = next.public.pending;
    if (next.serverNow !== undefined) setSkew(next.serverNow - Date.now());
    setView(next);
  }, [sessionId]);

  useEffect(() => {
    if (!got) return;
    const timer = window.setTimeout(() => setGot(null), RECEIVED_MS);
    return () => window.clearTimeout(timer);
  }, [got]);

  useEffect(() => {
    if (!lost) return;
    const timer = window.setTimeout(() => setLost(null), RECEIVED_MS);
    return () => window.clearTimeout(timer);
  }, [lost]);

  useEffect(() => {
    if (!reveal) return;
    const timer = window.setTimeout(() => setReveal(null), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [reveal]);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/sessions/${sessionId}/view`);
      const payload = (await response.json()) as ApiPayload;
      if (!response.ok || !payload.data) setOffline(payload.error?.message ?? "Permainan belum dapat dimuat.");
      else {
        setOffline(null);
        apply(payload.data);
      }
    } catch {
      setOffline("Tidak bisa terhubung ke permainan. Memeriksa ulang...");
    }
  }, [sessionId, apply]);

  useRoomEvents(roomCode, load);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const poll = window.setInterval(() => void load(), POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    window.addEventListener("pointerdown", unlockAudio);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", unlockAudio);
    };
  }, [load]);

  // One sound per new public event, and one when the turn becomes yours. Nothing on the first view (a reload).
  useEffect(() => {
    if (!view) return;
    const seq = view.public.log.at(-1)?.seq ?? 0;
    const before = heardRef.current;
    // A Nope window is nobody's turn: keep what it was, or the turn would "return" after every card played.
    const mine = view.public.phase === "pending" ? (before?.mine ?? false) : view.waitingOnId === view.meId;
    heardRef.current = { seq, mine };
    if (!before) return;
    const fresh = view.public.log.filter((event) => event.seq > before.seq).map((event) => event.kind);
    const sound = fresh.includes("win") ? "win" : fresh.includes("bomb") || fresh.includes("imploding") || fresh.includes("imploded") ? "bomb" : fresh.includes("nope") ? "nope" : fresh.includes("defuse") ? "safe"
      : fresh.includes("play") ? "play" : fresh.includes("draw") ? "draw" : null;
    if (sound) playSound(sound);
    if (mine && !before.mine) {
      playSound("turn");
      navigator.vibrate?.(60);
    }
  }, [view]);

  // Ask again the moment a deadline passes, so expiry does not wait for the next poll.
  const deadline = view?.public.deadline ?? null;
  useEffect(() => {
    if (deadline === null) return;
    const due = window.setTimeout(() => void load(), Math.max(0, deadline - skew - Date.now()) + 100);
    return () => window.clearTimeout(due);
  }, [deadline, skew, load]);

  const clear = useCallback(() => {
    setSelected([]);
    setChoice({});
    setMimic(null);
    setPicker(null);
    setOpenGroup(undefined);
    setError(null);
  }, []);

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
        clear();
      }
      void load();
    } catch {
      setError("Aksi belum terkirim. Periksa koneksi, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }, [sessionId, apply, load, clear]);

  if (!view) return <main className="ec-theme ec-game"><p role="status">{offline ?? "Memuat permainan..."}</p></main>;

  const table = view.public;
  const { phase, pending } = table;
  const nameOf = (id: string) => (id === view.meId ? "Kamu" : view.players.find((player) => player.id === id)?.name ?? "Pemain");
  const mine = view.waitingOnId === view.meId;
  const me = table.players.find((player) => player.id === view.meId);
  const remaining = table.deadline === null ? 0 : table.deadline - now - skew;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const bar = table.deadline === null ? null : <Countdown key={table.deadline} milliseconds={remaining} />;
  // Cards that left the hand drop out of the selection by themselves.
  const picked = selected.flatMap((id) => view.hand.filter((card) => card.id === id));
  const myTurn = mine && phase === "turn";
  const draft = myTurn ? draftOf(picked, mimic) : null;
  // A play waiting in phase "target" asks for the same choices.
  const staged = mine && phase === "target" ? view.staged : null;
  const needs: (keyof Choice)[] = staged ? (staged.combo === "five" ? ["discardId"] : staged.combo === "triple" ? ["targetId", "named"] : ["targetId"]) : draft?.needs ?? [];
  const needsFromTarget = staged?.combo ? true : draft?.combo ? true : (staged?.type ?? draft?.type) === "favor";
  const selfTarget = mayTargetSelf(staged?.type ?? draft?.type, table.profile);
  const targetable = (playerId: string) => {
    const player = table.players.find((other) => other.id === playerId);
    return !!player && needs.includes("targetId") && player.alive && (selfTarget || playerId !== view.meId) && (!needsFromTarget || player.handCount > 0);
  };
  // A chosen player who has since dropped out or run out of cards no longer counts.
  const targetId = choice.targetId && targetable(choice.targetId) ? choice.targetId : undefined;
  const chosen: Choice = { ...choice, targetId };
  const blockedReason = (next: Draft | null) => (next?.type === "armageddon" && table.playmat.length < 2 ? "Armageddon butuh Godcat dan Devilcat di alas."
    : next?.combo === "five" && table.discardPile.length === 0 ? "Tumpukan buang masih kosong." : null);
  const blocked = blockedReason(draft);
  const move = draft && !blocked ? moveOf(draft, picked, chosen) : null;
  const toggle = (card: Card) => {
    playSound("tap");
    setError(null);
    setOpenGroup(undefined);
    setChoice({});
    setMimic(null);
    setSelected((list) => (phase === "favor" ? (list.includes(card.id) ? [] : [card.id]) : list.includes(card.id) ? list.filter((id) => id !== card.id) : [...list, card.id]));
  };

  // While giving a Favor one tap means "give this away", so nothing is suggested.
  const partners = phase === "favor" && mine ? new Set<string>() : partnersOf(picked, view.hand);
  const nope = view.hand.find((card) => card.type === "nope");
  const nopeKey = pending ? `${pending.id}.${pending.nopes}` : "";
  const canNope = phase === "pending" && !!pending && !!me?.alive && !!nope && (pending.lastNoperId ?? pending.actorId) !== view.meId;
  const ordered = order.flatMap((id) => view.hand.filter((card) => card.id === id));
  const shownHand = sorted ? sortHand(ordered) : ordered;
  const giving = mine && phase === "favor";
  // A Favor is answered from the hand, so it cannot stay hidden then.
  const hidden = handHidden && !giving;

  const notice = got && receivedNotice(got, hidden, nameOf);
  const taken = lost && lostNotice(lost, hidden, nameOf);
  // Who the face-down cards of a steal belong to, and the two seats of an Armageddon.
  const stealFrom = phase === "pick" ? table.players.find((player) => player.id === pending?.targetId) : undefined;
  const duelists = (phase === "duel-place" || phase === "duel-swap") && pending?.targetId ? [pending.actorId, pending.targetId] as const : null;
  const duelSlots = duelists && <DuelSlots motion={phase === "duel-place" ? "wait" : "deal"} slots={[
    { name: nameOf(duelists[0]), face: view.duelKeep },
    { name: nameOf(duelists[1]), face: null },
  ]} />;
  const out = table.players.filter((player) => !player.alive);

  const cardsOf = (ids: string[]) => ids.flatMap((id) => view.hand.filter((card) => card.id === id));
  /** What lifting this card onto the table would do, in words; `ok` when it does something. */
  const dropHint = (cardId: string): { ok: boolean; text: string } => {
    const card = view.hand.find((other) => other.id === cardId);
    if (!card) return { ok: false, text: "" };
    if (giving) return { ok: true, text: `Lepas untuk memberi ke ${nameOf(pending!.actorId)}` };
    if (phase === "pending") return canNope && card.type === "nope" ? { ok: true, text: "Lepas untuk memainkan Nope" } : { ok: false, text: "Hanya Nope yang bisa dimainkan sekarang" };
    if (staged) return { ok: true, text: "Lepas untuk memilih sasaran" };
    if (!myTurn) return { ok: false, text: "Tunggu giliranmu" };
    const cards = cardsOf(playSet(view.hand, selected, cardId));
    const next = draftOf(cards, null);
    if (!next) return { ok: false, text: "Kartu ini tidak bisa dimainkan sendiri" };
    const reason = blockedReason(next);
    if (reason) return { ok: false, text: reason };
    if (next.needs.length > 0 || next.needsMimic) return { ok: true, text: "Lepas untuk memilih" };
    return { ok: true, text: `Lepas untuk memainkan ${cards.length > 1 ? comboLabel(next.combo!) : CARDS[card.type].name}` };
  };

  const moment = gestureKey(view);

  /** A drag onto the table or a double tap. A choice still missing opens the modal; anything else is sent at once. */
  const play = (cardId: string, before: string[]) => {
    const card = view.hand.find((other) => other.id === cardId);
    if (!card || busy) return;
    setError(null);
    if (giving) return void send({ type: "give", cardId });
    if (phase === "pending") {
      if (canNope && card.type === "nope") void send({ type: "nope", cardId, playId: pending!.id, nopes: pending!.nopes });
      return;
    }
    if (staged) return setPicker({ key: pickKey, open: true });
    const ids = playSet(view.hand, before, cardId);
    setSelected(ids);
    if (!myTurn) return;
    const next = draftOf(cardsOf(ids), null);
    if (!next || blockedReason(next)) return;
    setChoice({});
    setMimic(null);
    setOpenGroup(undefined);
    if (next.needs.length > 0 || next.needsMimic) setPicker({ key: ids.join(), open: true });
    else {
      const request = moveOf(next, cardsOf(ids), {});
      if (request) void send(request);
    }
  };

  const tap = (cardId: string, x: number, y: number) => {
    const next = { id: cardId, at: Date.now(), x, y, moment };
    const last = lastTap.current;
    if (isDoubleTap(last, next)) {
      lastTap.current = null;
      setTappedId(last!.id);
      return play(last!.id, last!.before);
    }
    const card = view.hand.find((other) => other.id === cardId);
    if (!card) return;
    lastTap.current = { ...next, before: selected };
    setTappedId(cardId);
    toggle(card);
  };

  // Sorted: reordering the same cards is not a new peek.
  const peekIds = view.peek?.map((card) => card.id).sort().join() ?? "";
  const peekKey = phase === "alter" ? "" : peekIds;
  const playedLine = describePending(table, nameOf);
  const sheet = topSheet({ phase, mine, nope: canNope, peek: peekKey !== "" && seenPeek !== peekKey, panel: panel !== null });
  const danger = drawRisk(table);
  const imploding = table.danger?.source === "bomb" && table.danger.bomb.type === "imploding";
  const top = table.discardPile.at(-1);

  const status = phase === "game-over" ? `${nameOf(table.winnerId!)} menang!`
    : phase === "pending" ? (pending!.nopes % 2 === 1 ? "Aksi sedang dibatalkan" : "Jendela Nope")
      : mine ? (phase === "turn" ? "Giliranmu" : "Keputusanmu")
        : phase === "reinsert" && imploding ? `${nameOf(view.waitingOnId!)} sedang menyelipkan ${CARDS.imploding.name}`
        : phase === "defuse" || phase === "reinsert" ? `${nameOf(view.waitingOnId!)} sedang menjinakkan Exploding Cat`
          : `Menunggu ${nameOf(view.waitingOnId!)}`;

  const chips = <T extends string>(label: string, options: ReadonlyArray<[T, string]>, value: T | undefined | null, pick: (next: T) => void) => <div className="ec-chips" role="group" aria-label={label}>
    <span className="ec-chips-label">{label}</span>
    {options.map(([key, text]) => <button key={key} type="button" className="ec-chip" aria-pressed={value === key} onClick={() => pick(key)}>{text}</button>)}
  </div>;
  // Card names under their kind, one kind open at a time so the modal stays short; a closed one still says what is picked.
  const grouped = (label: string, items: { type: CardType; key: string }[], value: string | undefined, pick: (key: string) => void) => {
    const groups = groupCards(items);
    const shown = shownGroup(groups.map(([name]) => name), openGroup);
    return <div className="ec-groups" role="group" aria-label={label}>
      <p className="ec-groups-label">{label}</p>
      {groups.map(([name, list]) => {
        const picked = list.find((item) => item.key === value);
        return <div key={name} className="ec-group">
          <button type="button" className="ec-group-head" aria-expanded={shown === name} onClick={() => setOpenGroup(shown === name ? null : name)}>
            <span>{name}{picked && <b>: {CARDS[picked.type].name}</b>}</span>
            <span aria-hidden="true">{shown === name ? "\u25b4" : "\u25be"}</span>
          </button>
          {shown === name && <div className="ec-chips">{list.map((item) => <button key={item.key} type="button" className="ec-chip" aria-pressed={value === item.key} onClick={() => pick(item.key)}>{CARDS[item.type].name}</button>)}</div>}
        </div>;
      })}
    </div>;
  };
  const choiceFields = <>
    {needs.includes("targetId") && <ul className="ec-targets" aria-label="Sasaran">{table.players.filter((player) => player.alive && (selfTarget || player.id !== view.meId)).map((player) => <li key={player.id}>
      <button type="button" className={`ec-player is-pickable${targetId === player.id ? " is-target" : ""}`} aria-pressed={targetId === player.id} disabled={!targetable(player.id)} onClick={() => setChoice((current) => ({ ...current, targetId: player.id }))}>
        <b>{nameOf(player.id)}</b>
        <span>{player.handCount} kartu</span>
      </button>
    </li>)}</ul>}
    {needs.includes("named") && grouped("Kartu yang diminta", requestable(table.profile, table.imploding).map((type) => ({ type, key: type })), choice.named, (named) => setChoice((current) => ({ ...current, named: named as CardType })))}
    {needs.includes("discardId") && grouped("Ambil dari tumpukan buang", onePerType(table.discardPile).map((card) => ({ type: card.type, key: card.id })), choice.discardId, (discardId) => setChoice((current) => ({ ...current, discardId })))}
  </>;
  const action = (label: string, request: ExplodingCatMove | null, secondary = false) => <button type="button" className={secondary ? "ec-ghost" : "ec-button"} disabled={busy || !request} onClick={() => request && void send(request)}>{label}</button>;
  const confirmLabel = targetId ? `Mainkan ke ${nameOf(targetId)}` : "Mainkan";

  // The choices open in a modal. A play already waiting for them opens it at once; a new one opens it from the tray.
  const pickKey = staged ? `staged.${staged.type ?? staged.combo}` : picked.map((card) => card.id).join();
  const choosing = needs.length > 0 || !!draft?.needsMimic;
  const pickOpen = choosing && !blocked && (picker?.key === pickKey ? picker.open : !!staged);
  const pickLabel = needs.includes("targetId") ? "Pilih sasaran" : "Pilih kartu";
  const pickButton = <button type="button" className="ec-button" disabled={busy || !!blocked} onClick={() => setPicker({ key: pickKey, open: true })}>{pickLabel}</button>;

  // Repeated inside each clocked sheet: the line on the page is behind the backdrop.
  const sheetError = error && <p className="ec-error" role="alert">{error}</p>;

  let tray = null;
  if (staged) {
    tray = <>
      <b>Selesaikan pilihanmu</b>
      {pickButton}
    </>;
  } else if (picked.length > 0) {
    const one = picked.length === 1 ? picked[0]! : null;
    tray = <>
      <div className="ec-tray-head">
        <b>{draft?.combo ? comboLabel(draft.combo) : one ? CARDS[one.type].name : `${picked.length} kartu`}</b>
        <button type="button" className="ec-ghost" onClick={clear}>Batal</button>
      </div>
      <p className="ec-hint">{blocked ?? (one ? CARDS[one.type].description : !myTurn ? "Kombo hanya bisa dimainkan di giliranmu." : draft?.combo ? "" : "Kartu ini belum membentuk kombo.")}</p>
      {myTurn && draft && (choosing ? pickButton : action(confirmLabel, move))}
      {myTurn && draft && !blocked && <p className="ec-hint">Bisa juga seret kartu ke meja atau ketuk dua kali.</p>}
      {giving && one && action(`Berikan ke ${nameOf(pending!.actorId)}`, { type: "give", cardId: one.id })}
    </>;
  } else if (giving) {
    tray = <b>Ketuk satu kartu untuk diberikan ke {nameOf(pending!.actorId)}.</b>;
  }

  return <main className={reveal ? "ec-theme ec-game is-revealing" : "ec-theme ec-game"}>
    <header className="ec-nav">
      <h1>Exploding Cat</h1>
      <button type="button" className="ec-ghost" onClick={() => setPanel("log")}>Log</button>
      <button type="button" className="ec-ghost" onClick={() => setPanel("rules")}>Aturan</button>
      <button type="button" className="ec-ghost ec-mute" aria-label={muted ? "Suara mati" : "Suara menyala"} title={muted ? "Suara mati" : "Suara menyala"} onClick={() => { setMuted(!muted); setMutedState(!muted); }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={muted ? "M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6" : "M4 9v6h4l5 4V5L8 9zM16 9c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12"} /></svg>
      </button>
    </header>

    <div className="ec-order">
      <TurnArrow direction={table.direction ?? 1} />
      <ul className="ec-players" aria-label="Urutan pemain">{table.players.filter((player) => player.alive).map((player) => <li key={player.id}>
        <span className={`ec-player${player.id === view.waitingOnId ? " is-turn" : ""}${targetId === player.id ? " is-target" : ""}`}>
          <b>{nameOf(player.id)}</b>
          <span>{player.handCount} kartu</span>
        </span>
      </li>)}</ul>
    </div>

    <section className="ec-status">
      <p><b role="status">{status}</b>{table.deadline !== null && <span className="ec-seconds">{seconds} dtk</span>}</p>
      {bar}
      {phase === "pending" && <p>{playedLine}</p>}
      {table.log.length > 0 && phase !== "pending" && <p className="ec-last">{describeEvent(table.log.at(-1)!, nameOf)}</p>}
    </section>

    {(error ?? offline) && <p className="ec-error" role="alert">{error ?? offline}</p>}

    <section className="ec-table" aria-label="Meja">
      {phase !== "game-over" && <AttackFire turns={table.turnsOwed} name={nameOf(table.players[table.currentPlayerIndex]!.id)} />}
      {/* Left of the pile: the risk and the count, so the pile card carries no number and the table gains no row. */}
      <div className="ec-side">
        <RiskGauge percent={danger} label={table.imploding ? "Risiko tarikan maut" : "Risiko menarik Exploding Cat"} />
        <p className="ec-count"><b>{table.drawPileCount}</b> kartu</p>
      </div>
      <div className="ec-draw">
        <button type="button" className={table.implodingOnTop ? "ec-deck is-face-up" : "ec-deck"} disabled={!myTurn || busy} onClick={() => void send({ type: "draw" })}>
          {table.implodingOnTop ? <CardFace type="imploding" /> : <span>{myTurn ? "Tarik kartu" : "Tumpukan"}</span>}
        </button>
        {table.implodingOnTop && <span>{myTurn ? "Tarik kartu" : "Di atas!"}</span>}
      </div>
      <div className="ec-discard">
        {top ? <CardFace key={top.id} type={top.type} /> : <span className="ec-empty">Belum ada</span>}
        <span>Buang</span>
      </div>
      {table.playmat.length > 0 && <div className="ec-playmat">{table.playmat.map((card) => <span key={card.id}><CardIcon type={card.type} />{CARDS[card.type].name}</span>)}</div>}
    </section>

    {table.implodingFaceUp && <p className="ec-hint">{CARDS.imploding.name} terbuka ada di tumpukan. Yang menariknya gugur.</p>}
    {table.revealed.length > 0 && <section className="ec-row" aria-label="Diperlihatkan ke semua">
      <span>Diperlihatkan (atas dulu):</span>{table.revealed.map((card) => <CardFace key={card.id} type={card.type} small />)}
    </section>}
    {stealFrom && !view.pick && <section className="ec-watch" aria-label="Pengambilan kartu">
      <p>{nameOf(pending!.actorId)} sedang memilih kartu dari {nameOf(stealFrom.id)}.</p>
      <CardBacks count={stealFrom.handCount} />
    </section>}
    {duelSlots && <section className="ec-watch" aria-label="Armageddon">
      <p>{phase === "duel-place" ? `${nameOf(duelists![0])} mengatur Godcat dan Devilcat.` : `${nameOf(duelists![1])} memilih tukar atau tidak.`}</p>
      {duelSlots}
    </section>}
    {phase === "game-over" && out.length > 0 && <p className="ec-hint">Gugur: {out.map((player) => nameOf(player.id)).join(", ")}</p>}
    {peekKey && seenPeek === peekKey && <button type="button" className="ec-ghost" onClick={() => setSeenPeek("")}>Lihat intipanmu lagi</button>}

    {phase === "game-over" && <AutoReturnNotice onReturn={() => router.push(`/room/${roomCode}`)} />}

    {notice && <div className="ec-got" role="status" key={got!.seq}>
      {!hidden && <CardFace type={got!.card.type} small />}
      <p>{notice.line}<b>{notice.name}</b></p>
    </div>}
    {taken && <div className="ec-got" role="status" key={`lost-${lost!.seq}`}>
      {!hidden && <CardFace type={lost!.card.type} small />}
      <p>{taken.line}<b>{taken.name}</b>{taken.tail}</p>
    </div>}
    {reveal && <DuelReveal duel={reveal} nameOf={nameOf} />}

    <div className="ec-bottom">
      {canNope && <section className="ec-tray" aria-label="Kesempatan Nope">
        <p>{nopeLine(pending!, view.meId, nameOf)} <b>{seconds} dtk</b></p>
        {bar}
        <Armed key={nopeKey}>{action("Nope!", { type: "nope", cardId: nope!.id, playId: pending!.id, nopes: pending!.nopes })}</Armed>
      </section>}
      {tray && <section className="ec-tray">{tray}</section>}
      {me && !me.alive && phase !== "game-over" && <p className="ec-tray">Kamu gugur. Tonton sampai selesai.</p>}
      {view.hand.length > 0 && <div className="ec-hand-bar">
        <button type="button" className="ec-ghost" aria-expanded={!hidden} disabled={giving} onClick={() => { if (!hidden) clear(); setHandHidden(!hidden); }}>{hidden ? `Tampilkan kartu (${view.hand.length})` : "Sembunyikan kartu"}</button>
        {!hidden && view.hand.length > 1 && <button type="button" className="ec-ghost ec-sort" aria-pressed={sorted} aria-label="Urutkan kartu" title="Urutkan kartu" onClick={() => setSorted(!sorted)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3L4 7l4 4M4 7h16M16 13l4 4-4 4M20 17H4" /></svg>
        </button>}
      </div>}
      {!hidden && <Hand moment={moment} cards={shownHand} selected={selected} partners={partners} tappedId={tappedId} onTap={tap} dropHint={dropHint}
        onPlay={(cardId) => play(cardId, selected)}
        onReorder={(from, to) => {
          // Moving a card by hand keeps what is on screen, so sorting switches off.
          orderRef.current = moveItem(shownHand.map((card) => card.id), from, to);
          keepOrder(`${sessionId}:${view.meId}`, orderRef.current);
          setOrder(orderRef.current);
          setSorted(false);
        }} />}
    </div>

    {sheet === null && pickOpen && <Sheet center title={pickLabel} deadline={bar} onClose={() => setPicker({ key: pickKey, open: false })}>
      {sheetError}
      {draft?.needsMimic && chips("Godcat sebagai", charmChoices(table.profile).map((type) => [type, CARDS[type].name] as [CardType, string]), mimic, (type) => { setMimic(type); setChoice({}); })}
      {choiceFields}
      {action(confirmLabel, staged ? (needs.every((key) => chosen[key]) ? { type: "choose-target", ...chosen } : null) : move)}
    </Sheet>}

    {sheet === "decision" && phase === "pick" && view.pick && <Sheet title={`Ambil satu kartu dari ${nameOf(view.pick.targetId)}`} deadline={bar}>
      {sheetError}
      <p>{view.pick.charmAt === null ? "" : "Punggung emas adalah Godcat. "}Waktumu {seconds} dtk.</p>
      {/* The sheet opens unasked, over the hand: a tap already on its way must not choose. */}
      <Armed><CardBacks count={view.pick.count} charmAt={view.pick.charmAt} disabled={busy} onPick={(index) => void send({ type: "pick-card", index })} /></Armed>
    </Sheet>}

    {sheet === "decision" && phase === "defuse" && <Sheet title={table.danger?.source === "bomb" ? "Kamu menarik Exploding Cat!" : "Kamu memegang Devilcat!"} deadline={bar}>
      {sheetError}
      <div className="ec-boom"><CardIcon type={table.danger?.source === "bomb" ? "bomb" : "burnt-charm"} size={96} /></div>
      <p>Selamatkan dirimu dalam {seconds} detik.</p>
      {defuseCards(view.hand).map((card) => <span key={card.id}>{action(`Pakai ${CARDS[card.type].name}`, { type: "defuse", cardId: card.id })}</span>)}
      {action("Menyerah", { type: "give-up" }, true)}
    </Sheet>}

    {sheet === "decision" && phase === "reinsert" && <ReinsertSheet count={table.drawPileCount} seconds={seconds} busy={busy} deadline={bar} error={sheetError} imploding={imploding}
      onSend={(position) => void send({ type: "reinsert", position })} />}

    {sheet === "decision" && phase === "alter" && view.peek && <FutureSheet key={view.peek.map((card) => card.id).join()} title="Susun kartu teratas" cards={view.peek} deadline={bar} error={sheetError} hand={hidden ? null : shownHand}
      note={`Seret kartu atau pakai tombol panah. Kalau waktu habis (${seconds} dtk), urutan tidak berubah.`}
      save={{ busy, send: (cardIds) => { setSeenPeek(peekIds); void send({ type: "reorder", cardIds }); } }} />}

    {sheet === "peek" && <FutureSheet title="Hanya kamu yang melihat" cards={view.peek!} hand={hidden ? null : shownHand} deadline={bar} note={mine ? `Waktumu ${seconds} dtk.` : ""} onClose={() => setSeenPeek(peekKey)} />}

    {sheet === "decision" && phase === "heck" && view.held && <Sheet title="Kartu dari dasar" deadline={bar}>
      {sheetError}
      <CardFace type={view.held.type} />
      <p>Waktumu {seconds} dtk.</p>
      {action("Simpan di tangan", { type: "place-held", choice: "keep" })}
      {action("Taruh di atas tumpukan", { type: "place-held", choice: "top" }, true)}
    </Sheet>}

    {sheet === "decision" && phase === "duel-place" && duelists && <Sheet title="Armageddon: atur kartunya" deadline={bar}>
      {sheetError}
      <p>Pilih yang di depanmu. {nameOf(duelists[1])} mendapat yang lain. Waktumu {seconds} dtk.</p>
      <DuelPlace target={nameOf(duelists[1])} busy={busy} onPlace={(keep) => void send({ type: "place-charms", keep })} />
    </Sheet>}

    {sheet === "decision" && phase === "duel-swap" && <Sheet title="Armageddon: tukar kartu?" deadline={bar}>
      {sheetError}
      {duelSlots}
      <p>Kartu di depanmu tertutup. Tukar dengan milik lawan? Waktumu {seconds} dtk.</p>
      {action("Tukar", { type: "answer-duel", swap: true })}
      {action("Biarkan", { type: "answer-duel", swap: false }, true)}
    </Sheet>}

    {sheet === "panel" && panel === "log" && <Sheet title="Log permainan" onClose={() => setPanel(null)}>
      <ol className="ec-log" reversed>{[...table.log].reverse().map((event) => <li key={event.seq}>{describeEvent(event, nameOf)}</li>)}</ol>
    </Sheet>}
    {sheet === "panel" && panel === "rules" && <RulesSheet gameName="Exploding Cat" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setPanel(null)} />}
  </main>;
}

/** Ignores taps for a moment: the Nope button appears unasked, right where a finger may be on the hand. */
function Armed({ children }: { children: React.ReactNode }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setArmed(true), 500);
    return () => window.clearTimeout(timer);
  }, []);
  return <div style={{ pointerEvents: armed ? "auto" : "none" }}>{children}</div>;
}

/** Best effort: a full or blocked storage only loses the order on reload. */
function keepOrder(store: string, order: string[]) {
  try {
    window.sessionStorage.setItem(`pq-ec-hand:${store}`, JSON.stringify(order));
  } catch {}
}

function storedOrder(store: string): string[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(`pq-ec-hand:${store}`) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}
