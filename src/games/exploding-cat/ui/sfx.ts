/** Own sounds, synthesized with Web Audio; drawing plays Flip 7's recorded draw. Silent where the browser has no audio. */

export type Sound = "tap" | "play" | "draw" | "nope" | "bomb" | "safe" | "turn" | "win";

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
  win: [[0, 0.12, 523, 523, "triangle"], [0.12, 0.12, 659, 659, "triangle"], [0.24, 0.3, 784, 784, "triangle"]],
};

const MUTE_KEY = "pq-ec-muted";
let context: AudioContext | null = null;
/** The recorded draw; the synthesized one stands in until it has loaded, or if it cannot. */
let drawFile: AudioBuffer | null = null;
let drawRequested = false;

export const isMuted = () => typeof window !== "undefined" && window.localStorage.getItem(MUTE_KEY) === "1";
export const setMuted = (muted: boolean) => window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");

/** Browsers only start audio after a tap: call this from one. */
export function unlockAudio() {
  if (typeof window === "undefined" || !window.AudioContext) return;
  context ??= new window.AudioContext();
  if (context.state === "suspended") void context.resume();
  if (drawRequested) return;
  drawRequested = true;
  const audio = context;
  void fetch("/audio/exploding-cat/sfx/draw.mp3")
    .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(String(response.status)))))
    .then((bytes) => audio.decodeAudioData(bytes))
    .then((buffer) => { drawFile = buffer; })
    .catch(() => undefined);
}

export function playSound(sound: Sound) {
  if (!context || context.state !== "running" || isMuted()) return;
  if (sound === "draw" && drawFile) {
    const source = context.createBufferSource();
    source.buffer = drawFile;
    source.connect(context.destination);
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
