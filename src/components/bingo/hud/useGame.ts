// How the game is going for me: my cards, closest first, what each one is
// missing and where I stand among the others.
import { useMemo, useRef } from "react";
import { columnsOf, missingOf, type MyCard, type Participant, type Room } from "../types";

export interface Ranked { card: MyCard; missing: number[]; }
export interface MyGame {
  /** Called so far. */
  drawn: Set<number>;
  /** My cards, the closest to winning first. */
  cards: Ranked[];
  /** Numbers that would give me the bingo right now. */
  lucky: number[];
  /** On how many of my cards a number is. */
  has: (n: number) => number;
  me: Participant | null; /** From 1. */ place: number | null;
  won: boolean;
}

export function useGame(room: Room): MyGame {
  const drawn = useMemo(() => new Set(room.balls), [room.balls.length, room.balls.at(-1)]);
  // A card only moves ahead of another when it's strictly closer: with eight
  // cards a few numbers apart, the order would otherwise dance with every ball.
  const order = useRef<number[]>([]);
  const cards = useMemo(() => {
    const by = new Map(room.cards.map((c) => [c.seq, c])), kept = order.current.filter((s) => by.has(s)), known = new Set(kept);
    const list = [...kept, ...room.cards.filter((c) => !known.has(c.seq)).map((c) => c.seq)].map((s) => ({ card: by.get(s)!, missing: missingOf(by.get(s)!, drawn) })).sort((a, b) => a.missing.length - b.missing.length);
    order.current = list.map((x) => x.card.seq);
    return list;
  }, [room.cards, drawn]);
  const counts = useMemo(() => { const m = new Map<number, number>(); for (const c of room.cards) for (const n of columnsOf(c).flat()) if (n !== null) m.set(n, (m.get(n) ?? 0) + 1); return m; }, [room.cards]);
  const lucky = useMemo(() => [...new Set(cards.filter((x) => x.missing.length === 1).map((x) => x.missing[0]))].sort((a, b) => a - b), [cards]);
  const at = room.meId ? room.players.findIndex((p) => p.userId === room.meId) : -1;
  return {
    drawn, cards, lucky, has: (n) => counts.get(n) ?? 0, me: at < 0 ? null : room.players[at], place: at < 0 ? null : at + 1,
    won: !!room.win || room.winners.some((w) => !!w.userId && w.userId === room.meId),
  };
}
