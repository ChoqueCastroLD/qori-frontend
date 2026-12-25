// What the show of a raffle is made of, for everything that tells it.
export interface Participant {
  number: number;
  ownerId?: string | null;
  username?: string | null;
  nickname: string | null;
  avatarUrl: string | null;
  comment: string | null;
  boughtAt?: string | null;
  suertudo?: boolean;
}

// --- Deterministic PRNG: FNV-1a hash of stable inputs -> mulberry32 stream: the demo is the same raffle for the same seed.
export function hashSeed(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h ^= ((p | 0) + 0x9e3779b9) >>> 0;
    h = Math.imul(h, 0x01000193);
    h ^= h >>> 15;
  }
  return h >>> 0;
}
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rng = (...parts: number[]) => mulberry32(hashSeed(...parts));
