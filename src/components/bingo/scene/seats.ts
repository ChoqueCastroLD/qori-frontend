// Where everybody sits. The amphitheatre wraps around the back of the stage and
// its seats are handed out in one fixed order, from the best places outwards,
// so nobody moves when the list is sorted again or somebody arrives.
export const ROWS = 9;
/** Half the arc of the stands, measured from straight behind the machine. */
export const ARC = (128 * Math.PI) / 180;
const R0 = 5.5, DEPTH = 1.15, H0 = 0.5, RISE = 0.52, PITCH = 1.02;
/** Half the width of the stairs that run up the middle: seats there would hide behind the machine. */
export const AISLE = 1.15;
/** Where people sit on row `k`, and how high its step is. */
export const rowRadius = (k: number): number => R0 + DEPTH * k;
export const rowHeight = (k: number): number => H0 + RISE * k;
/** Inner edge of the first step: where the stage ends. */
export const STAGE = R0 - 0.55;
export const STEP = { depth: DEPTH, rise: RISE, lip: 0.55 };

export interface Seat { x: number; y: number; z: number; row: number; /** Angle from straight behind the machine, positive to the right. */ a: number; }
const seatAt = (row: number, a: number): Seat => { const r = rowRadius(row); return { x: r * Math.sin(a), y: rowHeight(row), z: -r * Math.cos(a), row, a }; };

/** The visitor's own place: front row, to the right of the machine, never anybody else's. */
export const MY_SEAT = seatAt(0, (56 * Math.PI) / 180);

/** Every other seat, best first: the front and the sides of the machine fill up
 * before the far ends and the top rows, like a real hall. In the first row every
 * other seat goes later: while there are few people they are drawn bigger
 * (`crowdSize`) and need the room. */
export const SEATS: Seat[] = (() => {
  const all: { s: Seat; score: number }[] = [], best = (52 * Math.PI) / 180;
  for (let k = 0; k < ROWS; k++) {
    const r = rowRadius(k), n = Math.floor((r * 2 * ARC) / PITCH);
    for (let j = 0; j < n; j++) {
      const a = -ARC + ((j + 0.5) * 2 * ARC) / n;
      if (Math.abs(a) * r < AISLE + 0.4) continue;
      if (k === 0 && Math.abs(a - MY_SEAT.a) * r < PITCH * 0.8) continue;
      // A tiny deterministic jitter in the score so the edge of the crowd isn't a ruler line.
      all.push({ s: seatAt(k, a), score: k + Math.abs(Math.abs(a) - best) * 1.35 + (((j * 7919 + k * 104729) % 97) / 97) * 0.35 + (k === 0 && j % 2 ? 0.8 : 0) });
    }
  }
  return all.sort((p, q) => p.score - q.score).map((x) => x.s);
})();

/** How big people are drawn, by how many they are: a handful shouldn't get lost in the hall. */
export const crowdSize = (n: number): number => 1 + 0.5 * Math.min(1, Math.max(0, (26 - n) / 20));

/** Hands seats out and remembers them. */
export class Seating {
  private taken = new Map<string, number>();
  private free: boolean[] = SEATS.map(() => true);
  private next = 0;
  private me: string | null = null;
  /** Highest row in use, to know how many steps to build. */
  top = 0;
  /** The seat of `id`, giving one if needed. Null when the hall is full. */
  seat(id: string, isMe: boolean): Seat | null {
    if (isMe) { this.leave(id); this.me = id; return MY_SEAT; }
    if (this.me === id) this.me = null;
    let i = this.taken.get(id);
    if (i === undefined) {
      while (this.next < SEATS.length && !this.free[this.next]) this.next++;
      if (this.next >= SEATS.length) return null;
      i = this.next; this.free[i] = false; this.taken.set(id, i);
    }
    if (SEATS[i].row > this.top) this.top = SEATS[i].row;
    return SEATS[i];
  }
  /** How good the seat is: 0 is the best one. The visitor's own counts as best. */
  rank(id: string): number { return this.me === id ? 0 : this.taken.get(id) ?? SEATS.length; }
  leave(id: string): void {
    const i = this.taken.get(id);
    if (i === undefined) return;
    this.taken.delete(id); this.free[i] = true;
    if (i < this.next) this.next = i;
  }
}
