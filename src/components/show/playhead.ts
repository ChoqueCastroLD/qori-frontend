// Where we are in the show. Live, it follows the server's clock so everybody
// sees the same frame; in a replay it is a tape: pause, speed, jump.
import { serverNow } from "../../lib/time";

export class Playhead {
  live = false;
  playing = false;
  speed = 1;
  private from = 0;
  private since = 0;
  /** `first`: a tape may begin a little before the show. */
  constructor(private startsAt: number, private end: number, readonly first = 0) {}

  now = (): number => {
    if (this.live) return serverNow() - this.startsAt;
    return this.playing ? Math.min(this.end, this.from + (performance.now() - this.since) * this.speed) : this.from;
  };
  goLive(): void { this.live = true; }
  seek(ms: number): void { this.live = false; this.from = Math.max(this.first, Math.min(this.end, ms)); this.since = performance.now(); }
  play(): void { this.seek(this.now() >= this.end ? this.first : this.now()); this.playing = true; }
  pause(): void { this.seek(this.now()); this.playing = false; }
  setSpeed(x: number): void { this.seek(this.now()); this.speed = x; }
}
