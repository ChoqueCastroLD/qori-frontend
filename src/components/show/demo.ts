// An invented raffle for the demo: made-up people, drawn with the real
// algorithm, and with something to say.
import { generateShowFor } from "../../lib/fair/show";
import { demoGame } from "../bingo/demo";
import { rng } from "./shared";
import type { ShowData } from "./useShow";

export const DEMO_ME = "demo-yo", WARM_UP_MS = 8000;
export const SHOW_LINES = ["Suerte a todos", "Que no me caiga a mí", "Uff, pasó cerca", "Primera vez que veo esto y está buenísimo", "Vamos mi 17", "Ya caí, a ver quién gana", "Hagan la ola", "Me queda uno solo", "Eso, sigan bailando", "Nooo, mi ticket", "Quién invita si gana", "Clic, clic, clic", "Qué nervios la final", "Tranquilos, falta poco", "Desde la tribuna se ve mejor", "Ese meteorito venía por mí"];

/** `mine`: how many tickets the visitor holds. They're handed out so that the visitor lives a bit of everything: some
 * fall in each round and the last one gets far, or wins every third time. */
export function demoShow(seed: number, o: { tickets?: number; mine?: number; winners?: number; win?: boolean } = {}): ShowData {
  const r = rng(seed, 77), n = o.tickets ?? 60, digest = Array.from({ length: 64 }, () => Math.floor(r() * 16).toString(16)).join("");
  const show = generateShowFor(3, { digest, ticketCount: n, winnersCount: o.winners ?? 1, games: ["ROCKETS", "BOMBS", "ROULETTE"], finale: "ROULETTE" });
  const falls = show.stages.flatMap((s) => s.eliminated), want = Math.min(o.mine ?? 5, n), mine = new Set<number>();
  if (want && (o.win ?? seed % 3 === 0)) mine.add(show.winners[0]); else if (want && falls.length) mine.add(falls.at(-1 - Math.floor(r() * Math.min(3, falls.length)))!);
  for (let i = 0; mine.size < want && i < n * 2; i++) mine.add(falls[Math.floor(((i + 0.3) * falls.length) / want) % Math.max(1, falls.length)] ?? i % n);
  const people = demoGame(20260905).game.players.slice(0, -1), owners = Math.max(1, Math.ceil(n / 2.2));
  const participants = Array.from({ length: n }, (_, i) => {
    if (mine.has(i)) return { number: i + 1, ownerId: DEMO_ME, username: null, nickname: "Tú", avatarUrl: null, comment: null, suertudo: false };
    const k = Math.floor(r() * owners), p = people[k % people.length], lap = Math.floor(k / people.length);
    return { number: i + 1, ownerId: `${p.userId}${lap ? `-${lap}` : ""}`, username: null, nickname: `${p.nickname}${lap || ""}`, avatarUrl: null, comment: i % 6 ? null : SHOW_LINES[i % SHOW_LINES.length], suertudo: p.suertudo };
  });
  const now = Date.now();
  return { raffle: { slug: "", title: "Sorteo de demostración", winnersCount: show.winnersCount, ticketPrice: 0, prizeValue: 5000, image: null }, show, participants, startsAt: new Date(now + WARM_UP_MS).toISOString(), serverNow: now };
}
