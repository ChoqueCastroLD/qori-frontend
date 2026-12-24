// A finished game played back from its record, with pause, speed and jumps. The
// demo is the same thing with an invented game.
import { useEffect, useMemo, useState } from "react";
import { colsToCard } from "../../lib/fair/bingo";
import { Playhead } from "../show/playhead";
import { REVEAL, scaleFor, type Pulse } from "./clock";
import { countNumbers, framesOf, useBeat, type Game } from "./engine";
import { endMoment, momentsOf, startMoment } from "./moments";
import { yearOf } from "../hall/theme";
import { ballOf, type BingoLetter, type BingoWinner, type Moment, type Room, type Theme } from "./types";
import { useGuess } from "./useGuess";

/** The party goes on for a while after the last ball. */
const PARTY = 45_000;

export interface TapeOptions {
  mode: "replay" | "demo"; slug: string; title: string; prizeUsd: number; theme: Theme;
  winners: BingoWinner[]; meId: string | null; viewers?: number;
  gapMs: number; /** Ball to start from; 0 is the entrance. */ from?: number; /** Time in the lobby before the entrance. */ lobbyMs?: number;
  /** When it was really played, to place what was said then. */
  played: { startsAt: number; intervalMs: number };
  /** Invented votes for the letter of a ball (the demo). */
  votes?: (ball: number) => Record<BingoLetter, number>;
}

export function useTape(game: Game, o: TapeOptions): { room: Room; /** The moment of the original game being shown (ms). */ playedAt: () => number } {
  const gap = o.gapMs, scale = scaleFor(gap), balls = game.last + 1, before = o.lobbyMs ?? 0;
  const out = (i: number) => before + (i + 1) * gap; // when ball i comes out: the first gap is the entrance
  const end = out(game.last) + REVEAL.end * scale;
  const head = useMemo(() => { const h = new Playhead(0, end + PARTY); h.seek(o.from ? out(o.from) - 1500 : 0); return h; /* waits for the player to come in */ }, [game]);
  const frame = useMemo(() => framesOf(game), [game]);
  const slices = useMemo(() => new Map<number, number[]>(), [game]);
  const upTo = (n: number) => { let s = slices.get(n); if (!s) slices.set(n, (s = game.balls.slice(0, n))); return s; };
  const perNumber = useMemo(() => countNumbers(game.cards), [game]);
  const cards = useMemo(() => game.cards.filter((c) => c.ownerId === o.meId).map((c) => ({ seq: c.seq, ...colsToCard(c.cols) })), [game, o.meId]);
  const [, redraw] = useState(0);

  const read = (): Pulse => {
    const ms = head.now(), speed = head.playing ? head.speed : 0;
    if (ms < before) return { stage: "lobby", balls: upTo(0), since: 0, scale, gap, left: before - ms, over: false, speed };
    const n = Math.max(0, Math.min(balls, Math.floor((ms - before) / gap))), over = n === balls;
    return { stage: "playing", balls: upTo(n), since: n ? ms - out(n - 1) : ms - before, scale, gap, left: over ? Infinity : out(n) - ms, over, speed };
  };
  // The original went slower: same balls, more time between them.
  const { startsAt, intervalMs } = o.played;
  const playedMs = (ms: number) => (ms <= out(game.last) ? startsAt + ((ms - before) / gap) * intervalMs : startsAt + balls * intervalMs + (ms - out(game.last)));
  const iso = (ms: number) => new Date(playedMs(ms)).toISOString();

  const mine = o.winners.some((w) => w.userId && w.userId === o.meId);
  const now = useBeat(read, {
    endLine: () => (mine ? "you" : o.winners.length > 1 ? "tie" : "single"),
    share: (n) => (perNumber[n] ?? 0) / Math.max(1, game.cards.length),
    closest: () => { const n = read().balls.length; return n ? 25 - (frame(Math.max(0, n - 1)).players[0]?.marks ?? 1) : 24; },
  });
  const n = now?.official ?? 0, f = frame(n), finished = !!now?.finished, waiting = now?.stage === "lobby";
  // The end is to be enjoyed, not fast-forwarded.
  useEffect(() => { if (finished && head.speed !== 1) { head.setSpeed(1); redraw((x) => x + 1); } }, [finished]);

  const told = useMemo(() => {
    const memo: Moment[][] = [], scene = (k: number) => ({ players: frame(k).players, meId: o.meId });
    return (i: number) => (memo[i] ??= momentsOf({ balls: upTo(i + 1), at: iso(out(i) + REVEAL.call * scale), had: perNumber[game.balls[i]] ?? 0, before: scene(i), after: scene(i + 1) }));
  }, [game, o.meId]);
  const moments = useMemo(() => waiting ? [] : [startMoment(iso(before), game.players.length, game.cards.length), ...Array.from({ length: n }, (_, i) => told(i)).flat(), ...(finished ? [endMoment(iso(end), o.winners, o.meId)] : [])], [told, n, finished, waiting]);

  const guess = useGuess({ slug: null, pulse: read, now, fake: o.votes, meId: o.meId });
  const act = (fn: () => void) => () => { fn(); redraw((x) => x + 1); };
  return {
    playedAt: () => playedMs(head.now()),
    room: {
      mode: o.mode, slug: o.slug, status: waiting ? "lobby" : finished ? "finished" : "drawing", title: o.title, prizeUsd: o.prizeUsd, theme: o.theme, year: yearOf(o.title, startsAt || null), pulse: read,
      lobby: waiting ? { closesAt: iso(before), open: read().left > 6000, free: true, sold: game.cards.length, total: Math.ceil(game.cards.length / 50) * 50 } : null,
      balls: upTo(n), ball: now?.phase && now.out ? ballOf(game.balls[now.out - 1]) : null, phase: now?.phase ?? null,
      intervalSec: o.mode === "replay" ? intervalMs / 1000 : gap / 1000, secondsLeft: () => { const p = read(); return p.over ? 0 : Math.max(0, p.left / 1000 / (p.speed || 1)); },
      players: finished ? f.players : f.players.map((p) => (p.won ? { ...p, won: false } : p)), lettersDone: f.lettersDone, totalCards: game.cards.length, cardsPerNumber: perNumber,
      meId: o.meId, cards, win: null, winners: finished ? o.winners : [], viewers: o.viewers ?? 0, moments, guess,
      tape: {
        playing: head.playing && !finished, speed: head.speed, ball: now?.out ?? 0, last: balls,
        toggle: act(() => { if (finished) { head.seek(0); head.play(); } else if (head.playing) head.pause(); else head.play(); }),
        seek: (b) => act(() => { const on = head.playing; head.pause(); head.seek(b <= 0 ? 0 : out(Math.min(b, balls) - 1)); if (on || b >= balls) head.play(); })(),
        setSpeed: (x) => act(() => head.setSpeed(x))(),
      },
    },
  };
}
