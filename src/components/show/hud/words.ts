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
/** The same under a ticket's number, where there's room for it: "Ronda 1, 36.º". */
export const whereOf = (f: Fate, o: { stages: Stage[]; winners: number }): string => (f.state === "in" ? "En juego" : f.state === "won" ? (o.winners > 1 ? `Puesto ${f.place}` : "Ganó") : `${o.stages[f.stage]?.isFinale ? "Final" : `Ronda ${f.stage + 1}`}, ${f.place}.º`);

/** My tickets while the show is on, in a glance: it follows "Tus tickets". */
export function tally(fates: Fate[]): string {
  const n = fates.length, on = fates.filter((f) => f.state !== "out").length;
  return !on ? (n === 1 ? "ya está en la tribuna" : "todos en la tribuna") : n === 1 ? "en juego" : `${on} de ${n} en juego`;
}
/** The last one fell: say it as it is, and why it's worth staying. */
export const byeLine = (o: { number: number; lone: boolean; place: number; total: number }): string => `${o.lone ? `Tu ticket ${o.number}` : `Tu último ticket, el ${o.number},`} ya está en la tribuna: quedó ${o.place}.º de ${o.total}. Quédate a ver quién gana.`;
/** The line under the action says somebody just got away with it: the cannon clicked, or the piñata fell on them. */
export const savedIn = (c: { title: string; text: string }): boolean => c.title === "Clic" || /^se salva /i.test(c.text) || /: se salva/.test(c.text);
export const safeLine = (numbers: number[]): string => (numbers.length === 1 ? `Uf. Tu ticket ${numbers[0]} se salvó` : `Uf. Se salvaron ${numbers.length} de tus tickets`);
export const finalLine = (numbers: number[]): string => (numbers.length === 1 ? `Tu ticket ${numbers[0]} está en la final` : `Tienes ${numbers.length} tickets en la final`);
