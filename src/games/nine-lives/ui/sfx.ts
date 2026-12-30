"use client";

import { useSyncExternalStore } from "react";
import pack from "@/games/nine-lives/sfx/sfx-pack.json";

/** Table sounds (the room speaker: TV, or the host phone without a TV) and personal phone sounds (select, turn, gain, robbed). */
export const SFX_KEYS = ["card-play", "card-draw", "skip", "reverse", "set", "steal-armed", "warning", "bust", "loot", "win", "turn", "select", "gain", "robbed"] as const;
export type SfxKey = (typeof SFX_KEYS)[number];

const STORAGE_KEY = "pq-nine-lives-sound";
const VOLUME = Object.fromEntries(pack.items.map((item) => [item.key, item.volume])) as Partial<Record<SfxKey, number>>;
const srcOf = (key: SfxKey) => `/audio/nine-lives/sfx/${key}.mp3`;
export const SFX_URLS = () => SFX_KEYS.map(srcOf);

type Entry = AudioBuffer | "missing" | Promise<void>;

/** A short synthesized stand-in, used when the ElevenLabs file is not there (not generated yet, or failed to load). */
function synth(ctx: AudioContext, key: SfxKey, at: number) {
  const out = ctx.createGain();
  out.gain.value = 0.22;
  out.connect(ctx.destination);
  const tone = (type: OscillatorType, from: number, to: number, start: number, length: number, level = 1) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at + start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + start + length);
    gain.gain.setValueAtTime(0.0001, at + start);
    gain.gain.exponentialRampToValueAtTime(level, at + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + start + length);
    osc.connect(gain).connect(out);
    osc.start(at + start);
    osc.stop(at + start + length + 0.02);
  };
  const noise = (start: number, length: number, filterFrom: number, filterTo: number, level = 1) => {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFrom, at + start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), at + start + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, at + start);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + start + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(at + start);
  };
  switch (key) {
    case "card-play": noise(0, 0.09, 2600, 600, 1.4); tone("sine", 160, 80, 0, 0.08, 0.6); break;
    case "card-draw": noise(0, 0.16, 5000, 1200, 0.9); break;
    case "skip": tone("sine", 400, 1500, 0, 0.25); break;
    case "reverse": tone("sine", 1300, 320, 0, 0.2); tone("sine", 320, 1300, 0.2, 0.22); break;
    case "set": [880, 1320, 1760].forEach((hz, index) => tone("triangle", hz, hz, index * 0.07, 0.16)); break;
    case "steal-armed": [220, 196, 247].forEach((hz, index) => tone("square", hz, hz, index * 0.12, 0.09, 0.4)); break;
    case "warning": tone("sine", 95, 55, 0, 0.18, 1.4); tone("sine", 95, 55, 0.24, 0.2, 1.4); break;
    case "bust": noise(0, 0.7, 1800, 90, 1.6); tone("sine", 130, 35, 0, 0.6, 1.2); break;
    case "loot": for (let index = 0; index < 7; index += 1) tone("triangle", 1900 + (index % 3) * 300, 1700 + (index % 3) * 300, index * 0.06, 0.12, 0.6); break;
    case "turn": tone("sine", 660, 660, 0, 0.13); tone("sine", 990, 990, 0.13, 0.2); break;
    case "select": noise(0, 0.05, 4000, 1500, 0.6); break;
    case "gain": tone("sine", 1320, 1320, 0, 0.08, 0.7); tone("sine", 1980, 1980, 0.08, 0.25, 0.7); break;
    case "robbed": [392, 370, 349, 311].forEach((hz, index) => tone("sawtooth", hz, hz * 0.97, index * 0.18, index === 3 ? 0.45 : 0.16, 0.25)); break;
    case "win": [523, 659, 784, 1047].forEach((hz, index) => tone("triangle", hz, hz, index * 0.14, index === 3 ? 0.6 : 0.16)); break;
  }
}

/**
 * Plays the Nine Lives sound effects: the ElevenLabs files when present, otherwise the synthesized stand-ins. Browsers
 * only allow sound after a tap, so screens call `unlock()` from a user gesture. The mute choice is kept per device.
 */
class SfxEngine {
  private ctx: AudioContext | null = null;
  private readonly entries = new Map<SfxKey, Entry>();
  private readonly listeners = new Set<() => void>();
  muted = typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY) === "off";

  private context() {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    this.ctx = Ctor ? new Ctor() : null;
    return this.ctx;
  }

  get ready() { return this.ctx?.state === "running"; }

  async unlock() {
    const ctx = this.context();
    if (!ctx) return;
    if (ctx.state !== "running") await ctx.resume().catch(() => undefined);
    for (const key of SFX_KEYS) this.load(key);
    this.emit();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    window.localStorage.setItem(STORAGE_KEY, muted ? "off" : "on");
    if (!muted) void this.unlock();
    this.emit();
  }

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  snapshot = () => `${this.muted ? "muted" : "on"}|${this.ready ? "ready" : "locked"}`;
  private emit() { for (const listener of this.listeners) listener(); }

  private load(key: SfxKey) {
    const ctx = this.ctx;
    if (!ctx || this.entries.has(key)) return;
    const loading = fetch(srcOf(key))
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => { this.entries.set(key, buffer); }, () => { this.entries.set(key, "missing"); });
    this.entries.set(key, loading);
  }

  private start(ctx: AudioContext, key: SfxKey, at: number) {
    const entry = this.entries.get(key);
    if (entry instanceof AudioBuffer) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = entry;
      gain.gain.value = VOLUME[key] ?? 0.7;
      source.connect(gain).connect(ctx.destination);
      source.start(at);
    } else {
      synth(ctx, key, at);
    }
  }

  play(key: SfxKey, delayMs = 0) {
    const ctx = this.ctx;
    if (this.muted || !ctx || ctx.state !== "running") return;
    this.load(key);
    const at = ctx.currentTime + delayMs / 1000;
    const entry = this.entries.get(key);
    if (entry instanceof Promise) void entry.then(() => this.start(ctx, key, Math.max(ctx.currentTime, at)));
    else this.start(ctx, key, at);
  }
}

let engine: SfxEngine | null = null;
export const sfx = () => (engine ??= new SfxEngine());

/** Muted / ready state for the sound buttons. */
export function useSfxState() {
  const value = useSyncExternalStore((listener) => sfx().subscribe(listener), () => sfx().snapshot(), () => "on|locked");
  const [muted, ready] = value.split("|");
  return { muted: muted === "muted", ready: ready === "ready" };
}
