// Keeps the hall smooth on whatever is running it: it watches how long frames
// really take and walks down a ladder of quality when they take too long (first
// fewer pixels, then fewer extras), and back up when there's room again.

export interface Quality { /** Pixel ratio to render at. */ ratio: number; /** 2 everything, 1 lighter, 0 bare. */ level: number; }
const SLOW = 21.5, FAST = 17.6, WINDOW = 50;

export class Governor {
  private steps: Quality[]; private i = 0;
  private sum = 0; private n = 0; private good = 0; private warm = 40;
  /** Rungs that proved too much: when we may try them again, in ms. */
  private retry = 0; private fails = 0; private climbed = 0;

  constructor(deviceRatio: number, phone: boolean) {
    const cap = Math.min(deviceRatio, phone ? 1.75 : 2);
    this.steps = [[1, 2], [0.86, 2], [0.74, 2], [0.74, 1], [0.62, 1], [0.62, 0], [0.5, 0]].map(([k, level]) => ({ ratio: Math.max(Math.min(cap, 0.75), cap * k), level }));
    // A phone starts one rung down: nobody notices, and it never has to stumble first.
    if (phone && cap > 1.3) this.i = 1;
  }
  get quality(): Quality { return this.steps[this.i]; }
  get rung(): number { return this.i; }

  /** Takes one frame's real duration. True when the quality just changed. */
  frame(ms: number, now: number): boolean {
    // A tab coming back or a hiccup of the system says nothing about the scene.
    if (ms > 250 || ms <= 0) { this.sum = 0; this.n = 0; return false; }
    if (this.warm > 0) { this.warm--; return false; }
    this.sum += ms;
    if (++this.n < WINDOW) return false;
    const avg = this.sum / this.n;
    this.sum = 0; this.n = 0;
    if (avg > SLOW && this.i < this.steps.length - 1) {
      // Falling right after a climb means that rung is too much for now: wait longer each time.
      if (now - this.climbed < 8000) { this.fails++; this.retry = now + Math.min(120000, 15000 * 2 ** this.fails); }
      this.i++; this.good = 0; this.warm = 15;
      return true;
    }
    this.good = avg < FAST ? this.good + 1 : 0;
    if (this.good >= 5 && this.i > 0 && now >= this.retry) { this.i--; this.good = 0; this.climbed = now; this.warm = 15; return true; }
    return false;
  }
}

export function webglAvailable(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // The probe's context is given back at once: browsers only allow a handful.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}
