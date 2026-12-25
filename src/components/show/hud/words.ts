// What the panels say about a round and about a ticket. Plain functions of the
// show, so they can be tested without a screen.
import type { ShowStage } from "../../../lib/fair/show";
import { GAME_DESC, GAME_LABEL } from "../../../lib/format";
import type { Fate } from "../fates";

type Stage = Pick<ShowStage, "game" | "isFinale">;
export const gameName = (s: Stage | undefined): string => GAME_LABEL[s?.game ?? ""] ?? "Ronda";
/** "Ronda 2 de 3", or "La final". */
export const roundOf = (stages: Stage[], i: number): string => (stages[i]?.isFinale ? "La final" : `Ronda ${i + 1} de ${stages.length}`);

const last = (text: string) => text.split(". ").at(-1)!;
/** The round in one sentence that fits a line of a small phone. Older games are all acted out the same way: a light picks them. */
const RULE: Record<string, string> = { ROCKETS: last(GAME_DESC.ROCKETS), BOMBS: "Una cruz, una piñata y una papa caliente.", ROULETTE: last(GAME_DESC.ROULETTE) };
export const ruleOf = (game: string): string => RULE[game] ?? "La luz elige quién sale, uno por uno.";

/** 83000 -> "1:23" */
export const clockOf = (ms: number): string => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** Where a ticket stands, in words. */
export function fateOf(f: Fate, o: { stages: Stage[]; total: number; winners: number }): string {
  if (f.state === "in") return "En juego";
  if (f.state === "won") return o.winners > 1 ? `Ganó, puesto ${f.place}` : "Ganó";
  return `Cayó en ${o.stages[f.stage]?.isFinale ? "la final" : `la ronda ${f.stage + 1}`}, quedó ${f.place}.º de ${o.total}`;
}
/** The same in two or three letters, for a chip: the round it fell in. */
export const tagOf = (f: Fate, stages: Stage[]): string => (f.state !== "out" ? "" : stages[f.stage]?.isFinale ? "F" : `R${f.stage + 1}`);

/** My tickets while the show is on, in a glance. */
export function tally(fates: Fate[]): string {
  const n = fates.length, on = fates.filter((f) => f.state !== "out").length;
  return !on ? (n === 1 ? "Ya está en la tribuna" : "Todos en la tribuna") : n === 1 ? "En juego" : `${on} de ${n} en juego`;
}
/** The last one fell: say it as it is, and why it's worth staying. */
export const byeLine = (o: { number: number; lone: boolean; place: number; total: number }): string => `${o.lone ? `Tu ticket ${o.number}` : `Tu último ticket, el ${o.number},`} ya está en la tribuna: quedó ${o.place}.º de ${o.total}. Quédate a ver quién gana.`;
export const finalLine = (numbers: number[]): string => (numbers.length === 1 ? `Tu ticket ${numbers[0]} está en la final` : `Tienes ${numbers.length} tickets en la final`);
