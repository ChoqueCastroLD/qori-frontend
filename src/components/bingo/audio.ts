// The room's sound: recorded voice for every ball plus small synthesised
// effects. Everything goes through one AudioContext, which a single tap unlocks
// for good (iPhones refuse to play <audio> elements that weren't tapped).
import type { BingoLetter } from "./types";

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let volume = 0.7;
let muted = true;

const level = () => { if (ctx && out) out.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.02); };
/** Call from a tap: turns the sound on. */
export function unlock(): void {
  try {
    if (!ctx) { ctx = new (window.AudioContext ?? (window as any).webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); }
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    muted = false; level();
  } catch { /* no audio here */ }
}
export function setVolume(v: number): void { volume = Math.max(0, Math.min(1, v)); level(); }
export function hush(): void { muted = true; level(); }

// ------------------------------------------------------------------- voice
const clips = new Map<string, Promise<AudioBuffer | null>>();
function clip(name: string): Promise<AudioBuffer | null> {
  let c = clips.get(name);
  if (!c) { c = fetch(`/audio/bingo/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).catch(() => { clips.delete(name); return null; }); clips.set(name, c); }
  return c;
}
function say(name: string): void {
  if (!ctx || muted || !volume) return;
  void clip(name).then((buf) => { if (!buf || !ctx || !out || muted) return; const s = ctx.createBufferSource(); s.buffer = buf; s.connect(out); s.start(); });
}
const callName = (letter: BingoLetter, n: number) => `${letter.toLowerCase()}${n}`;
/** Load a call ahead of time, so the voice lands on the beat. */
export function primeCall(letter: BingoLetter, n: number): void { if (ctx && !muted) void clip(callName(letter, n)); }
/** "Be, veintiocho". */
export function playCall(letter: BingoLetter, n: number, scale = 1): void { void scale; say(callName(letter, n)); }
export function playWin(kind: "you" | "single" | "tie"): void { say(`win-${kind}`); }

// ----------------------------------------------------------------- effects
function blip(freqs: number[], dur: number, type: OscillatorType, gain: number): void {
  if (!ctx || !out || muted) return;
  freqs.forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + i * 0.05;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out!); o.start(t); o.stop(t + dur + 0.03);
  });
}
/** Everything that makes a sound. `x` depends on each: see below. */
export type Sfx = "click" | "open" | "close" | "stamp" | "unstamp" | "circle" | "hit" | "guess" | "right" | "wrong" | "message" | "mention" | "throw" | "draw" | "reveal" | "start" | "near" | "bingo" | "applause";
const SFX: Record<Sfx, (x: number) => void> = {
  click: () => blip([520], 0.045, "square", 0.04), open: () => blip([420, 560], 0.07, "sine", 0.05), close: () => blip([560, 420], 0.07, "sine", 0.05),
  /** x: how many in a row, the pitch climbs. */
  stamp: (x) => blip([700 + 60 * Math.min(10, x), 950 + 80 * Math.min(10, x)], 0.09, "sine", 0.07), unstamp: () => blip([460, 320], 0.08, "sine", 0.06), circle: () => blip([600, 480], 0.07, "triangle", 0.06),
  hit: () => blip([660, 880, 1320], 0.16, "sine", 0.09), guess: () => blip([500, 750], 0.08, "sine", 0.06), right: () => blip([660, 880, 1100, 1320], 0.14, "triangle", 0.08), wrong: () => blip([300, 240], 0.14, "sine", 0.05),
  message: () => blip([880], 0.05, "sine", 0.03), mention: () => blip([880, 1175], 0.12, "sine", 0.07), throw: () => blip([400, 800], 0.1, "sine", 0.05),
  /** x: how squeezed the reveal is. */
  draw: () => blip([440], 0.08, "triangle", 0.07), reveal: () => blip([660], 0.07, "sine", 0.07), start: () => blip([392, 523, 659, 784], 0.25, "triangle", 0.09), near: () => blip([220, 233], 0.4, "sawtooth", 0.04),
  /** x: 0 to 1, how many people it's good for. */
  bingo: () => blip([523, 659, 784, 1046], 0.22, "triangle", 0.1), applause: () => blip([660], 0.07, "sine", 0.07),
};
export function playSfx(name: Sfx, x = 0): void { try { SFX[name](x); } catch { /* ignore */ } }

/** The background music, by how the game is going. Null stops it. */
export type Mood = "lobby" | "play" | "tense" | "party" | null;
export function mood(m: Mood): void { void m; }
/** Music apart from the rest: some people only want the voice. */
export function setMusic(on: boolean): void { void on; }
