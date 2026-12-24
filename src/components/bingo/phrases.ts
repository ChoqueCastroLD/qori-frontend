import { missingOf, type Room } from "./types";

/** Things to say with one tap, by how the game is going for me. */
export function phrasesFor(room: Room, drawn: Set<number>): string[] {
  const first = (s: string) => s.split(/\s+/)[0];
  if (room.status === "finished") {
    const won = room.winners.some((w) => w.userId && w.userId === room.meId), who = room.winners.find((w) => w.userId !== room.meId);
    return won ? ["Gracias a todos", "No me lo creo", "Qué emoción"] : [who ? `Felicidades, ${first(who.nickname)}` : "Felicidades", "Qué buen bingo", "A la próxima", "Estuve cerca"];
  }
  if (room.status === "lobby") return ["Hola a todos", "Suerte a todos", "Hagan la ola", "Primera vez que juego"];
  if (!room.balls.length) return ["Suerte a todos", "Vamos", "Hagan la ola", "Qué nervios"];
  const left = room.cards.map((c) => missingOf(c, drawn)).sort((a, b) => a.length - b.length)[0];
  if (!left) return ["Suerte a todos", "Hagan la ola", "Esto está buenísimo", "Quién va ganando"];
  const last = room.balls.at(-1), mine = last !== undefined && room.cards.some((c) => [c.B, c.I, c.N, c.G, c.O].some((col) => (col as (number | null)[]).includes(last)));
  if (left.length === 1) return [`Me falta el ${left[0]}`, "Una más", "Qué nervios", "Crucen los dedos"];
  if (left.length <= 3) return [`Me faltan ${left.length}`, "Ya casi", mine ? "La tengo" : "Esa no era", "Vamos"];
  return [mine ? "La tengo" : "Esa no la tengo", "Vamos", "Suerte a todos", "Hagan la ola"];
}
