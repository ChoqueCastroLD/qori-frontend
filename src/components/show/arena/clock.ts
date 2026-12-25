// The show as the arena sees it on one frame. Everything is derived from one
// number, the ms since the first round started: whoever pauses, fast-forwards
// or arrives late sees exactly what that instant looks like.
import type { ShowStage } from "../../../lib/fair/show";
import { GAP_MS, positionAt, timelineOf, type Timeline } from "../timeline";
import { partyAt } from "./blocking";
import type { Instant } from "./types";

export interface Now {
  /** Ambient seconds (they never stop) and how many went by since the last frame. */
  amb: number; dt: number;
  /** Ms since the show started. Negative while everybody warms up. */
  T: number;
  /** The round on stage and the ms into it. Past its length: the pause before the next one. */
  stage: number; at: number;
  /** 0 to 1 through the pause after this round; 0 while it plays, and after the last one. */
  gap: number;
  /** Ms since everybody can see who won; negative until then. */
  party: number;
  /** The clock didn't just run on: somebody jumped, or we have just arrived. */
  jumped: boolean;
  speed: number; calm: boolean;
}

export class Clock {
  readonly tl: Timeline;
  readonly now: Now;
  constructor(private stages: ShowStage[], calm: boolean) {
    this.tl = timelineOf(stages);
    this.now = { amb: 0, dt: 0, T: -8000, stage: 0, at: -8000, gap: 0, party: -1, jumped: true, speed: 1, calm };
  }
  read(i: Instant, dt: number): Now {
    const { tl, now } = this, last = tl.stages.length - 1, T = i.over >= 0 ? tl.ms + i.over : (tl.stages[i.stage]?.start ?? 0) + i.at;
    now.jumped = Math.abs(T - now.T - dt * 1000 * i.speed) > 350;
    now.dt = dt; now.amb += dt; now.T = T; now.speed = i.speed;
    const p = positionAt(tl, Math.min(T, tl.ms));
    now.stage = p.stage; now.at = p.at;
    const len = tl.stages[p.stage]?.ms ?? 0;
    now.gap = p.stage < last && p.at > len ? Math.min(1, (p.at - len) / GAP_MS) : 0;
    now.party = partyAt(this.stages, T - tl.ms);
    return now;
  }
}
