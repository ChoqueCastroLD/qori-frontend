// What the bingo room shows, whoever provides it: the live game, a replay or
// the demo.
import type { BingoCard } from "../../lib/fair/bingo";

export type { BingoCard };
export type BingoLetter = "B" | "I" | "N" | "G" | "O";
export const LETTERS: BingoLetter[] = ["B", "I", "N", "G", "O"];
export const LETTER_COLORS: Record<BingoLetter, string> = { B: "#3b82f6", I: "#ef4444", N: "#8b5cf6", G: "#0f9f6e", O: "#ea8a0a" };

export interface Ball { letter: BingoLetter; number: number; }
export const ballOf = (n: number): Ball => ({ letter: LETTERS[Math.min(4, Math.floor((n - 1) / 15))], number: n });

export interface Participant {
  userId: string; nickname: string; username?: string | null; avatarUrl: string | null; suertudo: boolean;
  /** Columns full on their best card, marked cells on it (free centre included) and how many cards they hold. */
  bestLetters: BingoLetter[]; marks: number; cards: number;
  won?: boolean;
}
export interface MyCard extends BingoCard { seq: number; }
export interface BingoWinner { userId: string | null; nickname: string; avatarUrl: string | null; shareUsd: number; cards: number; message?: string | null; }
export interface MyWin { shareUsd: number; claimCodes: string[]; prizeStatus: string; cards?: number; }

/** The beats of a ball: it flies out, its letter, its number, the call. */
export type Phase = "flight" | "letter" | "number" | "call" | null;
export type SceneEvent = { type: "draw"; ball: Ball; scale: number } | { type: "bingo" } | { type: "jump" };
export interface FloatingReaction { id: number; emoji: string; x: number; userId: string | null; }

/** Controls of a replay. */
export interface Tape { playing: boolean; speed: number; ball: number; last: number; toggle: () => void; seek: (ball: number) => void; setSpeed: (x: number) => void; }

export interface Room {
  mode: "live" | "replay" | "demo";
  slug: string;
  status: "drawing" | "finished";
  title: string;
  prizeUsd: number;
  /** Balls already called, in order. The one being revealed isn't in yet. */
  balls: number[];
  ball: Ball | null;
  phase: Phase;
  intervalSec: number;
  /** Seconds until the next ball, right now. */
  secondsLeft: () => number;
  players: Participant[];
  lettersDone: Record<BingoLetter, number>;
  totalCards: number;
  cardsPerNumber: Record<number, number>;
  meId: string | null;
  cards: MyCard[];
  win: MyWin | null;
  winners: BingoWinner[];
  viewers: number;
  tape?: Tape;
  subscribe: (fn: (e: SceneEvent) => void) => () => void;
}

// ------------------------------------------------------------------- cards
export const columnsOf = (c: BingoCard): (number | null)[][] => [c.B, c.I, c.N, c.G, c.O];
/** Numbers still missing to fill the card. */
export const missingOf = (c: BingoCard, drawn: Set<number>): number[] => columnsOf(c).flat().filter((n): n is number => n !== null && !drawn.has(n));
