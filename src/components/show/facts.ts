// What happens in a show, in words, for the chat and for whoever just looked
// up. A pure function of the published show: same for everybody, live or later.
import type { ShowStage } from "../../lib/fair/show";
import { GAME_LABEL } from "../../lib/format";
import type { Moment } from "../hall/types";
import type { Participant } from "./shared";
import type { Timeline } from "./timeline";

export interface Fact extends Moment { /** When it can be told, in ms of show. */ ms: number; /** Tickets it's about. */ tickets?: number[]; }
const who = (p?: Participant) => p?.nickname || "Anónimo";
/** "Ana", "Ana y Luis", "Ana, Luis y 3 más". */
export const names = (list: string[]) => { const n = [...new Set(list)]; return n.length < 3 ? n.join(" y ") : n.length === 3 ? `${n[0]}, ${n[1]} y ${n[2]}` : `${n[0]}, ${n[1]} y ${n.length - 2} más`; };
/** Falls closer than this are one piece of news. */
const TOGETHER_MS = 700;

/** Everything there is to tell about a show, in order, down to who wins. Only what `toldBy` lets through may reach a screen. */
export function tell(o: { stages: ShowStage[]; timeline: Timeline; participants: Participant[]; mine: ReadonlySet<number>; winners: number[]; startsAt: number }): Fact[] {
  const { stages, timeline: tl, participants: ps, mine } = o, list: Fact[] = [], iso = (ms: number) => new Date(o.startsAt + ms).toISOString();
  const owners = (t: number[]) => [...new Set(t.map((x) => ps[x]?.ownerId).filter((x): x is string => !!x))];
  let left = ps.length, myLeft = mine.size;
  stages.forEach((s, i) => {
    const t = tl.stages[i];
    list.push({ id: `s${i}`, ms: t.start, at: iso(t.start), kind: "start", text: s.isFinale ? `La final: quedan ${left}` : `Ronda ${i + 1}: ${GAME_LABEL[s.game] ?? s.game}` });
    for (let k = 0; k < s.eliminated.length;) {
      const from = t.elims[k]; let n = k;
      while (n < s.eliminated.length && t.elims[n] - from < TOGETHER_MS) n++;
      const ms = t.start + (t.elims[n - 1] ?? 0);
      const gone = s.eliminated.slice(k, n), my = gone.filter((x) => mine.has(x)), others = gone.filter((x) => !mine.has(x));
      left -= gone.length; myLeft -= my.length;
      if (others.length) list.push({ id: `f${i}-${k}`, ms, at: iso(ms), kind: "fall", text: others.length === 1 ? `Cayó el ticket ${ps[others[0]]?.number} de ${who(ps[others[0]])}` : `Cayeron ${others.length} tickets: ${names(others.map((x) => who(ps[x])))}`, tickets: others, userIds: owners(others) });
      if (my.length) list.push({ id: `m${i}-${k}`, ms, at: iso(ms), kind: "mine", text: `${my.length === 1 ? `Cayó tu ticket ${ps[my[0]].number}` : `Cayeron ${my.length} de tus tickets`}. ${myLeft ? `Te ${myLeft === 1 ? "queda 1" : `quedan ${myLeft}`}.` : "Era el último."}`, tickets: my });
      for (const mark of [100, 50, 25, 10, 5, 3, 2]) if (left === mark && left > o.winners.length) list.push({ id: `l${mark}`, ms, at: iso(ms), kind: "near", text: `Quedan ${mark}` });
      k = n;
    }
  });
  list.push({ id: "end", ms: tl.ms + 1, at: iso(tl.ms), kind: "win", text: `${o.winners.some((w) => mine.has(w)) ? "Ganaste" : `Ganó ${names(o.winners.map((w) => who(ps[w])))}`.replace(/^Ganó (.* (?:y|más))/, "Ganaron $1")}`, tickets: o.winners, userIds: owners(o.winners) });
  return list;
}
/** How many of them, from the first, can be told `ms` into the show. */
export function toldBy(all: Fact[], ms: number): number { const i = all.findIndex((f) => f.ms > ms); return i < 0 ? all.length : i; }
