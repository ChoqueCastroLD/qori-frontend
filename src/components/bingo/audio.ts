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
export function playCall(letter: BingoLetter, n: number): void { say(callName(letter, n)); }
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
const SFX = {
  pop: () => blip([440], 0.08, "triangle", 0.07), mark: () => blip([660], 0.07, "sine", 0.07), click: () => blip([520], 0.045, "square", 0.04),
  daub: () => blip([700, 950], 0.09, "sine", 0.07), undaub: () => blip([460, 320], 0.08, "sine", 0.06), circle: () => blip([600, 480], 0.07, "triangle", 0.06),
  hit: () => blip([660, 880, 1320], 0.16, "sine", 0.09), bingo: () => blip([523, 659, 784, 1046], 0.22, "triangle", 0.1),
};
export function playSfx(name: keyof typeof SFX): void { try { SFX[name](); } catch { /* ignore */ } }
