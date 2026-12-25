// The parts of a live chat that both shows use: what people throw, and a
// conversation lived again in its own time.
import { useEffect, useMemo, useRef, useState } from "react";
import { live } from "../../../lib/live";
import type { ChatMessage } from "../../../lib/useChat";
import type { Reaction } from "../types";

/** What's being thrown in this raffle, the latest at the end. */
export function useReactions(slug: string): Reaction[] {
  const [list, setList] = useState<Reaction[]>([]), id = useRef(1);
  useEffect(() => live().on((e) => { if ("t" in e && e.t === "reacts" && e.slug === slug) { const more = e.list.map((r) => ({ id: id.current++, emoji: r.emoji, from: r.userId, to: r.to })); setList((l) => [...l.slice(-40), ...more]); } }), [slug]);
  return list;
}
/** A replay is lived again with its chat: each message shows up when it was said. Null: all of them. */
export function useSaidBy(all: ChatMessage[], playedAt: (() => number) | null): ChatMessage[] {
  const [n, setN] = useState(0), latest = useRef({ all, playedAt });
  latest.current = { all, playedAt };
  useEffect(() => {
    const look = () => { const { all, playedAt } = latest.current, t = playedAt ? new Date(playedAt()).toISOString() : "9"; let k = 0; while (k < all.length && all[k].createdAt <= t) k++; setN(k); };
    look();
    const id = window.setInterval(look, 250);
    return () => window.clearInterval(id);
  }, []);
  return useMemo(() => all.slice(0, n), [all, n]);
}
