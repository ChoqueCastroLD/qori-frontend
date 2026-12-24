// A finished game played back from its record, with pause, speed and jumps. The
// demo is the same thing with an invented game.
import { useMemo, useState } from "react";
import { colsToCard } from "../../lib/fair/bingo";
import { Playhead } from "../show/playhead";
import { countNumbers, framesOf, REVEAL, scaleFor, useBeat, type Beat, type Game } from "./engine";
import { ballOf, type BingoWinner, type Room } from "./types";

const START = 1200;

export function useTape(game: Game, o: { mode: "replay" | "demo"; slug: string; title: string; prizeUsd: number; winners: BingoWinner[]; meId: string | null; gapMs: number; /** Ball to start from. */ from?: number; viewers?: number }): Room {
  const scale = scaleFor(o.gapMs), end = START + game.last * o.gapMs + REVEAL.end * scale + 50;
  const out = (i: number) => START + i * o.gapMs; // when ball i comes out
  const head = useMemo(() => { const h = new Playhead(0, end); h.seek(o.from ? out(o.from) - 1500 : 0); return h; /* waits for the player to come in */ }, [game]);
  const frame = useMemo(() => framesOf(game), [game]);
  const perNumber = useMemo(() => countNumbers(game.cards), [game]);
  const cards = useMemo(() => game.cards.filter((c) => c.ownerId === o.meId).map((c) => ({ seq: c.seq, ...colsToCard(c.cols) })), [game, o.meId]);
  const [, redraw] = useState(0);

  const read = (): Beat => {
    const ms = head.now(), n = ms < START ? 0 : Math.min(game.last + 1, Math.floor((ms - START) / o.gapMs) + 1);
    if (ms >= end && head.playing) { head.pause(); redraw((x) => x + 1); }
    return { balls: game.balls.slice(0, n), since: n ? ms - out(n - 1) : 0, scale, over: n === game.last + 1, sound: head.speed <= 2 };
  };
  const mine = o.winners.some((w) => w.userId && w.userId === o.meId);
  const { now, subscribe } = useBeat(read, () => (mine ? "you" : o.winners.length > 1 ? "tie" : "single"));
  const act = (fn: () => void) => () => { fn(); redraw((x) => x + 1); };
  const n = now?.official ?? 0, f = frame(n), finished = !!now?.finished;
  return {
    mode: o.mode, slug: o.slug, status: finished ? "finished" : "drawing", title: o.title, prizeUsd: o.prizeUsd,
    balls: game.balls.slice(0, n), ball: now?.phase && now.out ? ballOf(game.balls[now.out - 1]) : null, phase: now?.phase ?? null,
    intervalSec: o.gapMs / 1000, secondsLeft: () => { const ms = head.now(), k = ms < START ? 0 : Math.floor((ms - START) / o.gapMs) + 1; return Math.max(0, (out(k) - ms) / 1000 / head.speed); },
    players: finished ? f.players : f.players.map((p) => (p.won ? { ...p, won: false } : p)), lettersDone: f.lettersDone, totalCards: game.cards.length, cardsPerNumber: perNumber,
    meId: o.meId, cards, win: null, winners: finished ? o.winners : [], viewers: o.viewers ?? 0, subscribe,
    tape: {
      playing: head.playing, speed: head.speed, ball: now?.out ?? 0, last: game.last + 1,
      toggle: act(() => (head.playing ? head.pause() : head.play())),
      seek: (b) => act(() => { const on = head.playing || head.now() >= end; head.seek(b <= 0 ? 0 : b > game.last ? end : out(b - 1)); if (on && b <= game.last) head.play(); })(),
      setSpeed: (x) => act(() => head.setSpeed(x))(),
    },
  };
}
