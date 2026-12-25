// The wall of faces of the show without 3D: how big each one can be, and their colours.
import type { Participant } from "../shared";

export interface Fit { cell: number; gap: number; cols: number; }
export type Some = ReadonlySet<number>;
/** How everybody is right now. Each piece keeps its identity until it changes, and only then is the wall touched. */
export interface Wall { ps: Participant[]; fit: Fit; out: Some; won: Some; mine: Some; hot: Some; }

const HUES = [158, 199, 38, 346, 262, 174, 24, 84, 322, 188];
export const hueOf = (id: string | null | undefined, i: number): number => HUES[[...(id ?? String(i))].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];

/** The biggest face that lets everybody fit in `w` x `h`. */
export function wallFit(n: number, w: number, h: number): Fit {
  for (let cell = 64; cell > 4; cell -= cell > 24 ? 2 : 1) {
    const gap = cell >= 30 ? 6 : cell >= 14 ? 3 : 1, cols = Math.max(1, Math.floor((w + gap) / (cell + gap)));
    if (Math.ceil(n / cols) * (cell + gap) - gap <= h) return { cell, gap, cols: Math.min(cols, n) };
  }
  return { cell: 4, gap: 1, cols: Math.max(1, Math.floor((w + 1) / 5)) };
}
