// What everybody in the hall needs to know about the game: which ball counts
// already, what sounds with it, and how each player is doing.
import { useEffect, useRef, useState } from "react";
import { colsToCard, type BingoCols } from "../../lib/fair/bingo";
import { mood, playSfx } from "../hall/sound/desk";
import { finaleAt, phaseAt, REVEAL, type Phase, type Pulse } from "./clock";
import { ballOf, LETTERS, perLetter, type BingoLetter, type MyCard, type Participant } from "./types";
import { primeCall, sayLetter, sayNumber, sayWin } from "./voice";

export interface Now {
  stage: Pulse["stage"];
  /** Balls out, and balls already called. A ball counts (marks cards, moves the ranking) once called. */
  out: number; official: number;
  phase: Phase; finished: boolean;
}
export interface Ear {
  /** What the voice says at the end. */
  endLine: () => "you" | "single" | "tie";
  /** Share of the cards that had this number, 0 to 1: how loud the crowd gets. */
  share: (n: number) => number;
  /** Fewest numbers missing on any card: the music tightens. */
  closest: () => number;
}
const SAME: (keyof Now)[] = ["stage", "out", "phase", "finished"];

/** Follows the game and makes it sound. Loud only while it plays at a human speed. */
export function useBeat(read: () => Pulse | null, ear: Ear): Now | null {
  const [now, setNow] = useState<Now | null>(null);
  const latest = useRef({ read, ear });
  latest.current = { read, ear };
  useEffect(() => {
    let prev: Now | null = null, counted = 0, warned = false;
    const tick = () => {
      const { read, ear } = latest.current, p = read();
      if (!p) return;
      const out = p.balls.length, phase = out ? phaseAt(p.since, p.scale) : null, settled = phase === null || phase === "call";
      const next: Now = { stage: p.stage, out, phase, official: settled ? out : out - 1, finished: finaleAt(p) >= 0 };
      const loud = p.speed > 0 && p.speed <= 2, near = p.stage === "playing" && !next.finished ? ear.closest() : 25, was = prev;
      mood(!p.speed ? null : p.stage === "lobby" ? "lobby" : next.finished ? "party" : near <= 1 ? "tense" : "play");
      // The last seconds before it starts, and before a ball that could be the last.
      const count = loud && (p.stage === "lobby" || near <= 1) && p.left <= 3400 ? Math.ceil(p.left / 1000) : 0;
      if (count && count !== counted && count <= 3) playSfx("tick", count === 1 ? 1 : 0);
      counted = count;
      if (was && SAME.every((k) => was[k] === next[k])) return;
      prev = next;
      setNow(next);
      if (!was || !loud) return;
      const n = out ? p.balls[out - 1] : 0, ball = out ? ballOf(n) : null;
      if (was.stage === "lobby" && next.stage === "playing") playSfx("start");
      const squeeze = p.scale / p.speed;
      if (ball && out === was.out + 1 && phase === "flight") { playSfx("draw", squeeze); primeCall(ball.letter, n); }
      if (ball && out === was.out && phase !== was.phase) {
        if (phase === "letter") { playSfx("sting"); sayLetter(ball.letter, n, squeeze); if (near <= 3) playSfx("roll", ((REVEAL.number - REVEAL.letter) / 1000) * squeeze); }
        if (phase === "number") { playSfx("reveal"); sayNumber(ball.letter, n, squeeze); }
        if (phase === "call") playSfx("applause", ear.share(n));
        if (phase === null && near <= 1 && !warned) { warned = true; playSfx("near"); }
      }
      if (next.finished && !was.finished && was.out === out) { playSfx("bingo"); window.setTimeout(() => sayWin(latest.current.ear.endLine()), 1600); }
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => { window.clearInterval(id); mood(null); };
  }, []);
  return now;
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
    const lettersDone = perLetter();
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
/** The card somebody won with: full at the winning ball. */
export function winningCard(game: Game, ownerId: string | null): MyCard | null {
  const out = new Set(game.balls.slice(0, game.last + 1)), c = game.cards.find((c) => c.ownerId === ownerId && LETTERS.every((L) => c.cols[L].every((n) => out.has(n))));
  return c ? { seq: c.seq, ...colsToCard(c.cols) } : null;
}
export function countNumbers(cards: { cols: BingoCols }[]): Record<number, number> {
  const per: Record<number, number> = {};
  for (const c of cards) for (const L of LETTERS) for (const n of c.cols[L]) per[n] = (per[n] ?? 0) + 1;
  return per;
}
