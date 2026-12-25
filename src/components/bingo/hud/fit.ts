// How big everything is on this screen. Sizes follow the height too, so a short
// phone still leaves room for the ball.
import type { Layout } from "../../hall/useLayout";

export interface Fit {
  /** A card and its cells, in px. */
  cardW: number; cellH: number;
  /** Phones: the row of phrases and reactions is always there (otherwise it opens over the card), and so is the line with every card's count. */
  quick: boolean; pills: boolean;
  /** Phones: a second line on top, for what this is and how the race goes. Not on the shortest ones. */
  second: boolean;
  /** Big desktops: the columns and their text grow with the window. */
  zoom: number;
  /** Sides: the columns' widths, and how many cards go next to each other. */
  left: number; right: number; cols: number;
  /** Speech bubbles over the avatars at once. */
  bubbles: number;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** A card is its header, the five letters and five rows of cells. */
const CARD_CHROME = 76, CELL_GAP = 3;
/** Phones: the bar on top, the words under the show (Stack keeps that place) and the bar to talk. */
const TOP = 60, DOCK = 58;
export const SLOT = 82;

export function fitOf(l: Layout, o: { tape: boolean; cards: number }): Fit {
  const { w, h } = l;
  if (l.kind === "stack") {
    // The show comes first: a quarter of the screen is the ball's alone (the hall ignores anything under 140 px), and the cards take what's left.
    const quick = h >= 700, second = h >= 600, pills = o.cards > 1 && second, clear = clamp(Math.round(h * 0.22), 142, 280);
    const rest = h - TOP - (second ? 32 : 0) - SLOT - (pills ? 34 : 6) - DOCK - (quick ? 44 : 0) - (o.tape ? 50 : 0) - CARD_CHROME - clear;
    return { cardW: w >= 640 ? 328 : Math.min(w - 20, 372), cellH: clamp(Math.floor(rest / 5) - CELL_GAP, 22, 48), quick, pills, second, zoom: 1, left: 0, right: 0, cols: 1, bubbles: 2 };
  }
  if (l.low) {
    const cardW = clamp(Math.round(w * 0.28), 208, 252), pills = o.cards > 1;
    return { cardW, cellH: clamp(Math.floor((h - 64 - (pills ? 34 : 6) - CARD_CHROME - 8) / 5) - CELL_GAP, 22, 40), quick: false, pills, second: false, zoom: 1, left: cardW + 20, right: clamp(Math.round(w * 0.29), 216, 264), cols: 1, bubbles: 2 };
  }
  const zoom = clamp(Math.min(w / 1480, h / 860), 1, 1.4), cols = w / zoom >= 1560 && o.cards > 1 ? 2 : 1, cardW = w >= 1200 ? 272 : 244;
  return { cardW, cellH: w >= 1200 ? 44 : 40, quick: true, pills: o.cards > cols, second: false, zoom, left: cols * cardW + (cols - 1) * 12 + 32, right: w >= 1500 ? 380 : w >= 1200 ? 340 : 296, cols, bubbles: 4 };
}
