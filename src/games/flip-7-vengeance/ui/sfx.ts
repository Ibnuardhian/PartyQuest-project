"use client";

import { useSyncExternalStore } from "react";
import pack from "@/games/flip-7-vengeance/sfx/sfx-pack.json";

/** Table sounds (the room speaker: TV, or the host phone without a TV) and the phone's own turn alert. */
export const SFX_KEYS = ["draw", "play", "stay", "bust", "flip7", "unlucky7", "steal-swap", "turn", "brutal-strike"] as const;
export type SfxKey = (typeof SFX_KEYS)[number];

const STORAGE_KEY = "pq-flip-7-vengeance-sound";
const VOLUME = Object.fromEntries(pack.items.map((item) => [item.key, item.volume])) as Partial<Record<SfxKey, number>>;
const srcOf = (key: SfxKey) => `/audio/flip-7-vengeance/sfx/${key}.mp3`;
export const SFX_URLS = () => SFX_KEYS.map(srcOf);

type Entry = AudioBuffer | "missing" | Promise<void>;

const files = new Map<SfxKey, Promise<ArrayBuffer>>();

function fetchSound(key: SfxKey) {
  let file = files.get(key);
  if (!file) {
    file = fetch(srcOf(key)).then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))));
    files.set(key, file);
    file.catch(() => files.delete(key));
  }
  return file;
}

/** Called from the lobby: the sounds and the game font are on the device before the first card moves. */
export function preloadAssets() {
  for (const key of SFX_KEYS) void fetchSound(key).catch(() => undefined);
  void document.fonts?.load('800 1em "Barlow Condensed"').catch(() => undefined);
}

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
    case "draw": noise(0, 0.08, 4200, 1400, 1); break;
    case "play": noise(0, 0.1, 2400, 500, 1.4); tone("sine", 150, 75, 0, 0.08, 0.6); break;
    case "stay": tone("sine", 440, 440, 0, 0.35, 0.8); break;
    case "bust": noise(0, 0.7, 1800, 90, 1.6); tone("sine", 130, 35, 0, 0.6, 1.2); break;
    case "flip7": [523, 659, 784, 1047].forEach((hz, index) => tone("triangle", hz, hz, index * 0.12, index === 3 ? 0.6 : 0.14)); break;
    case "unlucky7": noise(0, 0.22, 5200, 900, 1.1); break;
    case "steal-swap": tone("sine", 1200, 700, 0, 0.1, 0.6); tone("sine", 700, 1200, 0.1, 0.1, 0.6); break;
    case "turn": tone("sine", 660, 660, 0, 0.13); tone("sine", 990, 990, 0.13, 0.2); break;
    case "brutal-strike": noise(0, 0.3, 1200, 120, 1.5); tone("sawtooth", 180, 60, 0, 0.3, 1.3); break;
  }
}

/**
 * Plays the Flip 7: Vengeance sound effects: the ElevenLabs files when present, otherwise the synthesized
 * stand-ins. Browsers only allow sound after a tap, so screens call `unlock()` from a user gesture. The mute
 * choice is kept per device.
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
    const loading = fetchSound(key)
      // Decoding empties the buffer it is given, so it gets a copy.
      .then((bytes) => ctx.decodeAudioData(bytes.slice(0)))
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
