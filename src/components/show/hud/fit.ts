// How big everything is on this screen: the show comes first, the panels take
// what a phone can spare and grow with a big window.
import type { Layout } from "../../hall/useLayout";

export interface Fit {
  /** Phones: the row of phrases is always there (otherwise it opens over my tickets). */
  quick: boolean;
  /** The place kept under the action for what's happening in words, in px: always the same, so the camera stays put. */
  slot: number;
  /** Big desktops: the columns and their text grow with the window. */
  zoom: number;
  /** Sides: the columns' widths. */
  left: number; right: number;
  /** Little height (a small phone, or one on its side): the big cards say only what's needed, so the action keeps its place. */
  tight: boolean;
  /** Speech bubbles and floating lines at once. */
  bubbles: number; lines: number;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function fitOf(l: Layout): Fit {
  const { w, h } = l;
  if (l.kind === "stack") return { quick: h >= 760, slot: 86, tight: h < 640, zoom: 1, left: 0, right: 0, bubbles: 2, lines: h >= 700 ? 3 : 2 };
  if (l.low) return { quick: false, slot: 70, tight: true, zoom: 1, left: clamp(Math.round(w * 0.24), 176, 216), right: clamp(Math.round(w * 0.29), 216, 264), bubbles: 2, lines: 0 };
  return { quick: true, slot: 92, tight: false, zoom: clamp(Math.min(w / 1480, h / 860), 1, 1.4), left: w >= 1500 ? 340 : w >= 1200 ? 304 : 256, right: w >= 1500 ? 380 : w >= 1200 ? 340 : 288, bubbles: 4, lines: 0 };
}
