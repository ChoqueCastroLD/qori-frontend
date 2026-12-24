// The chat of the hall: what people say, mixed in time with what happens in the
// game, and small helpers to talk with one tap or to answer somebody.
import type { ChatMessage } from "../../lib/useChat";
import { missingOf, type Moment, type Room } from "./types";

export type FeedItem =
  | { key: string; type: "message"; message: ChatMessage }
  | { key: string; type: "moment"; moment: Moment }
  /** Balls nobody commented on in between, together so they don't drown the conversation. */
  | { key: string; type: "balls"; balls: Moment[] };

export function feedOf(messages: ChatMessage[], moments: Moment[]): FeedItem[] {
  const list: FeedItem[] = [];
  let i = 0, j = 0;
  while (i < messages.length || j < moments.length) {
    if (j >= moments.length || (i < messages.length && messages[i].createdAt <= moments[j].at)) { const m = messages[i++]; list.push({ key: m.id, type: "message", message: m }); continue; }
    const m = moments[j++], last = list.at(-1);
    if (m.kind !== "ball") list.push({ key: m.id, type: "moment", moment: m });
    else if (last?.type === "balls") last.balls.push(m);
    else list.push({ key: m.id, type: "balls", balls: [m] });
  }
  return list;
}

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

// ---------------------------------------------------------------- mentions
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Nicknames may have spaces: the mention carries the whole thing. */
export const mentionOf = (nickname: string): string => `@${nickname} `;
export const mentions = (text: string, nickname: string | null | undefined): boolean => !!nickname && plain(text).includes(`@${plain(nickname)}`);
/** The text in pieces, the names called out among them. */
export function splitMentions(text: string, nicknames: string[]): { text: string; name?: string }[] {
  // The longest first: "@Ana María" isn't "@Ana".
  const known = [...new Set(nicknames)].filter(Boolean).sort((a, b) => b.length - a.length), out: { text: string; name?: string }[] = [];
  let rest = text;
  while (rest) {
    const at = rest.indexOf("@");
    if (at < 0) { out.push({ text: rest }); break; }
    const name = known.find((n) => rest.slice(at + 1, at + 1 + n.length).toLowerCase() === n.toLowerCase());
    if (at) out.push({ text: rest.slice(0, at) });
    out.push(name ? { text: rest.slice(at, at + 1 + name.length), name } : { text: "@" });
    rest = rest.slice(at + (name ? name.length + 1 : 1));
  }
  return out;
}
