"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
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

/**
 * On each new bust, chips fly from the robbed player (their color) and from the Pot (gold) into the receiver, then the
 * receiver pulses. Targets are found inside `scope` by `data-nl-player` / `data-nl-pot`, so the phone and the TV can
 * share one page (the dev bench). Uses the Web Animations API: no React re-render per frame.
 */
export function LootFlight({ pub, scope }: { pub: NineLivesPublicState; scope: RefObject<HTMLElement | null> }) {
  const bust = pub.phase === "BUST_ANIMATION" ? pub.lastBust : null;
  const key = bust ? `${bust.bustPlayerId}@${pub.phaseDeadlineAt ?? ""}` : null;
  const [baseline] = useState(key);
  const played = useRef<string | null>(baseline);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!bust || !key || played.current === key) return;
    played.current = key;
    const root = scope.current;
    const host = layer.current;
    if (!root || !host || reducedMotion()) return;
    const find = (selector: string) => [...root.querySelectorAll(selector)].find((element) => center(element).visible) ?? null;
    const receiver = find(`[data-nl-player="${bust.receiverPlayerId}"]`);
    if (!receiver) return;
    const to = center(receiver);
    const victim = bust.victimPlayerId && bust.stolenScoreCards > 0 ? find(`[data-nl-player="${bust.victimPlayerId}"]`) : null;
    const pot = bust.sweptDiscardCards > 0 ? find("[data-nl-pot]") : null;
    const victimColor = playerColorHex(pub.players.find((player) => player.id === bust.victimPlayerId)?.color);
    const flights: Array<{ from: { x: number; y: number }; color: string }> = [];
    if (victim) for (let index = 0; index < Math.min(bust.stolenScoreCards, 9); index += 1) flights.push({ from: center(victim), color: victimColor });
    if (pot) for (let index = 0; index < Math.min(bust.sweptDiscardCards, 10); index += 1) flights.push({ from: center(pot), color: "#f59e0b" });
    if (flights.length === 0) return;

    const DURATION = 850;
    const GAP = 90;
    const START = 450;
    victim?.animate([{ transform: "none" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "none" }], { duration: 360, delay: START - 200, iterations: 2 });
    flights.forEach(({ from, color }, index) => {
      const chip = document.createElement("span");
      chip.className = "nl-flight-chip";
      chip.style.left = `${from.x}px`;
      chip.style.top = `${from.y}px`;
      chip.style.background = color;
      chip.textContent = "+1";
      host.appendChild(chip);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const lift = Math.min(160, 60 + Math.abs(dx) * 0.15);
      const animation = chip.animate([
        { transform: "translate(-50%, -50%) scale(.4)", opacity: 0 },
        { transform: "translate(-50%, -50%) scale(1.1)", opacity: 1, offset: 0.12 },
        { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - lift}px)) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.55)`, opacity: 0.2 },
      ], { duration: DURATION, delay: START + index * GAP, easing: "cubic-bezier(.45,0,.25,1)", fill: "both" });
      animation.onfinish = () => chip.remove();
      animation.oncancel = () => chip.remove();
    });
    const landed = START + (flights.length - 1) * GAP + DURATION;
    receiver.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)" }, { transform: "scale(1)" }], { duration: 420, delay: landed - 200, easing: "ease-out" });
  }, [bust, key, pub.players, scope]);

  return <div ref={layer} className="nl-flight-layer" aria-hidden="true" />;
}

const cardBg = (colors: readonly string[]) => (colors.length === 2 ? `linear-gradient(145deg, ${colors[0]}, ${colors[1]})` : colors[0] ?? "#64748b");

/** One flying card from `from` to `to` (viewport points) on the shared flight layer. */
function flyCard(host: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }, options: { className: string; background?: string; delay: number; duration: number; spin: number }) {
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
