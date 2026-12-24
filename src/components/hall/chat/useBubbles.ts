// Who's talking right now, to show it over their head: the last thing each one
// said, for a few seconds.
import { useEffect, useRef, useState } from "react";
import type { ChatMessage } from "../../../lib/useChat";

const SHOWN_MS = 4600;
export interface Bubble { id: string; userId: string; text: string; }

/** `max`: how many at once. `can`: who has a place in the hall. */
export function useBubbles(messages: ChatMessage[], max: number, can: (userId: string) => boolean): Bubble[] {
  const [list, setList] = useState<Bubble[]>([]), seen = useRef<Set<string> | null>(null), timers = useRef(new Set<number>());
  useEffect(() => {
    const was = seen.current;
    seen.current = new Set(messages.map((m) => m.id));
    if (!was) return; // what was said before we came in
    const fresh = messages.filter((m) => !was.has(m.id) && m.userId && can(m.userId)).slice(-max).map((m) => ({ id: m.id, userId: m.userId!, text: m.text }));
    if (!fresh.length) return;
    setList((l) => [...l.filter((b) => !fresh.some((f) => f.userId === b.userId)), ...fresh].slice(-max));
    const id = window.setTimeout(() => { timers.current.delete(id); setList((l) => l.filter((b) => !fresh.includes(b))); }, SHOWN_MS);
    timers.current.add(id);
  }, [messages]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  return list;
}
