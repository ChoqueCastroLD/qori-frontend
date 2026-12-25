// Stamping the numbers on my cards. The game marks them by itself, so stamping
// is pure pleasure: whoever does it in time builds a streak, and whoever
// doesn't loses nothing, the number stamps itself when the next ball comes out.
import { useEffect, useMemo, useRef, useState } from "react";
import { playSfx } from "../hall/sound/desk";
import { columnsOf, type Room } from "./types";

export interface Stamps {
  /** The number on screen, if it's on my cards and nobody stamped it yet: tap it. */
  waiting: number | null;
  /** The ones I stamped myself. */
  mine: ReadonlySet<number>;
  /** Stamped in time, one after the other. */
  streak: number; best: number;
  stamp: (n: number) => void;
  /** Awaited numbers I circled, by card: `${seq}:${n}`. */
  circles: ReadonlySet<string>;
  circle: (seq: number, n: number) => void;
}
const NONE: ReadonlySet<never> = new Set();

export function useStamps(room: Room, byHand: boolean): Stamps {
  const numbers = useMemo(() => new Set(room.cards.flatMap((c) => columnsOf(c).flat())), [room.cards]);
  // It can be stamped from the moment it's seen, not only once it's called.
  const seen = room.phase === "number" || room.phase === "call" ? room.ball!.number : null, last = room.phase === null ? (room.balls.at(-1) ?? null) : null;
  const now = seen ?? last, on = byHand && room.status === "drawing" && now !== null && numbers.has(now) ? now : null;
  const [mine, setMine] = useState<ReadonlySet<number>>(NONE), [streak, setStreak] = useState(0), [best, setBest] = useState(0);
  const [circles, setCircles] = useState<ReadonlySet<string>>(NONE);

  // Another game, or a jump in a replay: start over.
  const count = room.balls.length, before = useRef(count);
  useEffect(() => { const was = before.current; before.current = count; if (count < was || count > was + 1) { setMine(NONE); setStreak(0); } }, [count]);
  // It went by without being stamped.
  const missed = useRef<number | null>(null);
  useEffect(() => { const was = missed.current; missed.current = on; if (was !== null && was !== on && !mine.has(was)) setStreak(0); }, [on]);

  return {
    waiting: on !== null && !mine.has(on) ? on : null, mine, streak, best, circles,
    stamp: (n) => {
      if (n !== on || mine.has(n)) return;
      const next = streak + 1;
      setMine((s) => new Set(s).add(n)); setStreak(next); setBest((b) => Math.max(b, next));
      playSfx("stamp", next);
      navigator.vibrate?.(next % 5 ? 18 : [18, 40, 28]);
    },
    circle: (seq, n) => { const key = `${seq}:${n}`; playSfx("circle"); setCircles((s) => { const next = new Set(s); if (!next.delete(key)) next.add(key); return next; }); },
  };
}
