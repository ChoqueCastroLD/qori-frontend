// The sound of a show: recorded voices, synthesised effects (sfx.ts and what
// each show brings) and a band that follows the game (music.ts). Everything
// goes through one AudioContext, which a single tap unlocks for good (iPhones
// refuse to play <audio> elements that weren't tapped).
import { startBand, type Band } from "./music";
import { play, type Desk, type Sfx } from "./sfx";

export type { Sfx };
/** What the band plays, by how the game is going. Null: nothing. */
export type Mood = "lobby" | "play" | "tense" | "party" | null;

interface Mixer extends Desk { master: GainNode; voice: GainNode; music: GainNode; duck: GainNode; }
let mix: Mixer | null = null, band: Band | null = null;
let volume = 0.7, muted = true, withMusic = true, playing: Mood = null;

const ease = (g: GainNode, v: number, s = 0.03) => g.gain.setTargetAtTime(v, g.context.currentTime, s);
const level = () => { if (mix) { ease(mix.master, muted ? 0 : volume); ease(mix.music, withMusic ? 1 : 0, 0.15); } };

/** A room to sound in: noise that dies away, darker as it goes. */
function impulse(ctx: BaseAudioContext, s = 1.3): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * s), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const k = i / n; low += (Math.random() * 2 - 1 - low) * (0.6 - 0.5 * k); d[i] = low * (1 - k) ** 3; } }
  return b;
}
/** The mixing desk. Also used by the tests, over an offline context. */
export function wire(ctx: BaseAudioContext): Mixer {
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  // Many things may sound at once near the end: never let them clip.
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -9; limit.ratio.value = 14; limit.attack.value = 0.003; limit.release.value = 0.18; limit.knee.value = 6;
  limit.connect(ctx.destination);
  const master = gain(0, limit), hall = ctx.createConvolver();
  hall.buffer = impulse(ctx); hall.connect(gain(0.5, master));
  const voice = gain(1, master), out = gain(0.9, master), duck = gain(1, master), music = gain(0, duck);
  voice.connect(gain(0.16, hall)); out.connect(gain(0.22, hall));
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, master, voice, out, music, duck, noise };
}
const wake = () => { const ctx = mix?.ctx as AudioContext | undefined; if (ctx && ctx.state !== "running" && !document.hidden) void ctx.resume().catch(() => {}); };
/** Call from a tap: turns the sound on. */
export function unlock(): void {
  try {
    if (!mix) {
      mix = wire(new (window.AudioContext ?? (window as any).webkitAudioContext)());
      // A hidden tab only wakes up once a second: enough for the voice, not for a band.
      document.addEventListener("visibilitychange", () => { wake(); setBand(); });
      // A phone call puts the sound to sleep, and some iPhones only wake it up on a tap.
      document.addEventListener("pointerdown", wake);
    }
    wake();
    muted = false; level(); setBand();
  } catch { /* no audio here */ }
}
export function setVolume(v: number): void { volume = Math.max(0, Math.min(1, v)); level(); }
/** Music apart from the rest: some people only want the voice. */
export function setMusic(on: boolean): void { withMusic = on; level(); setBand(); }
export function hush(): void { muted = true; level(); mood(null); }
/** The browser lets us make noise, and nobody asked for silence. */
export const audible = (): boolean => !muted && (mix?.ctx as AudioContext | undefined)?.state === "running";
export function mood(m: Mood): void { if (m !== playing) { playing = m; setBand(); } }
function setBand(): void {
  if (!mix) return;
  const m = muted || !withMusic || document.hidden ? null : playing;
  if (m) (band ??= startBand(mix.ctx, mix.music, mix.noise)).play(m); else { band?.stop(); band = null; }
}

// ------------------------------------------------------------------- voice
const clips = new Map<string, Promise<AudioBuffer | null>>();
function clip(url: string): Promise<AudioBuffer | null> {
  let c = clips.get(url);
  if (!c) { c = fetch(url).then((r) => r.arrayBuffer()).then((b) => mix!.ctx.decodeAudioData(b)).catch(() => { clips.delete(url); return null; }); clips.set(url, c); }
  return c;
}
/** Load a recording ahead of time, so it lands on the beat. */
export function prime(url: string): void { if (mix && !muted) void clip(url); }
let speaking: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
/** One voice: whatever it was saying gives way, and the band steps back. */
export function say(url: string): void {
  if (!mix || muted || !volume) return;
  void clip(url).then((buffer) => {
    if (!buffer || !mix || muted) return;
    const { ctx, voice, duck } = mix, t = ctx.currentTime, src = ctx.createBufferSource(), gain = ctx.createGain();
    if (speaking) { speaking.gain.gain.setTargetAtTime(0, t, 0.02); speaking.src.stop(t + 0.12); }
    src.buffer = buffer; src.connect(gain); gain.connect(voice); src.start();
    speaking = { src, gain };
    src.onended = () => { if (speaking?.src === src) speaking = null; };
    duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(0.35, t, 0.05); duck.gain.setTargetAtTime(1, t + buffer.duration, 0.35);
  });
}

// ----------------------------------------------------------------- effects
/** Nothing here may ever get in the way of the show. */
export function playSfx(name: Sfx, x = 0): void { if (!mix || muted) return; try { play(mix, name, x); } catch { /* an effect less */ } }
/** Any sound made of the pieces in sfx.ts. */
export function perform(write: (d: Desk) => void): void { if (!mix || muted || mix.ctx.state !== "running") return; try { write(mix); } catch { /* an effect less */ } }
