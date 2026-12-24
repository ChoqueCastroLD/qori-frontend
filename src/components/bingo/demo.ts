// An invented game for the demo page: made-up players, real rules, and people
// who talk, throw things and guess.
import { ballOrder, cardToCols, colsToCard, completionIndex, generateCard, rngFromHex } from "../../lib/fair/bingo";
import { winningCard, type Game, type GameCard, type GamePlayer } from "./engine";
import { LETTERS, perLetter, type BingoLetter, type BingoWinner } from "./types";

const NAMES = ["Luz", "Marco", "Vale", "Andrés", "Camila", "Diego", "Fer", "Rosa", "Kevin", "Dani", "Pau", "Jhon", "Milagros", "Renzo", "Lucía", "Piero", "Ariana", "Gustavo", "Brenda", "Alex", "Yesenia", "César", "Fabi", "Ronald", "Karla", "Mateo", "Nicole", "Hugo", "Tania", "Omar"];
const TAILS = ["PE", "MX", "CO", "CL", "AR", "BO", "EC", "21", "07", "88", "Fox", "Rey", "Sol", "Luna", "10"];
export const DEMO_LINES = ["Vamos con esa N", "Me falta uno para la G", "Casi, casi", "Esa bola era mía", "Suerte a todos", "Primera vez que juego y está buenísimo", "Necesito el 62, por favor", "Qué nervios", "El que gana invita", "Mi tarjeta va volando", "Otra vez B, no puede ser", "Tengo dos tarjetas y nada", "Ya se viene", "Hagan la ola", "Yo digo que sale la O", "Tranquilos, falta poco"];
export const DEMO_ME = "demo-yo", DEMO_PRIZE = 50;

export function demoGame(seed: number): { game: Game; winners: BingoWinner[] } {
  const hex = seed.toString(16).padStart(8, "0").repeat(4), rand = rngFromHex(hex), balls = ballOrder(hex);
  const players: GamePlayer[] = [], cards: GameCard[] = [];
  const add = (userId: string, nickname: string, n: number, suertudo: boolean) => { players.push({ userId, nickname, avatarUrl: null, suertudo }); for (let i = 0; i < n; i++) cards.push({ seq: cards.length + 1, ownerId: userId, cols: cardToCols(generateCard(rand)) }); };
  for (let i = 0; i < 90; i++) add(`demo-${i}`, `${NAMES[Math.floor(rand() * NAMES.length)]}${TAILS[Math.floor(rand() * TAILS.length)]}`, rand() < 0.75 ? 1 : 2, rand() < 0.15);
  add(DEMO_ME, "Tú", 8, false);
  const done = cards.map((c) => completionIndex(colsToCard(c.cols), balls)), last = Math.min(...done);
  const owners = [...new Set(cards.filter((_, i) => done[i] === last).map((c) => c.ownerId))];
  const game = { cards, players, balls, last }, winners = owners.map((id) => { const p = players.find((x) => x.userId === id)!; return { userId: id, nickname: p.nickname, avatarUrl: null, shareUsd: DEMO_PRIZE / owners.length, cards: cards.filter((c) => c.ownerId === id).length, card: winningCard(game, id) }; });
  return { game, winners };
}
/** What the invented crowd thinks comes next: always the same for a ball. */
export function demoVotes(seed: number): (ball: number) => Record<BingoLetter, number> {
  const memo = new Map<number, Record<BingoLetter, number>>();
  return (ball) => {
    let v = memo.get(ball);
    if (!v) { const r = rngFromHex((seed * 31 + ball * 977).toString(16).padStart(8, "0").repeat(4)); v = perLetter(); for (const L of LETTERS) v[L] = Math.floor(2 + r() * 14); memo.set(ball, v); }
    return v;
  };
}
