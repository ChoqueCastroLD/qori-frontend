// What people say, mixed in time with what happens in the game, and how to call
// somebody by their name.
import type { ChatMessage } from "../../../lib/useChat";
import type { Moment } from "../types";

export type FeedItem =
  | { key: string; type: "message"; message: ChatMessage }
  | { key: string; type: "moment"; moment: Moment }
  /** Small things nobody commented on in between (balls, falls): together, so they don't drown the conversation. */
  | { key: string; type: "run"; moments: Moment[] };

export function feedOf(messages: ChatMessage[], moments: Moment[]): FeedItem[] {
  const list: FeedItem[] = [];
  let i = 0, j = 0;
  while (i < messages.length || j < moments.length) {
    if (j >= moments.length || (i < messages.length && messages[i].createdAt <= moments[j].at)) { const m = messages[i++]; list.push({ key: m.id, type: "message", message: m }); continue; }
    const m = moments[j++], last = list.at(-1);
    if (m.kind !== "ball" && m.kind !== "fall") list.push({ key: m.id, type: "moment", moment: m });
    else if (last?.type === "run") last.moments.push(m);
    else list.push({ key: m.id, type: "run", moments: [m] });
  }
  return list;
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
