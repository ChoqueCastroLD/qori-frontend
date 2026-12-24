// The band of the hall. It isn't a recording: it plays bar by bar, and at every
// bar it looks at how the game is going. A lazy tune while people arrive, a
// light cumbia during the game, a heartbeat when somebody is one number away
// and a party at the end. Always behind the voice.
import type { Mood } from "./audio";

type Tune = Exclude<Mood, null>;
export interface Band { play: (m: Tune) => void; stop: () => void; }
interface Stage { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer; }

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// ------------------------------------------------------------- instruments
function note({ ctx, out }: Stage, type: OscillatorType, f: number, at: number, dur: number, gain: number, attack = 0.005, cut = 0, slide = 0): void {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, at + dur * 0.6);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (cut) { const w = ctx.createBiquadFilter(); w.type = "lowpass"; w.frequency.value = cut; o.connect(w).connect(g); } else o.connect(g);
  g.connect(out); o.start(at); o.stop(at + dur + 0.03);
}
function rasp({ ctx, out, noise }: Stage, type: BiquadFilterType, f: number, at: number, dur: number, gain: number, q = 0.8): void {
  const s = ctx.createBufferSource(), w = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; w.type = type; w.frequency.value = f; w.Q.value = q;
  g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(w).connect(g).connect(out); s.start(at, (at * 0.73) % 1.5); s.stop(at + dur + 0.02);
}
const pluck = (s: Stage, m: number, at: number, gain: number) => { note(s, "sine", hz(m), at, 0.6, gain); note(s, "sine", hz(m + 24), at, 0.12, gain * 0.28); };
const bass = (s: Stage, m: number, at: number, dur: number, gain = 0.16) => note(s, "triangle", hz(m), at, dur, gain, 0.012, 420);
const pad = (s: Stage, chord: number[], at: number, dur: number, gain: number) => { for (const m of chord) { note(s, "triangle", hz(m) * 1.003, at, dur * 1.15, gain, dur * 0.3, 1100); note(s, "triangle", hz(m) * 0.997, at, dur * 1.15, gain, dur * 0.3, 1100); } };
const stab = (s: Stage, chord: number[], at: number, gain: number) => { for (const m of chord) note(s, "triangle", hz(m + 12), at, 0.13, gain, 0.004, 2400); };
const kick = (s: Stage, at: number, gain: number) => note(s, "sine", 115, at, 0.22, gain, 0.003, 0, 44);
const conga = (s: Stage, f: number, at: number, gain: number) => { note(s, "sine", f, at, 0.16, gain, 0.003, 0, f * 0.86); rasp(s, "bandpass", 1400, at, 0.02, gain * 0.35); };
const shaker = (s: Stage, at: number, gain: number) => rasp(s, "highpass", 6500, at, 0.045, gain);
/** The scraper of a cumbia: a long stroke and two short ones. */
const guiro = (s: Stage, at: number, dur: number, gain: number) => { const n = Math.round(dur / 0.018); for (let i = 0; i < n; i++) rasp(s, "bandpass", 3300 + i * 60, at + i * 0.018, 0.014, gain * (0.5 + (0.5 * i) / n), 2.2); };
const clap = (s: Stage, at: number, gain: number) => { for (const d of [0, 0.011, 0.024]) rasp(s, "bandpass", 1500, at + d, d ? 0.13 : 0.02, gain, 1.1); };

// ------------------------------------------------------------------- tunes
// Each bar gets the stage, when it starts, how long a beat is, its chord (from
// the bass up) and its number.
type Bar = (s: Stage, t: number, beat: number, chord: number[], i: number) => void;
const TUNES: Record<Tune, { bpm: number; vol: number; chords: number[][]; bar: Bar }> = {
  lobby: {
    vol: 0.95, bpm: 86, chords: [[48, 60, 64, 67, 71], [45, 57, 60, 64, 67], [41, 57, 60, 64, 65], [43, 59, 62, 64, 67]],
    bar: (s, t, b, [root, ...up], i) => {
      pad(s, up.slice(0, 3), t, b * 4, 0.014);
      bass(s, root, t, b * 1.7, 0.1); bass(s, root + 7, t + b * 2.5, b * 1.1, 0.07);
      [0, 2, 1, 3, 2, 3, 1, 2].forEach((k, j) => { if ((j * 5 + i * 3) % 7 < 5) pluck(s, up[k] + 12, t + (j * b) / 2, j % 4 ? 0.035 : 0.05); });
      for (let j = 0; j < 4; j++) shaker(s, t + b * (j + 0.5), 0.02);
    },
  },
  play: {
    vol: 0.75, bpm: 98, chords: [[36, 60, 64, 67], [31, 59, 62, 67], [33, 60, 64, 69], [29, 60, 65, 69]],
    bar: (s, t, b, [root, ...up], i) => {
      for (const half of [0, 2]) {
        kick(s, t + b * half, 0.2);
        guiro(s, t + b * half, 0.11, 0.02); guiro(s, t + b * (half + 1), 0.035, 0.017); guiro(s, t + b * (half + 1.5), 0.035, 0.017);
        conga(s, 235, t + b * (half + 1.5), 0.055); conga(s, 178, t + b * (half + 1), 0.05);
      }
      bass(s, root + 12, t, b * 1.6); bass(s, root + 19, t + b * 2, b * 0.8, 0.13); bass(s, root + 24, t + b * 3, b * 0.8, 0.12);
      for (let j = 0; j < 4; j++) stab(s, up, t + b * (j + 0.5), 0.017);
      // A little tune every other pair of bars: enough to hum, not to tire.
      const LINE = [[0, 4, 7, 9, 7, 4], [2, 5, 7, 11, 7, 5], [9, 7, 4, 0, 4, 7], [5, 9, 12, 9, 7, 4]][i % 4];
      if (i % 8 < 4) [0, 0.5, 1.5, 2, 2.5, 3.5].forEach((at, j) => pluck(s, 72 + LINE[j], t + b * at, j % 3 ? 0.034 : 0.046));
      else if (i % 2) pluck(s, up[2] + 12, t + b * 3.5, 0.03);
    },
  },
  tense: {
    vol: 0.8, bpm: 108, chords: [[33, 57, 60, 64], [33, 57, 60, 64], [29, 57, 60, 65], [28, 56, 59, 64]],
    bar: (s, t, b, [root, ...up], i) => {
      for (const half of [0, 2]) { kick(s, t + b * half, 0.34); kick(s, t + b * (half + 0.42), 0.22); } // the heart
      for (let j = 0; j < 8; j++) note(s, "sawtooth", hz(root + 12), t + (j * b) / 2, b * 0.42, 0.05, 0.006, 260 + 90 * (i % 4) + 40 * j);
      for (let j = 0; j < 4; j++) rasp(s, "bandpass", 2600, t + b * j, 0.03, 0.045, 6); // the clock
      for (const m of up) note(s, "sawtooth", hz(m + 12) * (1 + 0.002 * (m % 3)), t, b * 4.2, 0.0065, b * 2.4, 1500);
      if (i % 4 === 3) rasp(s, "bandpass", 1800, t + b * 2, b * 2, 0.012);
    },
  },
  party: {
    vol: 1.15, bpm: 116, chords: [[36, 60, 64, 67], [41, 60, 65, 69], [33, 60, 64, 69], [31, 59, 62, 67]],
    bar: (s, t, b, [root, ...up], i) => {
      for (let j = 0; j < 4; j++) { kick(s, t + b * j, 0.26); shaker(s, t + b * (j + 0.5), 0.045); stab(s, up, t + b * (j + 0.5), 0.022); bass(s, root + 12 + (j % 2 ? 12 : 0), t + b * (j + 0.5), b * 0.45, 0.13); }
      clap(s, t + b, 0.055); clap(s, t + b * 3, 0.055);
      guiro(s, t, 0.1, 0.014); guiro(s, t + b * 2, 0.1, 0.014);
      const run = [...up, up[0] + 12, up[1] + 12, up[2] + 12, up[1] + 12, up[0] + 12];
      run.forEach((m, j) => pluck(s, m + 12, t + (j * b) / 2, j % 2 ? 0.036 : 0.05));
      if (i % 4 === 0) for (const m of up) note(s, "sawtooth", hz(m), t, b * 0.8, 0.022, 0.02, 1700);
    },
  },
};

/** Write one bar down, starting at `at`. Returns how long it is. */
export function playBar(s: Stage, tune: Tune, i: number, at: number): number {
  const { bpm, vol, chords, bar } = TUNES[tune], beat = 60 / bpm, out = s.ctx.createGain();
  out.gain.value = vol; out.connect(s.out);
  bar({ ...s, out }, at, beat, chords[i % chords.length], i);
  return beat * 4;
}

/** How long before it sounds each bar is written. */
const AHEAD = 0.35;
export function startBand(ctx: BaseAudioContext, to: AudioNode, noise: AudioBuffer): Band {
  const out = ctx.createGain(), stage = { ctx, out, noise };
  out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.setTargetAtTime(1, ctx.currentTime, 0.5);
  out.connect(to);
  let tune: Tune = "lobby", i = 0, next = ctx.currentTime + 0.1;
  const write = () => {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // the page was asleep
    while (next < ctx.currentTime + AHEAD) next += playBar(stage, tune, i++, next);
  };
  const id = window.setInterval(write, 90);
  return {
    play: (m) => { if (m !== tune) { tune = m; i = 0; } write(); },
    stop: () => { window.clearInterval(id); out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(0, ctx.currentTime, 0.12); window.setTimeout(() => out.disconnect(), 900); },
  };
}
