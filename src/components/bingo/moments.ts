// What just happened in the game, in words. The chat shows them between the
// messages, so whoever is reading or typing doesn't miss anything.
import { useEffect, useRef, useState } from "react";
import { usd } from "../../lib/format";
import { ballOf, letterOf, type BingoWinner, type Moment, type Participant } from "./types";

const FULL = 25;
const cards = (n: number) => `${n} ${n === 1 ? "tarjeta" : "tarjetas"}`;
/** "Ana", "Ana y Luis", "Ana, Luis y 3 más". */
export function names(list: { nickname: string }[]): string {
  const n = list.map((p) => p.nickname);
  return n.length < 3 ? n.join(" y ") : n.length === 3 ? `${n[0]}, ${n[1]} y ${n[2]}` : `${n[0]}, ${n[1]} y ${n.length - 2} más`;
}

/** Everybody at a point of the game, sorted by who is closest. */
export interface Scene { players: Participant[]; meId: string | null; }
const leader = (s: Scene): Participant | null => (s.players[0] && s.players[0].marks > (s.players[1]?.marks ?? 0) ? s.players[0] : null);

/** How many of the last balls had the same letter. */
const inARow = (balls: number[]): number => { const L = letterOf(balls.at(-1)!); let k = 1; while (k < balls.length && letterOf(balls[balls.length - 1 - k]) === L) k++; return k; };

/** What the last of these balls changed: `before` is null when nobody saw it (they had just come in). */
export function momentsOf(o: { balls: number[]; at: string; had: number; before: Scene | null; after: Scene }): Moment[] {
  const { balls, at, before, after } = o, n = balls.length, number = balls[n - 1], ball = ballOf(number), id = `b${n - 1}`;
  const list: Moment[] = [{ id, at, kind: "ball", ball, cards: o.had, text: `Salió ${ball.letter} ${number}` }];
  const row = inARow(balls);
  if (row >= 3) list.push({ id: `${id}-r`, at, kind: "note", text: `${row} bolas seguidas con ${ball.letter}` });
  if (n % 25 === 0) list.push({ id: `${id}-c`, at, kind: "note", text: `Van ${n} bolas, quedan ${75 - n} en la máquina` });
  if (!before) return list;
  const mine = (s: Scene) => s.players.find((p) => p.userId === s.meId), had = mine(before)?.bestLetters ?? [], got = (mine(after)?.bestLetters ?? []).filter((l) => !had.includes(l));
  if (got.length && (mine(after)?.marks ?? 0) < FULL - 1) list.push({ id: `${id}-o`, at, kind: "mine", text: `Completaste la ${got.join(" y la ")}`, userIds: [after.meId!] });
  const was = new Map(before.players.map((p) => [p.userId, p.marks]));
  const now = after.players.filter((p) => p.marks === FULL - 1 && (was.get(p.userId) ?? 0) < FULL - 1), others = now.filter((p) => p.userId !== after.meId);
  if (now.length > others.length) list.push({ id: `${id}-m`, at, kind: "mine", text: "Te falta un solo número", userIds: [after.meId!] });
  if (others.length) list.push({ id: `${id}-n`, at, kind: "near", text: `A ${names(others)} ${others.length === 1 ? "le" : "les"} falta un número`, userIds: others.map((p) => p.userId) });
  // Early on the first place changes with every ball: only worth telling later.
  const lead = leader(after);
  if (lead && lead.marks >= 17 && lead.marks < FULL - 1 && lead.userId !== leader(before)?.userId) list.push({ id: `${id}-l`, at, kind: "lead", text: `${lead.userId === after.meId ? "Vas en primer lugar" : `${lead.nickname} va en primer lugar`}: ${lead.userId === after.meId ? "te" : "le"} faltan ${FULL - lead.marks}`, userIds: [lead.userId] });
  return list;
}
export const startMoment = (at: string, players: number, total: number): Moment => ({ id: "start", at, kind: "start", text: `Empieza el bingo: ${players} ${players === 1 ? "jugador" : "jugadores"} y ${cards(total)}` });
export function endMoment(at: string, winners: BingoWinner[], meId: string | null): Moment {
  const cents = Math.round((winners[0]?.shareUsd ?? 0) * 100), tie = winners.length > 1, others = winners.filter((w) => !w.userId || w.userId !== meId), won = others.length < winners.length;
  const prize = !cents ? "" : tie ? ` Se reparten ${usd(cents)} cada uno.` : won ? "" : ` Se lleva ${usd(cents)}.`;
  const who = !won ? `Bingo de ${names(winners)}.` : tie ? `Bingo tuyo y de ${names(others)}.` : `Bingo. Ganaste${cents ? ` ${usd(cents)}` : ""}.`;
  return { id: "end", at, kind: "bingo", text: who + prize, userIds: winners.map((w) => w.userId).filter((x): x is string => !!x) };
}
/** Somebody got in while we wait. Never how many cards: on paid ones it's not told. */
export const joinMoment = (at: string, who: Participant[]): Moment => ({ id: `j-${who.map((p) => p.userId).join()}`.slice(0, 120), at, kind: "join", text: `${names(who)} ${who.length === 1 ? "tomó asiento" : "tomaron asiento"}`, userIds: who.map((p) => p.userId) });

/** Collects them as they happen. `now` is the ISO time to stamp them with. */
export function useMoments(o: { key: string; balls: number[]; scene: Scene | null; had: Record<number, number>; lobby: boolean; winners: BingoWinner[]; totalCards: number; now: () => string }): Moment[] {
  const [list, set] = useState<Moment[]>([]);
  const last = useRef<{ key: string; balls: number; scene: Scene; lobby: boolean; ended: boolean } | null>(null);
  useEffect(() => {
    if (!o.scene) return;
    const was = last.current, n = o.balls.length, at = o.now(), fresh: Moment[] = [];
    last.current = { key: o.key, balls: n, scene: o.scene, lobby: o.lobby, ended: o.winners.length > 0 };
    if (!was || was.key !== o.key || n < was.balls || n > was.balls + 3) { set([]); return; } // just came in, or jumped
    if (o.lobby && was.lobby) {
      const known = new Set(was.scene.players.map((p) => p.userId)), who = o.scene.players.filter((p) => !known.has(p.userId));
      if (who.length) fresh.push(joinMoment(at, who));
    }
    if (was.lobby && !o.lobby) fresh.push(startMoment(at, o.scene.players.length, o.totalCards));
    for (let i = was.balls; i < n; i++) fresh.push(...momentsOf({ balls: o.balls.slice(0, i + 1), at, had: o.had[o.balls[i]] ?? 0, before: i === was.balls ? was.scene : null, after: o.scene }));
    if (o.winners.length && !was.ended) fresh.push(endMoment(at, o.winners, o.scene.meId));
    if (fresh.length) set((l) => [...l, ...fresh].slice(-120));
  }, [o.key, o.balls.length, o.scene?.players, o.lobby, o.winners.length]);
  return list;
}
