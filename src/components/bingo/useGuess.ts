// "¿Qué letra sale?": between two balls everybody can bet on the next letter.
// Only for fun: no lingotes in, no prize out. Live, the server counts the votes
// and keeps the ranking; in a replay or the demo one plays alone.
import { useEffect, useMemo, useRef, useState } from "react";
import { live } from "../../lib/live";
import { playSfx } from "../hall/sound/desk";
import type { Now } from "./engine";
import { LETTERS, letterOf, perLetter, type BingoLetter, type Guess, type Pulse } from "./types";

type Top = Guess["top"];
/** What the server tells about it. `ball` counts from 1. */
export interface GuessVotes { ball: number; votes: Record<BingoLetter, number>; }
export interface GuessResult { ball: number; right: number; total: number; users: string[]; top: Top; }
export interface GuessState extends GuessVotes { top: Top; me: { letter: BingoLetter | null; hits: number; streak: number } | null; }

/** Balls of each letter still inside: 15 of each to begin with. */
export function lettersLeft(balls: number[]): Record<BingoLetter, number> {
  const left = perLetter(15);
  for (const n of balls) left[letterOf(n)]--;
  return left;
}

export function useGuess(o: { slug: string | null; pulse: () => Pulse | null; now: Now | null; /** Live: what the server knew when we came in. */ start?: GuessState | null; /** Demo: invented votes for a ball. */ fake?: (ball: number) => Record<BingoLetter, number>; meId: string | null }): Guess | null {
  const { now } = o, out = now?.out ?? 0, ball = out + 1; // the one being guessed
  const [mine, setMine] = useState<{ ball: number; letter: BingoLetter } | null>(null);
  const [votes, setVotes] = useState<GuessVotes>({ ball: 0, votes: perLetter() });
  const [results, setResults] = useState<GuessResult | null>(null);
  const [score, setScore] = useState({ hits: 0, streak: 0 }), [last, setLast] = useState<Guess["last"]>(null);

  // --- what the server says
  const started = useRef(false);
  useEffect(() => {
    if (!o.start || started.current) return;
    started.current = true;
    setVotes({ ball: o.start.ball, votes: o.start.votes });
    if (o.start.top.length) setResults({ ball: 0, right: 0, total: 0, users: [], top: o.start.top });
    if (o.start.me) { setScore({ hits: o.start.me.hits, streak: o.start.me.streak }); if (o.start.me.letter) setMine({ ball: o.start.ball, letter: o.start.me.letter }); }
  }, [o.start]);
  useEffect(() => {
    if (!o.slug) return;
    return live().on((e) => {
      if (!("t" in e)) return;
      if (e.t === "guesses" && e.slug === o.slug) setVotes({ ball: e.ball, votes: e.votes });
      if (e.t === "guessed" && e.slug === o.slug) { setResults({ ball: e.ball, right: e.right, total: e.total, users: e.users, top: e.top }); }
    });
  }, [o.slug]);

  // --- the letter shows: was I right?
  const shown = now && now.phase !== "flight" ? out : out - 1; // balls whose letter everybody has seen
  const judged = useRef<number | null>(null);
  useEffect(() => {
    if (!now) return;
    const was = judged.current;
    judged.current = shown;
    if (was === null || shown !== was + 1 || !shown) { if (was !== null && shown !== was) setLast(null); return; }
    const p = o.pulse(), n = p?.balls[shown - 1];
    if (!n) return;
    const letter = letterOf(n), my = mine?.ball === shown ? mine.letter : null, ok = my === letter;
    setLast({ ball: shown, letter, mine: my, right: ok ? 1 : 0, total: my ? 1 : 0, users: ok && o.meId ? [o.meId] : [] });
    if (my) { setScore((s) => ({ hits: s.hits + (ok ? 1 : 0), streak: ok ? s.streak + 1 : 0 })); playSfx(ok ? "right" : "wrong"); }
  }, [shown, !now]);

  const left = useMemo(() => lettersLeft(o.pulse()?.balls.slice(0, shown) ?? []), [shown]);
  if (!now) return null;
  const open = now.stage === "playing" && !now.finished && (now.phase === null || now.phase === "call") && !o.pulse()?.over;
  const chosen = mine?.ball === ball ? mine.letter : null;
  // My own vote shows at once, before the server counts it.
  const tally = votes.ball === ball ? votes.votes : o.fake && open ? o.fake(ball) : perLetter();
  const count = !o.slug && chosen ? { ...tally, [chosen]: tally[chosen] + 1 } : chosen && !LETTERS.some((l) => tally[l]) ? { ...tally, [chosen]: 1 } : tally;
  return {
    open, mine: chosen, votes: count, left, hits: score.hits, streak: score.streak, top: results?.top ?? [],
    last: last && results && results.ball === last.ball ? { ...last, right: results.right, total: results.total, users: results.users } : last,
    choose: (letter) => {
      const p = o.pulse();
      if (!open || !p || p.balls.length + 1 !== ball || !left[letter]) return;
      setMine({ ball, letter }); playSfx("guess");
      if (o.slug) live().guess(letter);
    },
  };
}
