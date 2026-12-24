// What reaches me from the others while I'm looking at my cards: how many
// messages I haven't read, who named me, who threw something at me.
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../../../lib/useChat";
import { playSfx } from "../../audio";
import { mentions } from "../../feed";
import type { Participant, Reaction } from "../../types";
import { SAYS } from "./Write";

/** Messages that arrived while the chat was closed. */
export function useUnread(messages: ChatMessage[], reading: boolean, meId: string | null | undefined): number {
  const [n, setN] = useState(0), seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const was = seen.current;
    seen.current = new Set(messages.map((m) => m.id));
    if (reading) return setN(0);
    if (was) setN((x) => x + messages.filter((m) => !was.has(m.id) && m.userId !== meId).length);
  }, [messages, reading]);
  return n;
}

/** Tells (and sounds) when somebody names me or throws something at me. */
export function useEars(o: { messages: ChatMessage[]; reactions: Reaction[]; players: Participant[]; meId: string | null; myName: string | null; say: (text: string) => void }): void {
  const heard = useRef<Set<string> | null>(null), thrown = useRef(-1);
  useEffect(() => {
    const was = heard.current;
    heard.current = new Set(o.messages.map((m) => m.id));
    if (!was) return;
    const fresh = o.messages.filter((m) => !was.has(m.id));
    if (fresh.length > 5) return; // back after a cut: that's history
    const m = fresh.find((x) => x.userId !== o.meId && mentions(x.text, o.myName));
    if (m) { playSfx("mention"); o.say(`${m.nickname} te nombró en el chat`); }
  }, [o.messages]);
  useEffect(() => {
    const was = thrown.current, list = o.reactions;
    thrown.current = list.at(-1)?.id ?? was;
    if (was < 0 && !list.length) { thrown.current = 0; return; }
    const r = list.findLast((x) => x.id > was && x.to && x.to === o.meId && x.from !== o.meId);
    if (!r || was < 0) return;
    const who = o.players.find((p) => p.userId === r.from)?.nickname ?? "Alguien";
    o.say(`${who} ${SAYS[r.emoji] ?? "te manda algo"}`);
  }, [o.reactions]);
}
