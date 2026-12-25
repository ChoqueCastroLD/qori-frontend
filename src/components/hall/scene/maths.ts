// A little maths the scenes share. Nothing of three.js in here: the panels use
// some of it too, and they load long before the 3D does.
export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 at `a`, 1 at `b`, smooth in between (works with a > b too). */
export const ramp = (a: number, b: number, x: number): number => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const outCubic = (t: number): number => 1 - (1 - sat(t)) ** 3;
export const inOut = (t: number): number => { const x = sat(t); return x * x * (3 - 2 * x); };
export const outBack = (t: number, s = 1.7): number => { const x = sat(t) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
/** Eases `cur` towards `to` at `rate` per second, whatever the frame rate. */
export const damp = (cur: number, to: number, rate: number, dt: number): number => to + (cur - to) * Math.exp(-rate * dt);
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** A repeatable stream of numbers in [0, 1). */
export function rng(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
