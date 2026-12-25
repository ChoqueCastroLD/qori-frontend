// The wall of faces of the show without 3D: how big each one can be.
/** The biggest face that lets everybody fit in `w` x `h`. */
export function wallFit(n: number, w: number, h: number): { cell: number; gap: number; cols: number } {
  for (let cell = 64; cell > 4; cell -= cell > 24 ? 2 : 1) {
    const gap = cell >= 30 ? 6 : cell >= 14 ? 3 : 1, cols = Math.max(1, Math.floor((w + gap) / (cell + gap)));
    if (Math.ceil(n / cols) * (cell + gap) - gap <= h) return { cell, gap, cols: Math.min(cols, n) };
  }
  return { cell: 4, gap: 1, cols: Math.max(1, Math.floor((w + 1) / 5)) };
}
