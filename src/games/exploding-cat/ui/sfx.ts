import pack from "../sfx/sfx-pack.json";

/** Own sounds, synthesized with Web Audio; drawing, shuffling, winning, and an elimination play recordings. Silent where the browser has no audio. */

export type Sound = "tap" | "play" | "draw" | "nope" | "bomb" | "safe" | "turn" | "win" | "boom" | "shuffle";

/** [start s, length s, from Hz, to Hz, wave] */
type Note = [number, number, number, number, OscillatorType];

const SOUNDS: Record<Sound, Note[]> = {
  tap: [[0, 0.04, 520, 520, "triangle"]],
  play: [[0, 0.09, 300, 520, "triangle"]],
  draw: [[0, 0.12, 700, 260, "sine"]],
  nope: [[0, 0.11, 220, 200, "square"], [0.13, 0.18, 165, 130, "square"]],
  bomb: [[0, 0.5, 180, 38, "sawtooth"], [0.03, 0.4, 95, 30, "square"]],
  safe: [[0, 0.1, 440, 440, "triangle"], [0.1, 0.18, 660, 660, "triangle"]],
  turn: [[0, 0.1, 620, 620, "sine"], [0.12, 0.14, 830, 830, "sine"]],
  boom: [[0, 1.6, 140, 28, "sawtooth"], [0, 1.2, 70, 24, "square"], [0.2, 2.6, 55, 22, "sine"]],
  shuffle: [[0, 0.07, 400, 180, "triangle"], [0.1, 0.07, 420, 190, "triangle"], [0.2, 0.07, 440, 200, "triangle"]],
  win: [[0, 0.12, 523, 523, "triangle"], [0.12, 0.12, 659, 659, "triangle"], [0.24, 0.3, 784, 784, "triangle"]],
};

const MUTE_KEY = "pq-ec-muted";
let context: AudioContext | null = null;
/** Recorded sounds; the synthesized ones stand in until they have loaded, or if they cannot. */
const FILES: Partial<Record<Sound, string>> = { draw: "/audio/exploding-cat/sfx/draw.mp3", win: "/audio/exploding-cat/sfx/win.m4a", boom: "/audio/exploding-cat/sfx/explode.mp3", shuffle: "/audio/exploding-cat/sfx/shuffle.mp3" };
/** The shuffle recording is cut out of a longer one, so it fades at the end instead of stopping dead. */
const FADE_S = 0.3;
const buffers: Partial<Record<Sound, AudioBuffer>> = {};
let requested = false;

export const isMuted = () => typeof window !== "undefined" && window.localStorage.getItem(MUTE_KEY) === "1";
export const setMuted = (muted: boolean) => window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");

/** Browsers only start audio after a tap: call this from one. */
export function unlockAudio(): Promise<void> {
  if (typeof window === "undefined" || !window.AudioContext) return Promise.resolve();
  context ??= new window.AudioContext();
  const resumed = context.state === "suspended" ? context.resume() : Promise.resolve();
  if (requested) return resumed;
  requested = true;
  const audio = context;
  for (const [sound, path] of Object.entries(FILES) as [Sound, string][]) {
    void fetch(path)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
      .then((bytes) => audio.decodeAudioData(bytes))
      .then((buffer) => { buffers[sound] = buffer; })
      .catch(() => undefined);
  }
  return resumed;
}

/** False until a tap has let the browser start audio. */
export const audioReady = () => context?.state === "running";

/** Plays a sound at most once per `key` in this tab, so a refresh, a remount, or a reload never repeats it. */
export function playOnce(key: string, sound: Sound) {
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {}
  playSound(sound);
}

export function playSound(sound: Sound) {
  if (!context || context.state !== "running" || isMuted()) return;
  const file = buffers[sound];
  if (file) {
    const source = context.createBufferSource();
    source.buffer = file;
    const level = context.createGain();
    level.gain.value = sound === "boom" ? pack.items[0]!.volume : sound === "shuffle" ? 0.7 : 1;
    if (sound === "shuffle") {
      const end = context.currentTime + file.duration;
      level.gain.setValueAtTime(0.7, end - FADE_S);
      level.gain.linearRampToValueAtTime(0.001, end);
    }
    source.connect(level).connect(context.destination);
    source.start();
    return;
  }
  for (const [start, length, from, to, wave] of SOUNDS[sound]) {
    const at = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.12, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + length);
  }
}
