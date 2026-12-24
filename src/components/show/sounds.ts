// The sounds of a raffle's show, one for each cue of its choreography
// (timeline.ts), made of the same pieces as the rest (hall/sound/sfx.ts).
import { perform } from "../hall/sound/desk";
import { air, bell, boom, brass, claps, cymbal, tone, type Desk } from "../hall/sound/sfx";
import type { Sound } from "./timeline";

/** How loud each one is, measured against the band (qori-qa/lab/sonido.mjs): what
 * decides the show stands out, what goes with it stays a little over the music. */
const VOL: Record<Sound, number> = {
  whoosh: 7, riser: 2, lock: 5.4, fall: 2.8, bigboom: 2.4, pop: 7, tick: 11, hop: 7, thud: 3, boom: 2.4,
  clack: 7.5, load: 5, whirl: 6.5, ratchet: 4.3, cock: 1.3, click: 10, bang: 2.4, chime: 2.2,
  alarm: 6, zap: 9, shatter: 3, gallop: 5, stop: 8, ding: 4,
};
/** Somebody blows out their cheeks: relief. */
const phew = (d: Desk, at: number) => air(d, { f: 1500, to: 700, q: 0.8, at, dur: 0.42, gain: 0.035, attack: 0.08 });
/** Paper everywhere. */
const confetti = (d: Desk, at: number) => { air(d, { f: 5200, type: "highpass", at, dur: 0.9, gain: 0.07, attack: 0.02 }); for (let i = 0; i < 14; i++) air(d, { f: 3000 + Math.random() * 3500, q: 3, at: at + 0.08 + Math.random() * 0.8, dur: 0.03, gain: 0.035 }); };
/** Clicks that slow down: a wheel or a drum coming to a stop in `s` seconds. */
const slowing = (n: number, s: number, click: (at: number, k: number) => void) => { for (let i = 0; i < n; i++) { const k = i / n; click(s * (1 - Math.sqrt(1 - k)), k); } };

/** `at`: seconds from now. */
const SOUNDS: Record<Sound, (d: Desk, at: number) => void> = {
  whoosh: (d, at) => air(d, { f: 320, to: 2400, q: 0.9, at, dur: 0.42, gain: 0.12, attack: 0.16 }),
  riser: (d, at) => { tone(d, { f: 110, to: 880, type: "sawtooth", at, dur: 0.95, gain: 0.035, attack: 0.5 }); air(d, { f: 400, to: 5000, q: 0.8, at, dur: 0.95, gain: 0.1, attack: 0.8 }); boom(d, at + 0.93, 0.22); cymbal(d, at + 0.93, 0.06, 1.3); },

  // ---- meteors
  lock: (d, at) => { for (const t of [0, 0.15]) tone(d, { f: 988, to: 960, type: "triangle", at: at + t, dur: 0.09, gain: 0.09 }); tone(d, { f: 196, to: 587, type: "sawtooth", at: at + 0.12, dur: 0.78, gain: 0.024, attack: 0.5 }); },
  fall: (d, at) => { tone(d, { f: 1700, to: 240, at, dur: 0.42, gain: 0.1, attack: 0.03 }); air(d, { f: 3400, to: 420, q: 0.7, at, dur: 0.42, gain: 0.12, attack: 0.3 }); },
  bigboom: (d, at) => { boom(d, at, 0.5); boom(d, at + 0.05, 0.22); air(d, { f: 900, to: 120, q: 0.4, type: "lowpass", at, dur: 0.8, gain: 0.2 }); cymbal(d, at, 0.05, 1.1); for (let i = 0; i < 9; i++) air(d, { f: 700 + Math.random() * 1500, q: 2, at: at + 0.15 + Math.random() * 0.6, dur: 0.05, gain: 0.05 }); },
  /** One of those who fall: off they go. */
  pop: (d, at) => { tone(d, { f: 300, to: 900 + Math.random() * 300, at, dur: 0.13, gain: 0.11 }); air(d, { f: 1500, to: 700, q: 1, at, dur: 0.07, gain: 0.08 }); },

  // ---- minefield
  tick: (d, at) => { tone(d, { f: 1040, dur: 0.06, at, gain: 0.08 }); air(d, { f: 4200, q: 2, at, dur: 0.02, gain: 0.05 }); },
  hop: (d, at) => { tone(d, { f: 340, to: 760, type: "triangle", at, dur: 0.13, gain: 0.12 }); tone(d, { f: 170, to: 120, at, dur: 0.06, gain: 0.12 }); },
  thud: (d, at) => { tone(d, { f: 170, to: 52, at, dur: 0.24, gain: 0.32 }); air(d, { f: 520, q: 0.8, at, dur: 0.1, gain: 0.1 }); },
  boom: (d, at) => { boom(d, at, 0.34); confetti(d, at + 0.03); },

  // ---- the cannon
  clack: (d, at) => { air(d, { f: 2300, q: 2.4, at, dur: 0.05, gain: 0.16 }); tone(d, { f: 340, to: 190, type: "triangle", at, dur: 0.09, gain: 0.13 }); },
  load: (d, at) => { tone(d, { f: 240, to: 110, at, dur: 0.1, gain: 0.2 }); air(d, { f: 3400, q: 2, at: at + 0.03, dur: 0.04, gain: 0.09 }); bell(d, 880, at + 0.03, 0.02, 0.2); },
  whirl: (d, at) => slowing(17, 1.15, (t, k) => air(d, { f: 2900 - 900 * k, q: 3, at: at + t, dur: 0.028, gain: 0.13 })),
  ratchet: (d, at) => slowing(26, 2.2, (t, k) => { tone(d, { f: 760 - 160 * k, type: "triangle", at: at + t, dur: 0.035, gain: 0.05 + 0.04 * k }); air(d, { f: 2600, q: 2, at: at + t, dur: 0.018, gain: 0.05 }); }),
  /** Aiming: a heart. */
  cock: (d, at) => { air(d, { f: 1900, q: 2, at, dur: 0.05, gain: 0.08 }); for (const [t, g] of [[0.1, 0.4], [0.27, 0.28]]) tone(d, { f: 86, to: 46, at: at + t, dur: 0.17, gain: g }); },
  /** Empty: saved. */
  click: (d, at) => { air(d, { f: 2800, q: 2, at, dur: 0.035, gain: 0.2 }); tone(d, { f: 520, to: 330, type: "triangle", at, dur: 0.07, gain: 0.1 }); phew(d, at + 0.14); },
  bang: (d, at) => { boom(d, at, 0.62); air(d, { f: 1800, to: 160, q: 0.4, type: "lowpass", at, dur: 0.5, gain: 0.3 }); confetti(d, at + 0.04); tone(d, { f: 420, to: 1250, at: at + 0.06, dur: 0.22, gain: 0.07 }); },
  chime: (d, at) => {
    ([[523.25, 0, 0.16], [659.25, 0.16, 0.16], [783.99, 0.32, 0.16], [1046.5, 0.48, 1.7]] as const).forEach(([f, t, dur]) => { brass(d, f, at + t, dur, 0.055); brass(d, f / 2, at + t, dur, 0.045); });
    [523.25, 659.25, 783.99].forEach((f) => brass(d, f, at + 0.48, 1.7, 0.032));
    for (const t of [0, 0.48]) { boom(d, at + t, 0.2); cymbal(d, at + t, 0.08, 1.5); }
    claps(d, 1, 3.6, at + 0.5);
    for (const t of [1.6, 2.4, 3.2]) { boom(d, at + t, 0.09); air(d, { f: 5200, type: "highpass", at: at + t + 0.05, dur: 0.7, gain: 0.024, attack: 0.1 }); }
  },

  // ---- the games of old raffles, in their replays
  alarm: (d, at) => { tone(d, { f: 620, type: "square", at, dur: 0.12, gain: 0.04 }); tone(d, { f: 470, type: "square", at: at + 0.14, dur: 0.12, gain: 0.04 }); },
  zap: (d, at) => { tone(d, { f: 1800, to: 120, type: "sawtooth", at, dur: 0.16, gain: 0.07 }); air(d, { f: 4000, type: "highpass", at, dur: 0.1, gain: 0.05 }); },
  shatter: (d, at) => { air(d, { f: 1600, at, dur: 0.09, gain: 0.12 }); air(d, { f: 4200, to: 900, type: "highpass", at: at + 0.05, dur: 0.5, gain: 0.09 }); tone(d, { f: 130, to: 45, at: at + 0.1, dur: 0.3, gain: 0.18 }); },
  gallop: (d, at) => { for (const t of [0, 0.3, 0.6]) { tone(d, { f: 220, to: 140, type: "triangle", at: at + t, dur: 0.05, gain: 0.09 }); tone(d, { f: 180, to: 120, type: "triangle", at: at + t + 0.09, dur: 0.05, gain: 0.07 }); } },
  stop: (d, at) => tone(d, { f: 660, to: 60, type: "sawtooth", at, dur: 0.45, gain: 0.06 }),
  ding: (d, at) => bell(d, 1320, at, 0.1, 0.5),
};

/** Play a cue `delay` seconds from now. */
export const playCue = (s: Sound, delay = 0): void => perform((d) => SOUNDS[s]({ ...d, vol: VOL[s] }, Math.max(0, delay)));
/** For the bench that measures them. */
export const writeCue = (d: Desk, s: Sound): void => SOUNDS[s]({ ...d, vol: VOL[s] }, 0);
export const CUES = Object.keys(SOUNDS) as Sound[];
