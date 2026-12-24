// The people of the 3D scene act out what's said and thrown in the chat.
import { useEffect, useRef } from "react";
import type { ChatMessage } from "../../lib/useChat";
import { magicOf } from "./magic";
import type { Acting, Reaction } from "./types";

export function useActing(scene: Acting | null, o: { messages: ChatMessage[]; reactions: Reaction[]; /** Show what the others throw. */ emojis: boolean }): void {
  // What's said from now on: the history isn't acted out.
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    const was = heard.current;
    heard.current = new Set(o.messages.map((m) => m.id));
    if (!was || !scene) return;
    const fresh = o.messages.filter((m) => !was.has(m.id));
    if (fresh.length > 5) return; // back after a cut: it's history too
    for (const m of fresh) {
      if (!m.userId) continue;
      scene.say(m.userId);
      const magic = magicOf(m.text);
      if (magic === "wave") scene.wave(m.userId);
      if (magic === "luck") scene.react("🍀", m.userId, null);
      if (magic === "party") scene.react("🎉", m.userId, null);
    }
  }, [o.messages, scene]);
  const thrown = useRef(0);
  useEffect(() => {
    const fresh = o.reactions.filter((r) => r.id > thrown.current);
    if (!fresh.length) return;
    thrown.current = fresh.at(-1)!.id;
    if (o.emojis) for (const r of fresh) scene?.react(r.emoji, r.from, r.to);
  }, [o.reactions, scene]);
}
