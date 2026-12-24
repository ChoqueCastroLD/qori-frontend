// The beats of a ball, as pure functions of time. The sounds, the panels and
// the 3D hall all read the same clock, so pausing a replay, playing it four
// times faster or jumping to any ball just works.

/** When each beat of a reveal starts, in ms after the ball comes out: it flies
 * out of the machine, then its letter, then its number, then the call. */
export const REVEAL = { letter: 1350, number: 2600, call: 3700, end: 5300 };
/** Short intervals squeeze the reveal so it always fits between two balls. */
export const scaleFor = (gapMs: number): number => Math.min(1, (gapMs * 0.78) / REVEAL.end);

export type Phase = "flight" | "letter" | "number" | "call" | null;
export function phaseAt(since: number, scale: number): Phase {
  const t = since / scale;
  return t < 0 || t >= REVEAL.end ? null : t >= REVEAL.call ? "call" : t >= REVEAL.number ? "number" : t >= REVEAL.letter ? "letter" : "flight";
}

/** Where the game is right now. Everything that moves is a function of this. */
export interface Pulse {
  /** The hall is open before the game: that's the lobby. */
  stage: "lobby" | "playing";
  /** Balls out so far, in order, the one being revealed included. */
  balls: number[];
  /** Game ms since the last one came out. Before the first, since the game started. */
  since: number;
  /** The reveal's beats happen at REVEAL.x * scale. */
  scale: number;
  /** Game ms between balls. The first one comes out a whole gap after the start: time for an entrance. */
  gap: number;
  /** Game ms until the next ball; in the lobby, until the draw. Infinity when there's no telling. */
  left: number;
  /** The last ball out is the winning one: nothing else comes out. */
  over: boolean;
  /** Game ms per real ms: 0 paused, 1 live, 2 or 4 when fast-forwarding. */
  speed: number;
}
/** Game ms since the winning ball was called and the party started. Negative until then. */
export const finaleAt = (p: Pulse): number => (p.over ? p.since - REVEAL.end * p.scale : -1);
