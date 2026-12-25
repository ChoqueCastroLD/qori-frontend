import type { ShowRoom } from "./useShow";

/** Things to say with one tap, by how the show is going for me. */
export function phrasesFor(room: ShowRoom, meId: string | null): string[] {
  const { participants: ps, alive, mine, left } = room, first = (s: string | null | undefined) => (s ?? "").trim().split(/\s+/)[0];
  if (room.status === "finished") {
    const won = room.winners.some((w) => mine.has(w)), who = ps[room.winners.find((w) => ps[w]?.ownerId !== meId) ?? -1];
    return won ? ["Gracias a todos", "No me lo creo", "Qué emoción"] : [first(who?.nickname) ? `Felicidades, ${first(who?.nickname)}` : "Felicidades", "Qué final", "A la próxima", "Buen sorteo"];
  }
  if (room.status === "waiting") return ["Hola a todos", "Suerte a todos", "Hagan la ola", "Primera vez que juego"];
  if (!mine.size) return ["Suerte a todos", "Hagan la ola", "Qué nervios", "Vamos"];
  if (!alive.length) return ["Ya caí", "Suerte a los que quedan", "Casi", "A la próxima"];
  const n = ps[alive[0]]?.number;
  if (room.stages[room.stage]?.isFinale) return [`Vamos ${n}`, "Que no me toque", "Qué nervios", "Crucen los dedos"];
  return [alive.length === 1 ? `Me queda el ${n}` : `Me quedan ${alive.length}`, left <= 25 ? "Ya falta poco" : "Sigo en juego", "Vamos", "Hagan la ola"];
}
