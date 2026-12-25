// Every sound effect, made on the spot out of tones and noise: nothing to
// download, and none of them ever sounds exactly the same twice.

export interface Desk { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer; /** Multiplies every gain below. */ vol?: number; }

interface Tone { f: number; to?: number; type?: OscillatorType; at?: number; dur: number; gain: number; attack?: number; }
/** A note that dies away, sliding to another pitch if asked. */
export function tone({ ctx, out, vol = 1 }: Desk, { f, to, type = "sine", at = 0, dur, gain, attack = 0.006 }: Tone): void {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
interface Air { f: number; to?: number; q?: number; type?: BiquadFilterType; at?: number; dur: number; gain: number; attack?: number; }
/** Filtered noise: wind, claps, cymbals, paper. */
export function air({ ctx, out, noise, vol = 1 }: Desk, { f, to, q = 1, type = "bandpass", at = 0, dur, gain, attack = 0.004 }: Air): void {
  const s = ctx.createBufferSource(), w = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = noise; s.loop = true;
  w.type = type; w.Q.value = q; w.frequency.setValueAtTime(f, t);
  if (to) w.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * vol, t + Math.min(attack, dur * 0.9)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(w).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
}
/** A little bell: a note with its shimmer on top. */
export const bell = (d: Desk, f: number, at = 0, gain = 0.1, dur = 0.7) => { tone(d, { f, at, dur, gain }); tone(d, { f: f * 2.76, at, dur: dur * 0.45, gain: gain * 0.35 }); tone(d, { f: f * 5.4, at, dur: dur * 0.18, gain: gain * 0.16 }); };
/** Brass, more or less: two detuned saws that open up. */
export function brass({ ctx, out, vol = 1 }: Desk, f: number, at: number, dur: number, gain: number): void {
  const t = ctx.currentTime + at, w = ctx.createBiquadFilter(), g = ctx.createGain();
  w.type = "lowpass"; w.Q.value = 0.8; w.frequency.setValueAtTime(f * 1.5, t); w.frequency.linearRampToValueAtTime(f * 6, t + 0.05); w.frequency.exponentialRampToValueAtTime(f * 2.2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * vol, t + 0.025); g.gain.setTargetAtTime(0.0001, t + dur * 0.72, dur * 0.1);
  for (const cents of [-7, 6]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = cents; o.connect(w); o.start(t); o.stop(t + dur + 0.25); }
  w.connect(g).connect(out);
}
const clap = (d: Desk, at: number, gain: number) => air(d, { f: 900 + Math.random() * 1400, q: 1.6, at, dur: 0.05 + Math.random() * 0.05, gain: gain * (0.4 + Math.random() * 0.6) });
/** People clapping: from a few to the whole hall. */
export function claps(d: Desk, x: number, s: number, at = 0): void {
  const n = Math.round((10 + 90 * x) * s);
  for (let i = 0; i < n; i++) { const k = Math.random(); clap(d, at + k * s, (0.05 + 0.1 * x) * (k < 0.12 ? k / 0.12 : 1 - k * 0.75)); }
  // The murmur under it.
  air(d, { f: 700, to: 500, q: 0.6, at, dur: s * 1.15, gain: 0.02 + 0.045 * x, attack: 0.15 });
}
export const cymbal = (d: Desk, at: number, gain: number, dur = 0.9) => air(d, { f: 7200, type: "highpass", q: 0.4, at, dur, gain, attack: 0.003 });
export const boom = (d: Desk, at: number, gain: number) => { tone(d, { f: 130, to: 42, at, dur: 0.55, gain }); air(d, { f: 260, to: 90, q: 0.7, at, dur: 0.4, gain: gain * 0.7 }); };
/** Happy and never out of tune, however far it climbs. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

/** `x` means something else in each: see the comments. */
export type Sfx = "click" | "open" | "close" | "stamp" | "unstamp" | "circle" | "hit" | "guess" | "right" | "wrong" | "message" | "mention" | "throw" | "draw" | "sting" | "roll" | "reveal" | "applause" | "tick" | "start" | "near" | "bingo";
/** How loud each one is, measured against the voice (qori-qa/lab/sonido.mjs):
 * the panels stay well under it, the big moments almost reach it. */
const VOL: Record<Sfx, number> = {
  click: 5, open: 4, close: 4, stamp: 2.6, unstamp: 4, circle: 6, hit: 1.6, guess: 4.5, right: 1.5, wrong: 2.4, message: 6, mention: 2.2, throw: 4.5,
  draw: 2.8, sting: 2.2, roll: 7, reveal: 2.4, applause: 4.5, tick: 4.5, start: 1.7, near: 1.8, bingo: 1.5,
};
export const play = (d: Desk, name: Sfx, x = 0): void => SFX[name]({ ...d, vol: VOL[name] }, x);
const SFX: Record<Sfx, (d: Desk, x: number) => void> = {
  // ---- the panels
  click: (d) => { tone(d, { f: 900, to: 620, dur: 0.05, gain: 0.05 }); air(d, { f: 3000, q: 1, dur: 0.02, gain: 0.03 }); },
  open: (d) => tone(d, { f: 420, to: 700, dur: 0.11, gain: 0.05 }),
  close: (d) => tone(d, { f: 620, to: 380, dur: 0.1, gain: 0.045 }),
  /** x: how many in a row. The stamp lands and the note climbs. */
  stamp: (d, x) => { tone(d, { f: 210, to: 85, dur: 0.12, gain: 0.3 }); air(d, { f: 1700, to: 500, q: 0.8, dur: 0.07, gain: 0.16 }); bell(d, SCALE[Math.min(SCALE.length - 1, Math.max(0, x - 1))], 0.035, 0.085, 0.45); },
  unstamp: (d) => { tone(d, { f: 340, to: 210, dur: 0.1, gain: 0.07 }); air(d, { f: 1100, q: 1, dur: 0.05, gain: 0.05 }); },
  circle: (d) => air(d, { f: 2300, to: 3400, q: 3, dur: 0.16, gain: 0.05, attack: 0.05 }),
  /** The ball that was called is mine. */
  hit: (d) => [659.25, 880, 1318.51].forEach((f, i) => bell(d, f, i * 0.075, 0.09, 0.6)),
  guess: (d) => { tone(d, { f: 520, to: 780, dur: 0.09, gain: 0.06 }); air(d, { f: 2600, q: 2, dur: 0.03, gain: 0.03 }); },
  right: (d) => [783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => bell(d, f, i * 0.07, 0.08, 0.55)),
  wrong: (d) => { tone(d, { f: 294, to: 277, type: "triangle", dur: 0.16, gain: 0.07 }); tone(d, { f: 233, to: 208, type: "triangle", at: 0.15, dur: 0.28, gain: 0.07 }); },
  message: (d) => tone(d, { f: 740, to: 990, dur: 0.07, gain: 0.028 }),
  mention: (d) => { bell(d, 987.77, 0, 0.07, 0.4); bell(d, 1318.51, 0.11, 0.07, 0.6); },
  throw: (d) => { air(d, { f: 700, to: 2600, q: 1.4, dur: 0.2, gain: 0.06, attack: 0.08 }); tone(d, { f: 380, to: 900, at: 0.05, dur: 0.12, gain: 0.03 }); },

  // ---- the ball
  /** x: how squeezed the reveal is. Air, balls knocking about, and one shoots out. */
  draw: (d, x) => {
    const s = 1.3 * Math.min(1, x || 1);
    air(d, { f: 320, to: 1300, q: 0.7, dur: s, gain: 0.085, attack: s * 0.7 });
    for (let i = 0; i < 20; i++) { const at = (i / 20) ** 0.8 * s * 0.85 + Math.random() * 0.03; tone(d, { f: 900 + Math.random() * 1500, to: 600, type: "triangle", at, dur: 0.028, gain: 0.022 + Math.random() * 0.03 }); }
    air(d, { f: 500, to: 3600, q: 2, at: s * 0.55, dur: s * 0.3, gain: 0.09, attack: s * 0.24 });
    tone(d, { f: 280, to: 620, at: s * 0.82, dur: 0.09, gain: 0.2 });
  },
  /** The letter lands. */
  sting: (d) => { boom(d, 0, 0.2); bell(d, 440, 0.01, 0.06, 1); bell(d, 659.25, 0.01, 0.045, 1); },
  /** x: seconds until the number. A drum roll, only when it matters. */
  roll: (d, x) => { const n = Math.floor(x * 26); for (let i = 0; i < n; i++) air(d, { f: 1900, q: 0.7, at: i / 26 + Math.random() * 0.006, dur: 0.05, gain: 0.02 + 0.075 * (i / n) ** 1.6 }); },
  /** The number shows. */
  reveal: (d) => { boom(d, 0, 0.13); cymbal(d, 0, 0.05); [523.25, 783.99, 1046.5].forEach((f) => bell(d, f, 0, 0.055, 0.9)); },
  /** x: 0 to 1, how many cards it's good for. */
  applause: (d, x) => { const k = Math.min(1, x * 1.8); claps(d, k, 0.7 + 1.1 * k); },
  /** x: 1 for the last one. */
  tick: (d, x) => { tone(d, { f: x ? 1200 : 860, dur: 0.05, gain: 0.05 }); air(d, { f: 4200, q: 2, dur: 0.02, gain: 0.04 }); },

  // ---- the big moments
  start: (d) => {
    ([[392, 0, 0.16], [392, 0.18, 0.16], [392, 0.36, 0.16], [523.25, 0.54, 0.95]] as const).forEach(([f, at, dur]) => { brass(d, f, at, dur, 0.075); brass(d, f * 1.26, at, dur, 0.045); brass(d, f / 2, at, dur, 0.06); });
    cymbal(d, 0.54, 0.09, 1.6); boom(d, 0.54, 0.22); claps(d, 0.5, 1.8, 0.7);
  },
  /** Somebody is one number away. */
  near: (d) => { [[293.66, 0], [311.13, 0.22], [349.23, 0.44], [415.3, 0.66]].forEach(([f, at]) => brass(d, f, at, 0.3, 0.045)); boom(d, 0.66, 0.2); },
  bingo: (d) => {
    ([[523.25, 0, 0.16], [659.25, 0.16, 0.16], [783.99, 0.32, 0.16], [1046.5, 0.48, 0.34], [783.99, 0.84, 0.16], [1046.5, 1.02, 1.5]] as const).forEach(([f, at, dur]) => { brass(d, f, at, dur, 0.07); brass(d, f / 2, at, dur, 0.055); });
    [523.25, 659.25, 783.99].forEach((f) => brass(d, f, 1.02, 1.6, 0.04));
    [0, 0.48, 1.02].forEach((at) => { boom(d, at, 0.26); cymbal(d, at, 0.1, 1.5); });
    claps(d, 1, 6, 0.4);
    // Fireworks, somewhere above.
    for (const at of [1.7, 2.6, 3.1, 4.3, 5.2]) { boom(d, at, 0.12); air(d, { f: 5200, type: "highpass", at: at + 0.05, dur: 0.7, gain: 0.03, attack: 0.1 }); }
  },
};
