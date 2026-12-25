// What became of each ticket: the round it fell in and the place it reached.
import type { ShowStage } from "../../lib/fair/show";
import { GAME_LABEL } from "../../lib/format";

export interface Fate { index: number; state: "in" | "out" | "won"; /** Round it fell in, from 0. */ stage: number; /** From 1: the winners first, the first to fall last. 0 while it's still in. */ place: number; }
/** `fallen`: everybody out so far, in order. `winners`: empty until the end. */
export function fatesOf(tickets: Iterable<number>, o: { stages: ShowStage[]; fallen: number[]; winners: number[]; total: number }): Fate[] {
  const order = new Map(o.fallen.map((id, i) => [id, i])), ends: number[] = [];
  o.stages.reduce((n, s, i) => (ends[i] = n + s.eliminated.length), 0);
  return [...tickets].map((index): Fate => {
    const won = o.winners.indexOf(index), i = order.get(index);
    return won >= 0 ? { index, state: "won", stage: o.stages.length - 1, place: won + 1 } : i === undefined ? { index, state: "in", stage: -1, place: 0 } : { index, state: "out", stage: ends.findIndex((e) => i < e), place: o.total - i };
  // Best first: whoever is still in, then by how far they got.
  }).sort((a, b) => a.place - b.place || a.index - b.index);
}

/** How it went for me, once it's over, in one kind and true sentence. Null without tickets. */
export function endingOf(fates: Fate[], o: { stages: ShowStage[]; total: number; winners: number; numberOf: (index: number) => number }): string | null {
  const best = fates[0];
  if (!best) return null;
  const n = o.numberOf(best.index), lone = fates.length === 1, mine = lone ? `Tu ticket ${n}` : `Tu mejor ticket, el ${n},`;
  if (best.state === "won") return o.winners > 1 ? `Tu ticket ${n} quedó en el puesto ${best.place}` : `Tu ticket ${n} aguantó hasta el final`;
  if (best.place === o.winners + 1) return `Tu ticket ${n} fue el último en salir: quedó ${best.place}.º de ${o.total}`;
  const s = o.stages[best.stage];
  return s?.isFinale ? `${mine} llegó a la final y quedó ${best.place}.º de ${o.total}` : `${mine} salió en ${(GAME_LABEL[s?.game ?? ""] ?? "la ronda").toLowerCase()} y quedó ${best.place}.º de ${o.total}`;
}
