// The game as the hall sees it on one frame: the clock's pulse plus what is
// derived from it. Parts of the hall read this and nothing else about time.
import { finaleAt, REVEAL, type Pulse } from "../clock";

export interface Now {
  /** Ambient seconds (they never stop) and how many went by since the last frame. */
  amb: number; dt: number;
  stage: Pulse["stage"];
  balls: number[]; n: number;
  /** Ms into the last ball's reveal, on the unsqueezed scale of REVEAL. Infinity when nothing is being revealed. */
  t: number;
  /** The last ball came out while we were watching: what can't be derived from the clock is acted out. */
  fresh: boolean;
  left: number; gap: number; over: boolean;
  /** Ms since the party started; negative before. */
  party: number;
  /** Ms since the last ball's reveal ended: the quiet before the next. Negative while it lasts. */
  rest: number;
  /** 0 to 1 through the entrance; 0 in the lobby, 1 once balls are out. */
  entrance: number;
  speed: number; calm: boolean;
}
const IDLE: Pulse = { stage: "lobby", balls: [], since: 0, scale: 1, gap: 10000, left: Infinity, over: false, speed: 1 };

export function makeNow(calm: boolean): Now { return { amb: 0, dt: 0, stage: "lobby", balls: IDLE.balls, n: 0, t: Infinity, fresh: false, left: Infinity, gap: 10000, over: false, party: -1, rest: -1, entrance: 0, speed: 1, calm }; }
export function readNow(now: Now, pulse: Pulse | null, dt: number): void {
  const p = pulse ?? IDLE, n = p.balls.length, t = n ? p.since / p.scale : Infinity;
  now.dt = dt; now.amb += dt;
  now.fresh = n === now.n + 1 && now.stage === p.stage;
  now.stage = p.stage; now.balls = p.balls; now.n = n;
  now.t = t < REVEAL.end ? Math.max(0, t) : Infinity;
  now.left = p.left; now.gap = p.gap; now.over = p.over; now.speed = p.speed;
  now.party = finaleAt(p); now.rest = n ? p.since - REVEAL.end * p.scale : -1;
  now.entrance = p.stage === "lobby" ? 0 : n ? 1 : Math.min(1, Math.max(0, p.since / p.gap));
}
