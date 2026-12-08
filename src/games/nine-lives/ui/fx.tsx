"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { playerColorHex } from "@/games/nine-lives/theme";
import { ReverseIcon, SkipIcon } from "@/games/nine-lives/ui/card-face";

const BURST_MS = 1900;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Big "SKIP!" / "REVERSE!" in the middle of the screen, once per new effect (`lastEffect.seq`). The effect present on
 * first load is only a baseline, so a refresh or a TV joining late stays quiet.
 */
export function EffectBurst({ pub, viewerId }: { pub: Pick<NineLivesPublicState, "players" | "lastEffect">; viewerId: string | null }) {
  const effect = pub.lastEffect;
  const seq = effect?.seq ?? 0;
  const [baseline] = useState(seq);
  const [done, setDone] = useState(baseline);
  useEffect(() => {
    if (seq === done) return;
    const timer = window.setTimeout(() => setDone(seq), BURST_MS);
    return () => window.clearTimeout(timer);
  }, [seq, done]);
  if (!effect || seq === done) return null;
  const name = (id: string | null) => (id && id === viewerId ? "Kamu" : pub.players.find((player) => player.id === id)?.name ?? "Pemain");
  const skip = effect.kind === "SKIP";
  const sub = skip ? `${name(effect.skippedPlayerId)} dilewati` : effect.direction === 1 ? "Searah jarum jam" : "Berlawanan arah jarum jam";
  return <div key={seq} className={`nl-burst is-${skip ? "skip" : "reverse"}`} role="status" aria-live="polite">
    <span className="nl-burst-card">
      <span className="nl-burst-icon">{skip ? <SkipIcon size={64} label="" /> : <ReverseIcon size={64} label="" />}</span>
      <b>{skip ? "SKIP!" : "REVERSE!"}</b>
      <small>{sub}</small>
    </span>
  </div>;
}

const center = (element: Element) => {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, visible: rect.width > 0 && rect.height > 0 };
};

/** A point in the flight layer's own box (the layer covers the screen; in the /dev bench that is one device frame). */
const within = (host: Element, point: { x: number; y: number }) => {
  const box = host.getBoundingClientRect();
  return { x: point.x - box.left, y: point.y - box.top };
};

const SCENE_MS = 3200;

/** Counts from 0 up to `to` after `delay` ms (used once per scene, so it starts from zero on mount). */
function CountUp({ to, delay, ms = 700 }: { to: number; delay: number; ms?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const timer = window.setTimeout(() => {
      const start = performance.now();
      const duration = reducedMotion() ? 0 : ms;
      const step = (time: number) => {
        const progress = duration === 0 ? 1 : Math.min(1, (time - start) / duration);
        setShown(Math.round(to * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }, delay);
    return () => { window.clearTimeout(timer); window.cancelAnimationFrame(frame); };
  }, [to, delay, ms]);
  return <>{shown}</>;
}

/**
 * The loot transfer as its own scene in the middle of the screen, once per bust: the robbed player and the Pot sit on
 * top with what they lose, chips are drawn from both into the receiver in the center, and the receiver's gain counts up.
 */
export function LootScene({ pub, viewerId }: { pub: NineLivesPublicState; viewerId: string | null }) {
  const bust = pub.phase === "BUST_ANIMATION" ? pub.lastBust : null;
  const key = bust && bust.stolenScoreCards + bust.sweptDiscardCards > 0 ? `${bust.bustPlayerId}@${pub.phaseDeadlineAt ?? ""}` : null;
  const [baseline] = useState(key);
  const [done, setDone] = useState(baseline);
  const victimRef = useRef<HTMLDivElement>(null);
  const potRef = useRef<HTMLDivElement>(null);
  const receiverRef = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const active = key !== null && key !== done;

  useEffect(() => {
    if (!active || !key) return;
    const timer = window.setTimeout(() => setDone(key), SCENE_MS);
    return () => window.clearTimeout(timer);
  }, [active, key]);

  useEffect(() => {
    if (!active || !bust || reducedMotion()) return;
    const host = layer.current;
    const receiver = receiverRef.current;
    if (!host || !receiver) return;
    const to = within(host, center(receiver));
    const color = playerColorHex(pub.players.find((player) => player.id === bust.victimPlayerId)?.color);
    const flights: Array<{ from: { x: number; y: number }; color: string }> = [];
    if (victimRef.current) for (let index = 0; index < Math.min(bust.stolenScoreCards, 9); index += 1) flights.push({ from: within(host, center(victimRef.current)), color });
    if (potRef.current) for (let index = 0; index < Math.min(bust.sweptDiscardCards, 10); index += 1) flights.push({ from: within(host, center(potRef.current)), color: "#f59e0b" });
    const START = 550;
    const GAP = 85;
    const DURATION = 700;
    flights.forEach(({ from, color: background }, index) => {
      const chip = document.createElement("span");
      chip.className = "nl-flight-chip";
      chip.style.left = `${from.x}px`;
      chip.style.top = `${from.y}px`;
      chip.style.background = background;
      chip.textContent = "+1";
      host.appendChild(chip);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const animation = chip.animate([
        { transform: "translate(-50%, -50%) scale(.4)", opacity: 0 },
        { transform: "translate(-50%, -50%) scale(1.1)", opacity: 1, offset: 0.15 },
        { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 30}px)) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.5)`, opacity: 0.1 },
      ], { duration: DURATION, delay: START + index * GAP, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
      animation.onfinish = () => chip.remove();
      animation.oncancel = () => chip.remove();
    });
    const landed = START + Math.max(0, flights.length - 1) * GAP + DURATION;
    receiver.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 420, delay: landed - 150, easing: "ease-out" });
  }, [active, bust, pub.players]);

  if (!active || !bust) return null;
  const name = (id: string | null) => (id && id === viewerId ? "Kamu" : pub.players.find((player) => player.id === id)?.name ?? "Pemain");
  const colorOf = (id: string | null) => playerColorHex(pub.players.find((player) => player.id === id)?.color);
  const gain = bust.stolenScoreCards + bust.sweptDiscardCards;
  const victim = bust.victimPlayerId && bust.stolenScoreCards > 0 ? bust.victimPlayerId : null;
  const chips = Math.min(bust.stolenScoreCards, 9) + Math.min(bust.sweptDiscardCards, 10);
  return <div className="nl-scene" role="status" aria-label={`${name(bust.receiverPlayerId)} mendapat ${gain} poin`}>
    <div className="nl-scene-stage">
      {bust.superSteal && <span className="nl-scene-tag">RAMPAS 9</span>}
      <div className="nl-scene-sources">
        {victim && <div ref={victimRef} className="nl-scene-card is-loss" style={{ "--nl-player": colorOf(victim) } as CSSProperties}><span className="nl-scene-name"><i className="nl-dot" />{name(victim)}</span><b>-{bust.stolenScoreCards}</b><small>poin dirampas</small></div>}
        {bust.sweptDiscardCards > 0 && <div ref={potRef} className="nl-scene-card is-pot"><span className="nl-scene-name">Pot</span><b>+{bust.sweptDiscardCards}</b><small>kartu disapu</small></div>}
      </div>
      <div ref={receiverRef} className="nl-scene-card is-gain" style={{ "--nl-player": colorOf(bust.receiverPlayerId) } as CSSProperties}>
        <span className="nl-scene-name"><i className="nl-dot" />{name(bust.receiverPlayerId)}</span>
        <b>+<CountUp to={gain} delay={550 + Math.max(0, chips - 1) * 85 + 300} /></b>
        <small>Poin</small>
      </div>
    </div>
    <div ref={layer} className="nl-flight-layer" aria-hidden="true" />
  </div>;
}

const cardBg = (colors: readonly string[]) => (colors.length === 2 ? `linear-gradient(145deg, ${colors[0]}, ${colors[1]})` : colors[0] ?? "#64748b");

/** One flying card from `from` to `to` (viewport points) on the shared flight layer. */
function flyCard(host: HTMLElement, start: { x: number; y: number }, end: { x: number; y: number }, options: { className: string; background?: string; delay: number; duration: number; spin: number }) {
  const from = within(host, start);
  const to = within(host, end);
  const card = document.createElement("span");
  card.className = options.className;
  card.style.left = `${from.x}px`;
  card.style.top = `${from.y}px`;
  if (options.background) card.style.background = options.background;
  host.appendChild(card);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const animation = card.animate([
    { transform: "translate(-50%, -50%) scale(.6) rotate(0deg)", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.15 },
    { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - 50}px)) scale(1.05) rotate(${options.spin / 2}deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7) rotate(${options.spin}deg)`, opacity: 0 },
  ], { duration: options.duration, delay: options.delay, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
  animation.onfinish = () => card.remove();
  animation.oncancel = () => card.remove();
}

/**
 * The table in motion: a played card flies from the player to the Pot, then a card back flies from the Deck to that
 * player (the draw). Works where the screen marks `data-nl-deck`, `data-nl-pot`, and `data-nl-player` (the TV).
 */
export function PlayDrawFlight({ pub, scope }: { pub: NineLivesPublicState; scope: RefObject<HTMLElement | null> }) {
  const previous = useRef<NineLivesPublicState | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = pub;
    const root = scope.current;
    const host = layer.current;
    if (!before || !root || !host || reducedMotion()) return;
    const find = (selector: string) => [...root.querySelectorAll(selector)].find((element) => center(element).visible) ?? null;
    const playerEl = pub.lastPlayedByPlayerId ? find(`[data-nl-player="${pub.lastPlayedByPlayerId}"]`) : null;
    const played = pub.topDiscardCard && pub.topDiscardCard.id !== before.topDiscardCard?.id ? pub.topDiscardCard : null;
    const pot = find("[data-nl-pot]");
    if (played && playerEl && pot) flyCard(host, center(playerEl), center(pot), { className: "nl-flight-card", background: cardBg(played.colors), delay: 0, duration: 520, spin: 12 });
    const deck = find("[data-nl-deck]");
    if (pub.cardsDrawnFromPile > before.cardsDrawnFromPile && deck && playerEl) {
      const count = Math.min(4, pub.cardsDrawnFromPile - before.cardsDrawnFromPile);
      for (let index = 0; index < count; index += 1) flyCard(host, center(deck), center(playerEl), { className: "nl-flight-card is-back", delay: 420 + index * 120, duration: 620, spin: -14 });
    }
  }, [pub, scope]);
  return <div ref={layer} className="nl-flight-layer" aria-hidden="true" />;
}

/** A number that rolls to its new value instead of jumping (`delay` lets it wait for the flying chips to land). */
export function TweenNumber({ value, ms = 800, delay = 0 }: { value: number; ms?: number; delay?: number }) {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  useEffect(() => {
    const from = shownRef.current;
    if (from === value) return;
    let frame = 0;
    const startTimer = window.setTimeout(() => {
      const start = performance.now();
      const duration = reducedMotion() ? 0 : ms;
      const step = (time: number) => {
        const progress = duration === 0 ? 1 : Math.min(1, (time - start) / duration);
        const next = Math.round(from + (value - from) * (1 - (1 - progress) ** 3));
        shownRef.current = next;
        setShown(next);
        if (progress < 1) frame = window.requestAnimationFrame(step);
      };
      frame = window.requestAnimationFrame(step);
    }, delay);
    return () => { window.clearTimeout(startTimer); window.cancelAnimationFrame(frame); shownRef.current = value; setShown(value); };
  }, [value, ms, delay]);
  return <>{shown}</>;
}
