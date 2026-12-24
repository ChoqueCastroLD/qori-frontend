// The room's clock and arithmetic, shared by the live game, replays and the
// demo. Everything on screen follows from two facts: how many balls are out and
// how long ago the last one came out.
import { useEffect, useRef, useState } from "react";
import { type BingoCols } from "../../lib/fair/bingo";
import { playCall, playSfx, playWin, primeCall } from "./audio";
import { ballOf, LETTERS, type BingoLetter, type Participant, type Phase, type SceneEvent } from "./types";

/** When each beat of a reveal starts, in ms after the ball comes out. */
export const REVEAL = { letter: 1350, number: 2600, call: 3700, end: 5300 };
/** Short intervals squeeze the reveal so it always fits between two balls. */
export const scaleFor = (gapMs: number): number => Math.min(1, (gapMs * 0.78) / REVEAL.end);
export function phaseAt(since: number, scale: number): Phase {
  const t = since / scale;
  return t < 0 || t >= REVEAL.end ? null : t >= REVEAL.call ? "call" : t >= REVEAL.number ? "number" : t >= REVEAL.letter ? "letter" : "flight";
}

export interface Beat {
  /** Balls out so far, the last one included. */
  balls: number[];
  /** Ms since the last one came out. */
  since: number;
  scale: number;
  /** The last ball out is the winning one. */
  over: boolean;
  /** Voice and effects: off while skipping fast through a replay. */
  sound?: boolean;
}
export interface Now { out: number; official: number; phase: Phase; finished: boolean; }

/**
 * Follows the game and fires sounds and scene events as things happen. A ball
 * counts (marks cards, moves the ranking) only once it has been called.
 */
export function useBeat(read: () => Beat | null, endLine: () => "you" | "single" | "tie"): { now: Now | null; subscribe: (fn: (e: SceneEvent) => void) => () => void } {
  const [now, setNow] = useState<Now | null>(null);
  const listeners = useRef(new Set<(e: SceneEvent) => void>());
  const latest = useRef({ read, endLine });
  latest.current = { read, endLine };
  useEffect(() => {
    let prev: Now | null = null;
    const emit = (e: SceneEvent) => listeners.current.forEach((fn) => fn(e));
    const tick = () => {
      const b = latest.current.read();
      if (!b) return;
      const out = b.balls.length, phase = out ? phaseAt(b.since, b.scale) : null, settled = phase === null || phase === "call";
      const next: Now = { out, phase, official: settled ? out : out - 1, finished: b.over && phase === null };
      if (prev && prev.out === next.out && prev.phase === next.phase && prev.finished === next.finished) return;
      const ball = out ? ballOf(b.balls[out - 1]) : null, loud = b.sound !== false;
      if (prev && out !== prev.out) {
        if (out === prev.out + 1 && phase === "flight") { if (loud) { playSfx("pop"); primeCall(ball!.letter, ball!.number); } emit({ type: "draw", ball: ball!, scale: b.scale }); }
        else emit({ type: "jump" });
      }
      if (prev && loud && ball && phase !== prev.phase) {
        if (phase === "letter") playCall(ball.letter, ball.number);
        if (phase === "call") playSfx("mark");
      }
      if (prev && next.finished && !prev.finished && prev.out === out) { emit({ type: "bingo" }); if (loud) { playSfx("bingo"); window.setTimeout(() => playWin(latest.current.endLine()), 650); } }
      prev = next;
      setNow(next);
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, []);
  return { now, subscribe: (fn) => { listeners.current.add(fn); return () => { listeners.current.delete(fn); }; } };
}

// ------------------------------------------------- a whole recorded game
export interface GameCard { seq: number; ownerId: string; cols: BingoCols; }
export interface GamePlayer { userId: string; nickname: string; username?: string | null; avatarUrl: string | null; suertudo: boolean; }
export interface Game { cards: GameCard[]; players: GamePlayer[]; balls: number[]; /** Index of the winning ball. */ last: number; }
export interface Frame { players: Participant[]; lettersDone: Record<BingoLetter, number>; }

/** Everybody's best card after N balls (same rules as the server's). */
export function framesOf(game: Game): (n: number) => Frame {
  const at = new Int16Array(76).fill(999);
  game.balls.forEach((b, i) => { at[b] = i; });
  const memo = new Map<number, Frame>();
  return (n) => {
    const hit = memo.get(n);
    if (hit) return hit;
    const lettersDone: Frame["lettersDone"] = { B: 0, I: 0, N: 0, G: 0, O: 0 };
    const best = new Map<string, { marks: number; letters: BingoLetter[]; cards: number }>();
    for (const c of game.cards) {
      let marks = 1;
      const letters: BingoLetter[] = [];
      for (const L of LETTERS) { let full = true; for (const x of c.cols[L]) if (at[x] < n) marks++; else full = false; if (full) { letters.push(L); lettersDone[L]++; } }
      const cur = best.get(c.ownerId);
      if (!cur) best.set(c.ownerId, { marks, letters, cards: 1 });
      else { cur.cards++; if (marks > cur.marks) { cur.marks = marks; cur.letters = letters; } }
    }
    const players = game.players.map((p) => { const b = best.get(p.userId)!; return { ...p, marks: b.marks, bestLetters: b.letters, cards: b.cards, won: b.marks === 25 }; }).sort((a, b) => b.marks - a.marks);
    const frame = { players, lettersDone };
    if (memo.size > 100) memo.clear();
    memo.set(n, frame);
    return frame;
  };
}
export function countNumbers(cards: { cols: BingoCols }[]): Record<number, number> {
  const per: Record<number, number> = {};
  for (const c of cards) for (const L of LETTERS) for (const n of c.cols[L]) per[n] = (per[n] ?? 0) + 1;
  return per;
}
