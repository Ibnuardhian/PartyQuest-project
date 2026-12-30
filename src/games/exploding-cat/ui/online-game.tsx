"use client";

import { NavMenu } from "@/components/ui/nav-menu";
import { BotTag, StandIns } from "@/components/ui/bot-tag";
import { LoadingScreen, StatusScreen } from "@/components/ui/status-screen";
import { useCallback, useEffect, useRef, useState } from "react";
import "./exploding-cat.css";
import { useRouter } from "next/navigation";
import { AutoReturnNotice } from "@/components/lobby/auto-return-notice";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { useRoomEvents } from "@/lib/realtime/use-room-events";
import { CARDS, type Card, type CardType } from "../cards";
import { inDeck, mayTargetSelf, NOPE_GRACE_MS, refusalsToCancel, UNTIMED_MS } from "../rules";
import type { ExplodingCatLeaveMove, ExplodingCatMove, ExplodingCatView } from "../contract";
import { autoDrawAt, charmChoices, isNow, type Choice } from "../engine/engine";
import { describeEvent } from "../log";
import { CardFace } from "./card";
import { DuelPlace, DuelSlots, DuelReveal, type Duel } from "./duel";
import { draftOf, gestureKey, groupCards, isDoubleTap, moveOf, onePerType, partnersOf, playSet, requestable, shownGroup, sortHand, type Draft, type Tap } from "./draft";
import { FutureSheet } from "./future";
import { Hand } from "./hand";

import { announces, attackNotice, hitLine, hitStage, incomingHit, type Hit, onlyVoteChanged, comboLabel, defuseCards, drawRisk, describePending, forgetsPeek, lostNotice, nopeLine, receivedNotice, topSheet, attackTurns, holdLeft, nopeCard, playBlocked, sightLine, outOpen, timerState, nopeDialogOpen, shuffledSince, SHUFFLE_MS, nopeConcernsMe, AUTO_PASS_MS, editionLine, tableStatus, eventSound } from "./screen";
import { PlayerName, withNames } from "./player-name";
import { ReinsertSheet } from "./reinsert";
import { cardText, quickRules, ruleSections } from "./rules-text";
import { isMuted, playOnce, playSound, setMuted, unlockAudio } from "./sfx";
import { Armed, CloseIcon, Countdown, NopeDialog, Sheet } from "./sheet";
import { AttackBanner, CardBacks, CharmStrip, RiskGauge, ShufflingPile, TurnArrow } from "./table-bits";

type Payload = ExplodingCatView & { stateVersion: number; serverNow?: number; tvConnected?: boolean; standIns?: string[] };
interface ApiPayload { data?: Payload; error?: { message?: string; code?: string } }

const POLL_MS = 1500;
const RECEIVED_MS = 4000;
/** A sentence to read, so it stays a little longer than a card notice. */
const HIT_NOTE_MS = 6000;
/** As long as the reveal animation and its caption need. */
const REVEAL_MS = 4500;

const AUTO_PASS_KEY = "pq-ec-autopass";

/** Runs `run` once, `ms` after it appears; unmounting first cancels it. */
function After({ ms, run }: { ms: number; run: () => void }) {
  const latest = useRef(run);
  useEffect(() => { latest.current = run; });
  useEffect(() => {
    const timer = window.setTimeout(() => latest.current(), ms);
    return () => window.clearTimeout(timer);
  }, [ms]);
  return null;
}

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
  // Undefined until the player taps a heading (see shownGroup).
  const [openGroup, setOpenGroup] = useState<string | null | undefined>(undefined);
  const [picker, setPicker] = useState<{ key: string; open: boolean } | null>(null);
  const [handHidden, setHandHidden] = useState(false);
  const [tappedId, setTappedId] = useState<string | null>(null);
  /** The face-down card picked: a cursed hand's, or the "Garbage Collection" choice. */
  const [chosenId, setChosenId] = useState<string | null>(null);
  /** The card that just arrived, or the one just taken away. */
  const [got, setGot] = useState<NonNullable<ExplodingCatView["received"]> | null>(null);
  const [lost, setLost] = useState<NonNullable<ExplodingCatView["lost"]> | null>(null);
  const [reveal, setReveal] = useState<Duel | null>(null);
  /** The last loss and Armageddon seen; undefined until the first view. */
  const lostRef = useRef<string | null | undefined>(undefined);
  const duelRef = useRef<string | null | undefined>(undefined);
  /** The Cat that just put this player out, shown until closed. Devilcat has no card to show here. */
  const [boom, setBoom] = useState(false);
  const outRef = useRef<string | null | undefined>(undefined);
  /** "Reveal the Future", announced once per reveal. */
  const [shown, setShown] = useState<NonNullable<ExplodingCatView["public"]["lastReveal"]> | null>(null);
  const shownRef = useRef<string | null | undefined>(undefined);
  /** The host's "back to the lobby" confirmation. */
  const [asking, setAsking] = useState(false);
  const [hit, setHit] = useState<Hit | null>(null);
  const [closedHit, setClosedHit] = useState("");
  /** The Nope question (`nopeKey`) whose answer is on its way. */
  const [answering, setAnswering] = useState("");
  const [hitNote, setHitNote] = useState<{ playId: number; title: string; text: string } | null>(null);
  /** The last receipt seen; undefined until the first view. */
  const gotRef = useRef<string | null | undefined>(undefined);
  const pendingRef = useRef<ExplodingCatView["public"]["pending"]>(null);
  const lastTap = useRef<Tap | null>(null);
  /** A new "Clairvoyance" result, shown until closed; it is a snapshot, so once only. */
  const [sight, setSight] = useState<NonNullable<ExplodingCatView["sight"]> | null>(null);
  const sightRef = useRef<string | null | undefined>(undefined);
  const [seenPeek, setSeenPeek] = useState("");
  const [panel, setPanel] = useState<"log" | "rules" | null>(null);
  /** The discard pile card whose tooltip is open. */
  const [about, setAbout] = useState<string | null>(null);
  /** The log line of the shuffle being shown over the draw pile. */
  const [mixing, setMixing] = useState<number | null>(null);
  const [muted, setMutedState] = useState(isMuted);
  /** This phone's setting: a Nope window that is not about this player answers itself. */
  const [autoPass, setAutoPass] = useState(() => typeof window !== "undefined" && window.localStorage.getItem(AUTO_PASS_KEY) === "1");
  const toggleAutoPass = () => {
    window.localStorage.setItem(AUTO_PASS_KEY, autoPass ? "0" : "1");
    setAutoPass(!autoPass);
  };
  const versionRef = useRef(0);
  const viewRef = useRef<Payload | null>(null);
  /** Phase and whose decision it is, to drop choices that belonged to an earlier one. */
  const sceneRef = useRef("");
  const heardRef = useRef<{ seq: number; mine: boolean } | null>(null);
  const router = useRouter();

  const apply = useCallback((next: Payload) => {
    if (next.stateVersion < versionRef.current) return;
    if (next.stateVersion > versionRef.current) {
      setError(null);
      // A face-down choice stays while the positions do (their ids change with them).
      if (next.blind) {
        setChosenId((current) => (next.blind!.some((card) => card.id === current) ? current : null));
        setSelected([]);
      }
    }
    versionRef.current = next.stateVersion;
    const scene = `${next.public.phase}:${next.waitingOnId}`;
    if (scene !== sceneRef.current) {
      sceneRef.current = scene;
      // An off-turn "Feed the Dead" outlives the scene: its card is still held and its target still dead.
      const feeds = (id?: string) => next.hand.some((card) => card.type === "feed-dead" && (!id || card.id === id));
      const dead = (id?: string) => next.public.players.some((player) => !player.alive && (!id || player.id === id));
      setChoice((current) => (current.targetId && feeds() && dead(current.targetId) ? current : {}));
      setMimic(null);
      setPicker((current) => (current && feeds(current.key) && dead() ? current : null));
      setOpenGroup(undefined);
      if (!next.blind) setChosenId(null);
      // Cards picked in advance stay picked, except where one tap now means "give this away".
      if (next.public.phase === "favor" && next.waitingOnId === next.meId) setSelected([]);
    }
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
    const outSeq = next.public.log.findLast((event) => event.kind === "out" && event.playerId === next.meId)?.seq;
    const outKey = outSeq === undefined ? null : `${outSeq}`;
    if (announces(outRef.current, outKey)) setBoom(true);
    outRef.current = outKey ?? outRef.current ?? null;
    const shownKey = next.public.lastReveal ? `${next.public.lastReveal.seq}` : null;
    if (announces(shownRef.current, shownKey)) setShown(next.public.lastReveal!);
    shownRef.current = shownKey ?? shownRef.current ?? null;
    const sightKey = next.sight ? `${next.sight.seq}` : null;
    if (announces(sightRef.current, sightKey)) setSight(next.sight!);
    sightRef.current = sightKey ?? sightRef.current ?? null;
    if (forgetsPeek(pendingRef.current, next)) setSeenPeek("");
    // Cards you are rearranging are already seen, so an Alter that times out does not reopen them as a peek.
    // The same goes for the card "Dig Deeper" asks about.
    if ((next.public.phase === "alter" || next.public.phase === "dig") && next.waitingOnId === next.meId && next.peek) setSeenPeek(next.peek.map((card) => card.id).sort().join());
    pendingRef.current = next.public.pending;
    if (next.serverNow !== undefined) setSkew(next.serverNow - Date.now());
    // An action's answer has no `tvConnected`, so keep what the last view said.
    const merged = { ...next, tvConnected: next.tvConnected ?? viewRef.current?.tvConnected, standIns: next.standIns ?? viewRef.current?.standIns };
    viewRef.current = merged;
    setView(merged);
  }, []);

  useEffect(() => {
    if (!got) return;
    const timer = window.setTimeout(() => setGot(null), RECEIVED_MS);
    return () => window.clearTimeout(timer);
  }, [got]);

  useEffect(() => {
    if (!hitNote) return;
    const timer = window.setTimeout(() => setHitNote(null), HIT_NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [hitNote]);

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

  // A second longer for every card after the first.
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), RECEIVED_MS + 1000 * (shown.cards.length - 1));
    return () => window.clearTimeout(timer);
  }, [shown]);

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
    window.addEventListener("pointerup", unlockAudio);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("pointerup", unlockAudio);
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
    // Someone went out: the explosion, once per event, also when it ends the game.
    const out = view.public.log.findLast((event) => event.seq > before.seq && event.kind === "out");
    if (out && (!view.tvConnected || out.playerId === view.meId)) playOnce(`pq-ec-boom:${sessionId}:${out.seq}`, "boom");
    // The win has its own sound, with the pop-up that names the winner.
    const mixed = shuffledSince(view.public.log, before.seq);
    if (mixed !== null) setMixing(mixed);
    const sound = view.tvConnected ? null : eventSound(fresh, mixed !== null);
    if (sound) playSound(sound);
    if (mine && !before.mine) {
      playSound("turn");
      navigator.vibrate?.(60);
    }
  }, [view, sessionId]);

  useEffect(() => {
    if (mixing === null) return;
    const timer = window.setTimeout(() => setMixing(null), SHUFFLE_MS);
    return () => window.clearTimeout(timer);
  }, [mixing]);

  const winnerId = view?.public.phase === "game-over" ? view.public.winnerId : null;
  const tvOn = !!view?.tvConnected;
  useEffect(() => {
    if (winnerId && !tvOn) playOnce(`pq-ec-won:${sessionId}`, "win");
  }, [winnerId, tvOn, sessionId]);

  // An empty hand draws by itself: ask when that is due, or it would wait for the next poll.
  const drawsAt = view ? autoDrawAt(view.public, !!view.peek && view.waitingOnId === view.meId) : null;
  useEffect(() => {
    if (drawsAt === null) return;
    const due = window.setTimeout(() => void load(), Math.max(0, drawsAt - skew - Date.now()) + 100);
    return () => window.clearTimeout(due);
  }, [drawsAt, skew, load]);

  // Ask again the moment a deadline passes, so expiry does not wait for the next poll.
  const deadline = view?.public.deadline ?? null;
  const grace = view?.public.phase === "pending" && inDeck(view.public, "nope") ? NOPE_GRACE_MS : 0;
  useEffect(() => {
    if (deadline === null) return;
    const due = window.setTimeout(() => void load(), Math.max(0, deadline + grace - skew - Date.now()) + 100);
    return () => window.clearTimeout(due);
  }, [deadline, grace, skew, load]);

  const clear = useCallback(() => {
    setSelected([]);
    setChoice({});
    setMimic(null);
    setPicker(null);
    setOpenGroup(undefined);
    setChosenId(null);
    setError(null);
  }, []);

  const send = useCallback(async (move: ExplodingCatMove | ExplodingCatLeaveMove) => {
    setBusy(true);
    setError(null);
    const post = async () => {
      const expectedVersion = versionRef.current;
      // The same tap on the same state gets the same id, so the server applies it once.
      const action = { ...move, actionId: JSON.stringify([expectedVersion, move]) };
      const response = await fetch(`/api/sessions/${sessionId}/actions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedVersion, action }) });
      return { response, payload: (await response.json()) as ApiPayload };
    };
    try {
      const seen = viewRef.current;
      let { response, payload } = await post();
      // Somebody's leave vote raised the version under this move: nothing it answers changed, so send it once more.
      if (payload.error?.code === "version_conflict" && seen) {
        await load();
        if (viewRef.current!.stateVersion > seen.stateVersion && onlyVoteChanged(seen, viewRef.current!)) ({ response, payload } = await post());
      }
      if (!response.ok || !payload.data) {
        if (payload.error?.code !== "version_conflict") setError(payload.error?.message ?? "Aksi belum tersimpan.");
      } else {
        apply(payload.data);
        // A vote is not a play: what is picked stays picked.
        if (move.type !== "leave-vote" && move.type !== "nope-pass") clear();
      }
      void load();
    } catch {
      setError("Aksi belum terkirim. Periksa koneksi, lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }, [sessionId, apply, load, clear]);

  if (!view) return <main className="ec-theme ec-game">{offline
    ? <StatusScreen full title="Permainan belum terbuka" text={offline}><a className="st-button" href={`/room/${roomCode}`}>Kembali ke lobi</a></StatusScreen>
    : <LoadingScreen full icon="exploding-cat" title="Menyiapkan meja…" />}</main>;

  const table = view.public;
  const { phase, pending } = table;
  const nameOf = (id: string) => (id === view.meId ? "Kamu" : view.players.find((player) => player.id === id)?.name ?? "Pemain");
  // "Garbage Collection" waits for several players at once.
  const depositing = phase === "garbage" && !!table.garbage?.waiting.includes(view.meId);
  /** A player's name in their colour; `line` does the same for every name in a built sentence. */
  const seatOf = (id: string) => table.players.findIndex((player) => player.id === id) % 10 + 1;
  const who = (id: string) => <PlayerName seat={seatOf(id) - 1} name={nameOf(id)} />;
  const line = (build: (name: (id: string) => string) => string) => withNames(build, who);
  const mine = view.waitingOnId === view.meId || depositing;
  const me = table.players.find((player) => player.id === view.meId);
  const remaining = table.deadline === null ? 0 : table.deadline - now - skew;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  // With no turn limit the far deadline is not shown; the Nope window keeps its clock.
  const untimed = table.settings.turnMs === UNTIMED_MS && table.phase !== "pending";
  const timeLeft = (text: string) => (untimed ? "" : text);
  const bar = table.deadline === null || untimed ? null : <Countdown key={table.deadline} milliseconds={remaining} />;
  const urgency = bar ? timerState(seconds, phase === "pending") : "";
  // Cards that left the hand drop out of the selection by themselves.
  const picked = selected.flatMap((id) => view.hand.filter((card) => card.id === id));
  const myTurn = mine && phase === "turn";
  const under = table.discardPile.at(-1)?.type;
  const ownTurn = table.players[table.currentPlayerIndex]?.id === view.meId;
  const zombie = !!table.zombie;
  const dead = table.players.filter((player) => !player.alive);
  // The eliminated of Zombie Kittens still Nope and play their NOW cards.
  const acting = !!me && (me.alive || zombie);
  const holdMs = holdLeft(table, now + skew);
  const held = holdMs > 0;
  // A NOW card also plays on someone else's turn.
  const nowPlayer = phase === "turn" && !myTurn && acting && !me!.cursed;
  const offTurn = nowPlayer && picked.length === 1 && isNow(picked[0]!.type);
  // Two Kittens in hand, or one lying face up: the play names its victim.
  const aim = !!me?.barking || view.hand.filter((card) => card.type === "barking").length > 1;
  const draft = myTurn || offTurn ? draftOf(picked, mimic, aim, under) : null;
  // A play waiting in phase "target" asks for the same choices.
  const staged = mine && phase === "target" ? view.staged : null;
  const needs: (keyof Choice)[] = staged ? (staged.combo === "five" ? ["discardId"] : staged.combo === "triple" ? ["targetId", "named"] : ["targetId"]) : draft?.needs ?? [];
  const needsFromTarget = staged?.combo ? true : draft?.combo ? true : (staged?.type ?? draft?.type) === "favor";
  // "Feed the Dead" is the one play aimed at the dead, one's own seat included.
  const feeding = (staged?.type ?? draft?.type) === "feed-dead";
  const selfTarget = feeding || mayTargetSelf(staged?.type ?? draft?.type, table.profile);
  const targetable = (playerId: string) => {
    const player = table.players.find((other) => other.id === playerId);
    return !!player && needs.includes("targetId") && player.alive !== feeding && (selfTarget || playerId !== view.meId) && (!needsFromTarget || player.handCount > 0 || (table.stash?.ownerId === playerId && table.stash.count > 0))
      && (!(staged?.type === "take-that" || draft?.type === "take-that") || !player.takeThat);
  };
  // A chosen player who has since dropped out or run out of cards no longer counts.
  const targetId = choice.targetId && targetable(choice.targetId) ? choice.targetId : undefined;
  const chosen: Choice = { ...choice, targetId };
  const blockedReason = (next: Draft | null) => playBlocked(next, view, held);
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
  const nope = nopeCard(view.hand, under, ownTurn);
  const nopeLabel = nope?.type === "clone" ? "Nope! (Clone)" : "Nope!";
  const nopeKey = pending ? `${pending.id}.${pending.nopes}` : "";
  // Cursed: no card is known, so any of them may be tried as a Nope.
  const blind = view.blind;
  const hasNope = inDeck(table, "nope");
  const canNope = hasNope && phase === "pending" && !!pending && acting && (blind ? blind.length > 0 : !!nope) && (pending.lastNoperId ?? pending.actorId) !== view.meId && !view.passed;
  const pass = canNope ? { type: "nope-pass" as const, playId: pending!.id, nopes: pending!.nopes } : null;
  /** Hides the question while its answer is sent; a failed one brings it back. */
  const answer = (request: ExplodingCatMove | ExplodingCatLeaveMove) => {
    setAnswering(nopeKey);
    void send(request).finally(() => setAnswering((current) => (current === nopeKey ? "" : current)));
  };
  const silent = autoPass && canNope && !nopeConcernsMe(table, view.meId);
  const nopeSetting = hasNope && acting && phase !== "game-over";
  const myMarks = new Set(view.marked.filter((item) => item.playerId === view.meId).map((item) => item.card.id));
  const chosenAt = blind?.findIndex((card) => card.id === chosenId) ?? -1;
  const blindBacks = (pick: (id: string) => void) => <CardBacks count={blind!.length} selected={chosenAt < 0 ? null : chosenAt} marks={blind!.flatMap((card, index) => (card.marked ? [{ index }] : []))} disabled={busy} onPick={(index) => pick(blind![index]!.id)} />;
  /** The picked face-down card as a move. */
  const withChosen = (make: (cardId: string) => ExplodingCatMove) => (chosenAt < 0 ? null : make(chosenId!));
  const shownHand = sortHand(view.hand);
  const giving = mine && phase === "favor";
  // A Favor is answered from the hand, so it cannot stay hidden then.
  const hidden = handHidden && !giving;

  const notice = got && receivedNotice(got, nameOf);
  const taken = lost && lostNotice(lost, hidden, nameOf);
  // Who the face-down cards of a steal belong to, and the two seats of an Armageddon.
  const stealFrom = phase === "pick" ? table.players.find((player) => player.id === pending?.targetId) : undefined;
  const duelists = (phase === "duel-place" || phase === "duel-swap") && pending?.targetId ? [pending.actorId, pending.targetId] as const : null;
  const duelSlots = duelists && <DuelSlots motion={phase === "duel-place" ? "wait" : "deal"} slots={[
    { name: who(duelists[0]), face: view.duelKeep },
    { name: who(duelists[1]), face: null },
  ]} />;
  const out = table.players.filter((player) => !player.alive);

  const cardsOf = (ids: string[]) => ids.flatMap((id) => view.hand.filter((card) => card.id === id));
  /** What lifting this card onto the table would do, in words; `ok` when it does something. */
  const dropHint = (cardId: string): { ok: boolean; text: string } => {
    const card = view.hand.find((other) => other.id === cardId);
    if (!card) return { ok: false, text: "" };
    if (giving) return { ok: true, text: `Lepas untuk memberi ke ${nameOf(pending!.actorId)}` };
    if (phase === "pending") return canNope && card.id === nope?.id ? { ok: true, text: "Lepas untuk memainkan Nope" } : { ok: false, text: hasNope ? "Hanya Nope yang bisa dimainkan sekarang" : "Tunggu aksi berjalan" };
    if (staged) return { ok: true, text: "Lepas untuk memilih sasaran" };
    if (!myTurn && !(nowPlayer && isNow(card.type))) return { ok: false, text: me && !me.alive ? "Kamu gugur: hanya Nope dan kartu NOW" : "Tunggu giliranmu" };
    const cards = cardsOf(myTurn ? playSet(view.hand, selected, cardId, aim, under) : [cardId]);
    const next = draftOf(cards, null, aim, under);
    if (!next) return { ok: false, text: "Kartu ini tidak bisa dimainkan sendiri" };
    const reason = blockedReason(next);
    if (reason) return { ok: false, text: reason };
    if (next.needs.length > 0 || next.needsMimic) return { ok: true, text: "Lepas untuk memilih" };
    return { ok: true, text: `Lepas untuk memainkan ${cards.length > 1 ? comboLabel(next.combo!) : CARDS[card.type].name}${card.type === "clone" && next.type ? ` sebagai ${CARDS[next.type].name}` : ""}` };
  };

  const moment = gestureKey(view);

  /** A drag onto the table or a double tap. A choice still missing opens the modal; anything else is sent at once. */
  const play = (cardId: string, before: string[]) => {
    const card = view.hand.find((other) => other.id === cardId);
    if (!card || busy) return;
    setError(null);
    if (giving) return void send({ type: "give", cardId });
    if (phase === "pending") {
      if (canNope && card.id === nope?.id) answer({ type: "nope", cardId, playId: pending!.id, nopes: pending!.nopes });
      return;
    }
    if (staged) return setPicker({ key: pickKey, open: true });
    // Off turn a NOW card goes alone, whatever else is picked.
    const ids = myTurn ? playSet(view.hand, before, cardId, aim, under) : [cardId];
    setSelected(ids);
    if (!myTurn && !(nowPlayer && isNow(card.type))) return;
    const next = draftOf(cardsOf(ids), null, aim, under);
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

  const tap = (cardId: string, x: number, y: number, at: number) => {
    const next = { id: cardId, at, x, y, moment };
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
  const peekKey = phase === "alter" || phase === "dig" ? "" : peekIds;
  const shownBy = shown && table.log.find((event) => event.seq === shown.seq)?.playerId;
  const attack = attackNotice(table);
  const attackedBy = attack?.victimId === view.meId && attack.attackerId !== view.meId ? attack.attackerId : null;
  const playedLine = line((name) => describePending(table, name));
  // A play aimed at this player gets a pop-up while it can still be Noped, then a short note that blocks nothing.
  const incoming = incomingHit(table, view.meId);
  const stage = hit ? hitStage(hit, table) : "off";
  const hitName = hit ? (hit.type ? CARDS[hit.type].name : comboLabel(hit.combo!)) : "";
  if (hit && stage !== "pending") {
    // Said only while it is still true: a phone that slept through the turns gets no stale note.
    const holds = hit.type === "take-that" ? !!me?.takeThat : hit.type === "curse" ? !!me?.cursed : hit.type === "mark" ? myMarks.size > 0 : attack?.victimId === view.meId;
    const text = stage === "landed" && me?.alive && holds ? hitLine(hit, "landed", nameOf(hit.actorId), table.turnsOwed) : null;
    if (text) setHitNote({ playId: hit.playId, title: `Kamu terkena ${hitName}`, text });
    setHit(incoming);
  } else if (incoming && incoming.playId !== hit?.playId) setHit(incoming);
  const hitKey = hit && stage === "pending" ? `${hit.playId}.${table.pending!.nopes}` : "";
  const hitText = hit && stage === "pending" ? hitLine(hit, "pending", nameOf(hit.actorId), attackTurns(table, hit.type), hasNope) : null;
  const over = phase === "game-over";
  // The confirmation is held back while something on a clock is open, so its button waits too.
  const lobbyFits = topSheet({ phase, mine, nope: canNope, peek: false, panel: true }) === "panel";
  const optional = over ? null : topSheet({ phase, mine, nope: canNope, peek: (peekKey !== "" && seenPeek !== peekKey) || sight !== null, panel: panel !== null });
  // Under anything that needs an answer now, over everything optional.
  const hitOpen = !!hitText && closedHit !== hitKey && !over && !view.leave && optional !== "decision" && !(mine && phase === "favor");
  const sheet = hitOpen ? null : optional;
  // Waits behind a leave vote or an open panel, so two sheets never stack and the vote stays reachable.
  const boomOpen = outOpen({ boom, over, out: !!me?.bomb, leave: !!view.leave, sheet, nope: canNope });
  // The same number on every screen: a Cat hidden in a hand still counts as in the pile, even on its holder's phone.
  const danger = drawRisk(table);
  const knownBombs = table.revealed.findIndex((card) => card.type !== "bomb");
  const bombsOnTop = table.revealed.length === 0 ? 0 : knownBombs < 0 ? table.revealed.length : knownBombs;
  const top = table.discardPile.at(-1);

  const verdictOf = (name: (id: string) => string) => (table.winnerId ? `${name(table.winnerId)} menang!` : "Permainan dihentikan");
  const verdict = line(verdictOf);
  const statusOf = (name: (id: string) => string) => !over && phase !== "pending" && mine ? (phase === "turn" ? "Giliranmu" : "Keputusanmu") : tableStatus(table, view.waitingOnId, name);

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
    {needs.includes("targetId") && <ul className="ec-targets" aria-label="Sasaran">{table.players.filter((player) => player.alive !== feeding && (selfTarget || player.id !== view.meId)).map((player) => <li key={player.id}>
      <button type="button" className={`ec-player is-pickable${targetId === player.id ? " is-target" : ""}`} aria-pressed={targetId === player.id} disabled={!targetable(player.id)} onClick={() => setChoice((current) => ({ ...current, targetId: player.id }))}>
        <b data-seat={seatOf(player.id)}><i className="ec-swatch" aria-hidden="true" />{who(player.id)}</b>
        <span>{player.handCount} kartu</span>
      </button>
    </li>)}</ul>}
    {needs.includes("named") && grouped("Kartu yang diminta", requestable(table).map((type) => ({ type, key: type })), choice.named, (named) => setChoice((current) => ({ ...current, named: named as CardType })))}
    {needs.includes("discardId") && grouped("Ambil dari tumpukan buang", onePerType(table.discardPile.filter((card) => card.type !== "bomb")).map((card) => ({ type: card.type, key: card.id })), choice.discardId, (discardId) => setChoice((current) => ({ ...current, discardId })))}
  </>;
  const action = (label: string, request: ExplodingCatMove | ExplodingCatLeaveMove | null, secondary = false) => <button type="button" className={secondary ? "ec-ghost" : "ec-button"} disabled={busy || !request} onClick={() => request && (request.type === "nope" || request.type === "nope-pass" ? answer(request) : void send(request))}>{label}</button>;
  const confirmLabel = targetId ? `Mainkan ke ${nameOf(targetId)}` : "Mainkan";

  // The choices open in a modal. A play already waiting for them opens it at once; a new one opens it from the tray.
  const pickKey = staged ? `staged.${staged.type ?? staged.combo}` : picked.map((card) => card.id).join();
  const choosing = needs.length > 0 || !!draft?.needsMimic;
  const pickOpen = choosing && !blocked && (picker?.key === pickKey ? picker.open : !!staged);
  const pickLabel = needs.includes("targetId") ? "Pilih sasaran" : "Pilih kartu";
  const pickButton = <button type="button" className="ec-button" disabled={busy || !!blocked} onClick={() => setPicker({ key: pickKey, open: true })}>{pickLabel}</button>;

  const leave = over ? null : view.leave;
  const humans = view.players.filter((player) => !player.bot).length;
  const secondsTo = (at: number | null) => (at === null ? 0 : Math.max(0, Math.ceil((at - now - skew) / 1000)));
  const cooldown = secondsTo(view.leaveReadyAt);
  const voteBox = leave && <section className="ec-tray" aria-label="Ajakan kembali ke lobi">
    <p role="status"><b>{view.isHost ? "Menunggu persetujuan untuk kembali ke lobi." : "Host mengajak kembali ke lobi."}</b></p>
    <p>Tidak ada pemenang dan poin. Setuju {leave.yes} dari {leave.total}, perlu {Math.floor(leave.total / 2) + 1}; {refusalsToCancel(leave.total)} penolakan membatalkan. {secondsTo(leave.deadline)} dtk</p>
    {leave.mine === null
      ? <Armed key={leave.id}><div className="ec-vote">
        {action("Setuju", { type: "leave-vote", proposal: leave.id, agree: true })}
        {action("Tolak", { type: "leave-vote", proposal: leave.id, agree: false }, true)}
      </div></Armed>
      : <p className="ec-hint">Jawabanmu: {leave.mine ? "setuju" : "tolak"}.</p>}
  </section>;

  // Repeated inside each clocked sheet: what is on the page is behind the backdrop.
  const sheetError = <>
    {error && <p className="ec-error" role="alert">{error}</p>}
    {voteBox}
  </>;

  let tray = null;
  if (staged) {
    tray = <>
      <b>Selesaikan pilihanmu</b>
      {pickButton}
    </>;
  } else if (picked.length > 0) {
    const one = picked.length === 1 ? picked[0]! : null;
    tray = <>
      <b className="ec-pick-name">{draft?.combo ? comboLabel(draft.combo) : one ? `${CARDS[one.type].name}${one.type === "clone" && draft?.type ? ` (${CARDS[draft.type].name})` : ""}` : `${picked.length} kartu`}</b>
      <p className="ec-hint">{blocked ?? (one?.type === "bomb" ? "Tersimpan diam-diam. Kalau Streaking Cat lepas, Cat ini meledak." : me && !me.alive && one && !isNow(one.type) && one.type !== "nope" ? "Kamu gugur: hanya Nope dan kartu NOW yang bisa dimainkan." : one ? cardText(one.type === "clone" && draft?.type ? draft.type : one.type, table.recipe, table.custom, table.players.length) : !myTurn && !offTurn ? "Kartu dan kombo hanya bisa dimainkan di giliranmu." : draft?.combo ? "" : "Kartu ini belum membentuk kombo.")}</p>
      {draft && (choosing ? pickButton : action(confirmLabel, move))}
      {giving && one && action(`Berikan ke ${nameOf(pending!.actorId)}`, { type: "give", cardId: one.id })}
      <button type="button" className="ec-ghost ec-cancel" onClick={clear}>Batal</button>
      {myTurn && draft && !blocked && <p className="ec-hint ec-drag-hint">Bisa juga seret kartu ke meja atau ketuk dua kali.</p>}
    </>;
  } else if (giving) {
    tray = <b>Ketuk satu kartu untuk diberikan ke {who(pending!.actorId)}.</b>;
  }

  const handLabel = hidden ? `Tampilkan kartu (${view.hand.length})` : "Sembunyikan kartu";

  const edition = editionLine(table);
  // With a TV on the table, the phone only holds cards and decisions: the players, piles, and announcements are over there.
  const onTv = !!view.tvConnected;
  const marks = (items: typeof view.marked) => items.length > 0 && <section className="ec-marks" aria-label="Kartu bertanda">
    <p>Kartu bertanda</p>
    <ul>{items.map(({ playerId, card }) => <li key={card.id}>
      <CardFace type={card.type} cardId={card.id} small quiet />
      <span><b>{who(playerId)}</b>{CARDS[card.type].name}</span>
    </li>)}</ul>
  </section>;

  return <StandIns ids={view.standIns}><main className={reveal && !onTv ? "ec-theme ec-game is-revealing" : "ec-theme ec-game"}>
    <header className="ec-nav">
      <div className="ec-title">
        <h1>Exploding Cat</h1>
        <p><span className="ec-sr">Edisi: </span>{edition}</p>
      </div>
      <NavMenu>
        <button type="button" onClick={() => setPanel("log")}>Log permainan</button>
        <button type="button" onClick={() => setPanel("rules")}>Aturan</button>
        <button type="button" onClick={() => { setMuted(!muted); setMutedState(!muted); }}>{muted ? "Nyalakan suara" : "Matikan suara"}</button>
        {view.isHost && !over && <button type="button" disabled={busy || !!leave || cooldown > 0 || !lobbyFits} onClick={() => setAsking(true)}>Kembali ke lobi</button>}
      </NavMenu>
    </header>

    {!onTv && <div className="ec-order">
      <TurnArrow direction={table.direction ?? 1} />
      {/* Zombie Kittens: the eliminated may come back, so they keep their seat, greyed. */}
      <ul className="ec-players" aria-label="Urutan pemain">{table.players.filter((player) => player.alive || zombie).map((player) => <li key={player.id} aria-current={player.id === view.waitingOnId || undefined}>
        <span className={`ec-player${player.id === view.waitingOnId ? " is-turn" : ""}${targetId === player.id ? " is-target" : ""}${player.alive ? "" : " is-dead"}`}>
          <b data-seat={seatOf(player.id)}><i className="ec-swatch" aria-hidden="true" />{who(player.id)}<BotTag id={player.id} /></b>
          {!player.alive && <span className="ec-dead-cat">Gugur</span>}
          <span>{player.handCount} kartu{player.cursed ? ", terkutuk" : ""}{table.stash?.ownerId === player.id ? `, mahkota (${table.stash.count})` : ""}{player.barking ? ", Barking Kitten" : ""}{player.takeThat ? ", I'll Take That" : ""}</span>
        </span>
      </li>)}</ul>
    </div>}

    {/* One column on a desktop; on a phone the wrapper takes no part in the layout. */}
    <div className="ec-main">
      <section className={`ec-status ${urgency}`}>
        <p><b role="status">{line(statusOf)}</b>{table.deadline !== null && !untimed && <span className="ec-seconds">{seconds} dtk</span>}</p>
        {/* Keeps its height without a clock, so the table below does not move when one starts. */}
        {bar ?? <span className="ec-countdown is-idle" aria-hidden="true" />}
        {phase === "pending" && <p>{playedLine}</p>}
        {!onTv && table.log.length > 0 && phase !== "pending" && <p className="ec-last">{line((name) => describeEvent(table.log.at(-1)!, name))}</p>}
      </section>

      {held && <p className="ec-hint">Giliran ditahan {Math.ceil(holdMs / 1000)} dtk setelah Zombie Kitten. Kartu NOW dan Nope tetap bisa dimainkan.</p>}

      {(error ?? offline) && <p className="ec-error" role="alert">{error ?? offline}</p>}

      {/* Said once, when an attack lands on this player; the count is in the notice. */}
      <p className="ec-sr" aria-live="polite">{attackedBy ? `${nameOf(attackedBy)} menyerangmu.` : ""}</p>
      {onTv && <div className="ec-remote">
        <p><b>{table.drawPileCount}</b> kartu di tumpukan, risiko <b>{danger}%</b><br />Buangan teratas: <b>{top ? CARDS[top.type].name : "belum ada"}</b></p>
      </div>}
      {me?.takeThat && onTv && <p className="ec-hint">I&apos;ll Take That di depanmu: kartu yang kamu tarik berikutnya menjadi milik {who(me.takeThat.by)}.</p>}
      {/* The TV leaves out a cursed player's marks, so the others still see them here. */}
      {onTv && marks(view.marked.filter(({ playerId }) => playerId !== view.meId && table.players.some((player) => player.id === playerId && player.cursed)))}
      {!onTv && <div className="ec-board">
      <section className="ec-table" aria-label="Meja">
        {attack && <AttackBanner notice={attack} mine={attack.victimId === view.meId} who={who} />}
        {/* Left of the pile: the risk and the count, so the pile card carries no number and the table gains no row. */}
        <div className="ec-side">
          <RiskGauge percent={danger} label={table.imploding ? "Risiko tarikan maut" : "Risiko menarik Exploding Cat"} />
          <p className="ec-count"><b>{table.drawPileCount}</b> kartu</p>
        </div>
        <div className="ec-draw">
          <button type="button" className={table.implodingOnTop ? "ec-deck is-face-up" : held ? "ec-deck is-off" : "ec-deck"} disabled={!myTurn || busy || held} aria-label={table.implodingOnTop ? `${myTurn ? "Tarik kartu" : "Tumpukan"}: ${CARDS.imploding.name}` : myTurn && !held ? "Tarik kartu" : "Tumpukan tarik"} onClick={() => void send({ type: "draw" })}>
            {table.implodingOnTop ? <CardFace type="imploding" quiet /> : null}
          </button>
          {mixing !== null && <ShufflingPile key={mixing} />}
          {/* Always a line, so both piles stay level. */}
          <span>{table.implodingOnTop && !myTurn ? "Di atas!" : myTurn && !held ? "Tarik Kartu" : "Tarik"}</span>
        </div>
        <div className="ec-discard">
          {top ? <CardFace key={top.id} type={top.type} cardId={top.id} quiet button={{ type: "button", "aria-label": `Penjelasan ${CARDS[top.type].name}`, "aria-expanded": about === top.id, onClick: (event) => { event.currentTarget.focus(); setAbout(about === top.id ? null : top.id); }, onBlur: () => setAbout(null), onKeyDown: (event) => { if (event.key === "Escape") setAbout(null); } }} /> : <span className="ec-empty">Belum ada</span>}
          <span className="ec-pile-name"><span className="ec-sr">Buang: </span>{top ? CARDS[top.type].name : "Buang"}</span>
          {top && about === top.id && <span role="status" className="ec-tip">{cardText(top.type, table.recipe, table.custom, table.players.length)}</span>}
        </div>
      </section>

      {table.implodingFaceUp && <p className="ec-hint">{CARDS.imploding.name} terbuka ada di tumpukan. Yang menariknya gugur.</p>}
      {me?.takeThat && <p className="ec-hint">I&apos;ll Take That di depanmu: kartu yang kamu tarik berikutnya menjadi milik {who(me.takeThat.by)}.</p>}
      {bombsOnTop > 0 && <p className="ec-hint">Semua tahu: {bombsOnTop} kartu teratas adalah {CARDS.bomb.name}.</p>}
      <div className="ec-aside">
        {table.profile === "good-vs-evil" && <CharmStrip playmat={table.playmat} />}
        {marks(view.marked)}
      </div>
      </div>}
      {!onTv && stealFrom && !view.pick && <section className="ec-watch" aria-label="Pengambilan kartu">
        <p>{who(pending!.actorId)} sedang memilih kartu dari {who(stealFrom.id)}.</p>
        <CardBacks count={stealFrom.handCount} />
      </section>}
      {duelSlots && !onTv && <section className="ec-watch" aria-label="Armageddon">
        <p>{line((name) => (phase === "duel-place" ? `${name(duelists![0])} mengatur Godcat dan Devilcat.` : `${name(duelists![1])} memilih tukar atau tidak.`))}</p>
        {duelSlots}
      </section>}
      {!onTv && over && out.length > 0 && <p className="ec-hint">Gugur: {line((name) => out.map((player) => name(player.id)).join(", "))}</p>}
      {peekKey && seenPeek === peekKey && <button type="button" className="ec-ghost" onClick={() => setSeenPeek("")}>Lihat intipanmu lagi</button>}
      {view.isHost && !over && !leave && cooldown > 0 && <p className="ec-hint">Ajakan tidak lolos. Coba lagi dalam {cooldown} dtk.</p>}
    </div>

    <div className="ec-toasts">
      {hitNote && !over && <div className="ec-got is-hit" role="status" key={`hit-${hitNote.playId}`}>
        <p><b>{hitNote.title}</b><span>{hitNote.text}</span></p>
      </div>}
      {notice && <div className="ec-got" role="status" key={got!.seq}>
        <CardFace type={got!.card.type} cardId={got!.card.id} small quiet />
        <p><span>{line((name) => receivedNotice(got!, name).line)}</span><b>{notice.name}</b></p>
      </div>}
      {taken && <div className="ec-got" role="status" key={`lost-${lost!.seq}`}>
        {!hidden && <CardFace type={lost!.card.type} cardId={lost!.card.id} small quiet />}
        <p><span>{line((name) => lostNotice(lost!, hidden, name).line)}</span><b>{taken.name}</b><span>{line((name) => lostNotice(lost!, hidden, name).tail)}</span></p>
      </div>}
      {shown && !onTv && <div className="ec-got is-shown" role="status" key={`shown-${shown.seq}`}>
        <div>
          <p><b>Diperlihatkan ke semua</b>{shownBy && <span>oleh {who(shownBy)}</span>}<span>Nomor 1 ditarik pertama.</span></p>
          <ol className="ec-future">{shown.cards.map((type, index) => <li key={index}>
            <span className="ec-future-num" aria-hidden="true">{index + 1}</span>
            <CardFace type={type} small quiet />
            <span>{CARDS[type].name}</span>
          </li>)}</ol>
        </div>
        <button type="button" className="ec-ghost ec-close" aria-label="Tutup" onClick={() => setShown(null)}><CloseIcon /></button>
      </div>}
    </div>
    {reveal && !onTv && <DuelReveal duel={reveal} who={who} />}

    <div className="ec-bottom">
      {!silent && nopeDialogOpen({ canNope, hitOpen, answering: answering !== "" && answering === nopeKey }) && <NopeDialog text={line((name) => nopeLine(pending!, view.meId, name))} seconds={seconds} state={urgency} deadline={bar}>
        {error && <p className="ec-error" role="alert">{error}</p>}
        {blind && chosenAt < 0 && <p className="ec-hint">Pilih dulu satu kartu tertutup di bawah.</p>}
        <Armed key={nopeKey}><div className="ec-vote">
          {blind
            ? action("Coba sebagai Nope", withChosen((cardId) => ({ type: "nope", cardId, playId: pending!.id, nopes: pending!.nopes })))
            : action(nopeLabel, { type: "nope", cardId: nope!.id, playId: pending!.id, nopes: pending!.nopes })}
          {action("Tidak", pass, true)}
        </div></Armed>
      </NopeDialog>}
      {silent && !busy && answering !== nopeKey && <After key={nopeKey} ms={AUTO_PASS_MS} run={() => answer(pass!)} />}
      {voteBox}
      {blind && acting && !over && blind.length > 0 && sheet !== "decision" && <section className="ec-tray ec-curse" aria-label="Tanganmu tertutup">
        <p><b>Kamu terkutuk</b> ({blind.length} kartu) sampai berhasil menarik kartu.{myTurn || !me!.alive ? " Yang tidak bisa dimainkan hangus." : ""}</p>
        {blindBacks(setChosenId)}
        {(myTurn || (!me!.alive && phase === "turn")) && action("Mainkan kartu tertutup", held && me!.alive ? null : withChosen((cardId) => ({ type: "play", cardId })))}
        {giving && action(`Berikan ke ${nameOf(pending!.actorId)}`, withChosen((cardId) => ({ type: "give", cardId })))}
      </section>}
      {myTurn && me?.barking && table.players.some((player) => player.id !== view.meId && player.alive && player.barking) && <section className="ec-tray" aria-label="Barking Kitten terbuka">
        <p>Barking Kitten-mu terbuka. Mainkan ke pemain yang juga memilikinya (tidak bisa di-Nope).</p>
        {table.players.filter((player) => player.id !== view.meId && player.alive && player.barking).map((player) => <span key={player.id} className="ec-sheet-wrap">{action(`Mainkan ke ${nameOf(player.id)}`, held ? null : { type: "play", cardId: me.barking!.id, targetId: player.id })}</span>)}
      </section>}
      {tray && <section className="ec-tray is-pick">{tray}</section>}
      {me && !me.alive && phase !== "game-over" && <p className="ec-tray">{zombie ? "Kamu gugur. Nope dan kartu NOW masih bisa kamu mainkan, dan Zombie Kitten bisa menghidupkanmu." : "Kamu gugur. Tonton sampai selesai."}</p>}
      {((me?.alive && !over) || view.hand.length > 0 || nopeSetting) && <div className="ec-hand-bar">
        {nopeSetting && <label className="ec-autopass" title="Kalau kartunya bukan untukmu, jawaban Tidak terkirim sendiri sesudah 1 detik."><input type="checkbox" checked={autoPass} onChange={toggleAutoPass} />Nope untukku saja</label>}
        {view.hand.length > 0 && <button type="button" className="ec-ghost ec-toggle" aria-expanded={!hidden} aria-label={handLabel} title={handLabel} disabled={giving} onClick={() => { if (!hidden) clear(); setHandHidden(!hidden); }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={hidden ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"} /></svg>
          {hidden && <b aria-hidden="true">{view.hand.length}</b>}
        </button>}
        {me?.alive && !over && <button type="button" className={onTv ? "ec-button ec-bar-draw is-remote" : "ec-button ec-bar-draw"} disabled={!myTurn || busy || held} onClick={() => void send({ type: "draw" })}>Tarik Kartu</button>}
      </div>}
      {!hidden && !blind && <Hand moment={moment} cards={shownHand} selected={selected} partners={partners} marked={myMarks} tappedId={tappedId} onTap={tap} dropHint={dropHint}
        onPlay={(cardId) => play(cardId, selected)} />}
    </div>

    {sheet === null && pickOpen && <Sheet center title={pickLabel} deadline={bar} onClose={() => setPicker({ key: pickKey, open: false })}>
      {sheetError}
      {draft?.needsMimic && chips("Godcat sebagai", charmChoices(table.profile).map((type) => [type, CARDS[type].name] as [CardType, string]), mimic, (type) => { setMimic(type); setChoice({}); })}
      {choiceFields}
      {action(confirmLabel, staged ? (needs.every((key) => chosen[key]) ? { type: "choose-target", ...chosen } : null) : move)}
    </Sheet>}

    {sheet === "decision" && phase === "pick" && view.pick && <Sheet title={<>Ambil satu kartu dari {who(view.pick.targetId)}</>} deadline={bar}>
      {sheetError}
      <p>{view.pick.charmAt === null ? "" : "Punggung emas adalah Godcat. "}{view.pick.marked.length > 0 ? "Kartu bertanda terlihat. " : ""}{timeLeft(`Waktumu ${seconds} dtk.`)}</p>
      {/* The sheet opens unasked, over the hand: a tap already on its way must not choose. */}
      <Armed><CardBacks count={view.pick.count} charmAt={view.pick.charmAt} marks={view.pick.marked} disabled={busy} onPick={(index) => void send({ type: "pick-card", index })} /></Armed>
    </Sheet>}

    {sheet === "decision" && depositing && <Sheet title={pending?.type === "potluck" || pending?.type === "feed-dead" || pending?.type === "grave-robber" ? CARDS[pending.type].name : "Garbage Collection"} deadline={bar}>
      {sheetError}
      <p>Pilih satu kartu untuk {pending?.type === "potluck" ? "ditaruh di atas tumpukan" : pending?.type === "feed-dead" ? <>diberikan ke {who(pending.targetId!)}</> : "masuk ke tumpukan"}.{timeLeft(` Waktumu ${seconds} dtk; kalau habis, dipilih acak.`)}</p>
      {blind ? blindBacks(setChosenId) : <ul className="ec-choose" aria-label="Kartumu">{shownHand.filter((card) => pending?.type !== "feed-dead" || card.type !== "bomb").map((card) => <li key={card.id}>
        <CardFace type={card.type} cardId={card.id} small quiet selected={chosenId === card.id} marked={myMarks.has(card.id)} button={{ "aria-label": CARDS[card.type].name, onClick: () => setChosenId(card.id) }} />
        <span aria-hidden="true">{CARDS[card.type].name}</span>
      </li>)}</ul>}
      {action("Setor kartu ini", chosenId && (blind ? chosenAt >= 0 : view.hand.some((card) => card.id === chosenId)) ? { type: "garbage", cardId: chosenId, playId: pending!.id } : null)}
    </Sheet>}

    {sheet === "decision" && phase === "defuse" && <Sheet title={table.danger?.source === "barking" ? "Barking Kitten menemukanmu!" : table.danger?.source !== "bomb" ? "Kamu memegang Devilcat!" : table.danger.handed ? "Kamu menerima Exploding Cat!" : table.danger.fromHand ? "Exploding Cat di tanganmu meledak!" : "Kamu menarik Exploding Cat!"} deadline={bar}>
      {sheetError}
      <div className="ec-boom">{table.danger?.source === "bomb" ? <CardFace type={table.danger.bomb.type} cardId={table.danger.bomb.id} quiet /> : <CardFace type={table.danger?.source === "barking" ? "barking" : "burnt-charm"} quiet />}</div>
      <p>{untimed ? "Selamatkan dirimu." : `Selamatkan dirimu dalam ${seconds} detik.`}</p>
      {blind ? <>
        <p className="ec-hint">Kamu terkutuk: buka kartu satu per satu sampai menemukan {zombie ? "Zombie Kitten" : "Defuse"}. Kartu lain hangus.</p>
        {blindBacks(setChosenId)}
        {action("Buka kartu ini", withChosen((cardId) => ({ type: "defuse", cardId })))}
      </> : defuseCards(view.hand, under, ownTurn).map((card) => <span key={card.id} className="ec-sheet-wrap">{action(`Pakai ${CARDS[card.type].name}`, { type: "defuse", cardId: card.id })}</span>)}
      {zombie && dead.length > 0 && <p className="ec-hint">Zombie Kitten juga menghidupkan satu pemain yang gugur.</p>}
      {action("Menyerah", { type: "give-up" }, true)}
    </Sheet>}

    {/* Keyed by the card: after a revival several go back in a row, each picked afresh. */}
    {sheet === "decision" && phase === "reinsert" && table.danger?.source === "bomb" && <ReinsertSheet key={table.danger.bomb.id} count={table.drawPileCount} seconds={untimed ? null : seconds} busy={busy} deadline={bar} error={sheetError}
      card={table.danger.bomb.type} more={table.danger.also?.length ?? 0} onSend={(position) => void send({ type: "reinsert", position })} />}

    {sheet === "decision" && phase === "revive" && <Sheet title="Hidupkan siapa?" deadline={bar}>
      {sheetError}
      <p>Zombie Kitten menghidupkan satu pemain. Setelah itu kamu menyelipkan Cat-mu dan Cat miliknya.{timeLeft(` Waktumu ${seconds} dtk; kalau habis, dipilih acak.`)}</p>
      <ul className="ec-targets" aria-label="Pemain gugur">{dead.map((player) => <li key={player.id}>
        <button type="button" className={`ec-player is-pickable${choice.targetId === player.id ? " is-target" : ""}`} aria-pressed={choice.targetId === player.id} onClick={() => setChoice({ targetId: player.id })}>
          <b data-seat={seatOf(player.id)}><i className="ec-swatch" aria-hidden="true" />{who(player.id)}</b>
          <span>{player.handCount} kartu</span>
        </button>
      </li>)}</ul>
      {action(choice.targetId ? `Hidupkan ${nameOf(choice.targetId)}` : "Hidupkan", dead.some((player) => player.id === choice.targetId) ? { type: "revive", targetId: choice.targetId! } : null)}
    </Sheet>}

    {sheet === "decision" && phase === "dig" && view.peek?.[0] && <Sheet title={CARDS["dig-deeper"].name} deadline={bar}>
      {sheetError}
      <CardFace type={view.peek[0].type} cardId={view.peek[0].id} quiet />
      <p className="ec-card-name">{CARDS[view.peek[0].type].name}</p>
      <p>Ini kartu teratas.{timeLeft(` Waktumu ${seconds} dtk; kalau habis, kartu ini diambil.`)}</p>
      {action("Ambil kartu ini", { type: "dig", choice: "keep" })}
      {action("Kembalikan, ambil di bawahnya", { type: "dig", choice: "deeper" }, true)}
    </Sheet>}

    {sheet === "decision" && phase === "bury" && view.held && <ReinsertSheet count={table.drawPileCount} seconds={untimed ? null : seconds} busy={busy} deadline={bar} error={sheetError}
      bury={<div className="ec-bury"><CardFace type={view.held.type} cardId={view.held.id} quiet /><p className="ec-card-name">{CARDS[view.held.type].name}</p></div>}
      onSend={(position) => void send({ type: "bury", position })} />}

    {sheet === "decision" && phase === "alter" && view.peek && <FutureSheet key={view.peek.map((card) => card.id).join()} title="Susun kartu teratas" cards={view.peek} deadline={bar} error={sheetError} hand={hidden ? null : shownHand}
      seconds={untimed ? null : seconds}
      save={{ busy, send: (cardIds) => { setSeenPeek(peekIds); void send({ type: "reorder", cardIds }); } }} />}

    {sheet === "peek" && sight && <Sheet center title={CARDS.clairvoyance.name} onClose={() => setSight(null)}>
      <p>{sightLine(sight)}</p>
      <p className="ec-hint">Hanya kamu yang tahu, dan hanya seperti saat dilihat: tarikan atau kocokan mengubahnya.</p>
    </Sheet>}
    {sheet === "peek" && !sight && <FutureSheet title={table.log.at(-1)?.kind === "share" && (table.log.at(-1)!.targetId === view.meId || table.log.at(-1)!.playerId === view.meId) ? CARDS["share-future"].name : "Hanya kamu yang melihat"} cards={view.peek!} error={sheetError} hand={hidden ? null : shownHand} deadline={bar} seconds={mine && !untimed ? seconds : null} onClose={() => setSeenPeek(peekKey)} />}

    {sheet === "decision" && phase === "heck" && view.held && <Sheet title="Kartu dari dasar" deadline={bar}>
      {sheetError}
      <CardFace type={view.held.type} quiet />
      <p className="ec-card-name">{CARDS[view.held.type].name}</p>
      {!untimed && <p>Waktumu {seconds} dtk.</p>}
      {action("Simpan di tangan", { type: "place-held", choice: "keep" })}
      {action("Taruh di atas tumpukan", { type: "place-held", choice: "top" }, true)}
    </Sheet>}

    {sheet === "decision" && phase === "duel-place" && duelists && <Sheet title="Armageddon: atur kartunya" deadline={bar}>
      {sheetError}
      <p>Pilih yang di depanmu. {who(duelists[1])} mendapat yang lain.{timeLeft(` Waktumu ${seconds} dtk.`)}</p>
      <DuelPlace target={nameOf(duelists[1])} shown={who(duelists[1])} busy={busy} onPlace={(keep) => void send({ type: "place-charms", keep })} />
    </Sheet>}

    {sheet === "decision" && phase === "duel-swap" && <Sheet title="Armageddon: tukar kartu?" deadline={bar}>
      {sheetError}
      {duelSlots}
      <p>Kartu di depanmu tertutup. Tukar dengan milik lawan?{timeLeft(` Waktumu ${seconds} dtk.`)}</p>
      {action("Tukar", { type: "answer-duel", swap: true })}
      {action("Biarkan", { type: "answer-duel", swap: false }, true)}
    </Sheet>}

    {/* Held back wherever an optional panel would be: nothing may cover the Nope button or the hand of a Favor. */}
    {asking && lobbyFits && !pickOpen && !hitOpen && !boomOpen && !over && !leave && <Sheet center title="Kembali ke lobi?" onClose={() => setAsking(false)}>
      <p>{humans === 1 ? "Permainan berakhir sekarang, tanpa pemenang dan poin." : `Pemain lain diminta setuju. Perlu lebih dari separuh dari ${humans} pemain dalam 30 detik; ${refusalsToCancel(humans)} penolakan membatalkan.`}</p>
      <button type="button" className="ec-button" disabled={busy} onClick={() => { setAsking(false); void send({ type: "leave-propose" }); }}>{humans === 1 ? "Ya, ke lobi" : "Ya, ajukan"}</button>
    </Sheet>}

    {hitOpen && hit && <Sheet center title={`Kamu terkena ${hitName}`} deadline={bar} onClose={() => setClosedHit(hitKey)}>
      {sheetError}
      <div className="ec-hit">{hit.type && <CardFace type={hit.type} quiet />}<p>{hitText}</p></div>
      <Armed key={hitKey}><div className="ec-hit-actions">{canNope
        ? <>
          <p><b>Kamu bisa Nope.</b> Waktumu {seconds} dtk.</p>
          {blind
            ? <button type="button" className="ec-button" onClick={() => setClosedHit(hitKey)}>Pilih kartu tertutup</button>
            : action(nopeLabel, { type: "nope", cardId: nope!.id, playId: table.pending!.id, nopes: table.pending!.nopes })}
          <button type="button" className="ec-ghost" disabled={busy} onClick={() => { setClosedHit(hitKey); if (pass) answer(pass); }}>Tidak</button>
        </>
        : <button type="button" className="ec-button" disabled={busy} onClick={() => { setClosedHit(hitKey); if (pass) answer(pass); }}>Mengerti</button>}</div></Armed>
    </Sheet>}

    {boomOpen && !pickOpen && me?.bomb && <Sheet center announce title={`Kamu terkena ${CARDS[me.bomb.type].name}!`} onClose={() => setBoom(false)}>
      <div className="ec-boom"><CardFace type={me.bomb.type} cardId={me.bomb.id} quiet /></div>
      <p>Kamu gugur.</p>
    </Sheet>}

    {over && <Sheet center announce title={verdict}>
      {!table.winnerId && <p>Kembali ke lobi disetujui. Tidak ada pemenang dan poin.</p>}
      {me?.bomb && <div className="ec-boom"><CardFace type={me.bomb.type} cardId={me.bomb.id} /></div>}
      <AutoReturnNotice onReturn={() => router.push(`/room/${roomCode}`)} />
    </Sheet>}

    {sheet === "panel" && panel === "log" && <Sheet title="Log permainan" onClose={() => setPanel(null)}>
      <ol className="ec-log" reversed>{[...table.log].reverse().map((event) => <li key={event.seq}>{line((name) => describeEvent(event, name))}</li>)}</ol>
    </Sheet>}
    {sheet === "panel" && panel === "rules" && <RulesSheet gameName="Exploding Cat" quick={quickRules(table.recipe, table.custom, table.players.length)} sections={ruleSections(table.recipe, table.custom, table.players.length)} onClose={() => setPanel(null)} />}
  </main></StandIns>;
}
