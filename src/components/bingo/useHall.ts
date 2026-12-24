// Keeps the 3D hall in step with the room: who's playing, what's being said and
// thrown, what's highlighted. three.js comes in its own chunk, after the page.
import { useEffect, useRef, useState, type RefObject } from "react";
import type { ChatMessage } from "../../lib/useChat";
import { calmMotion } from "../../lib/motion";
import { magicOf } from "./magic";
import type { Hall, Insets, Reaction, Room } from "./types";

/** Everything three.js, a chunk of its own. */
const scene = () => import("./scene");
/** Have it downloaded by the time it's needed. */
export const preloadHall = (): void => void scene().catch(() => {});

const same = (a: Insets, b: Insets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

export function useHall(o: { room: Room; messages: ChatMessage[]; reactions: Reaction[]; /** What the panels cover, in px. */ insets: Insets; drift: boolean; /** Show what the others throw. */ emojis: boolean; onPick: (userId: string) => void }): { canvas: RefObject<HTMLCanvasElement | null>; hall: Hall | null; /** No WebGL here: draw the hall without it. */ flat: boolean } {
  const canvas = useRef<HTMLCanvasElement>(null), latest = useRef(o);
  latest.current = o;
  const [hall, setHall] = useState<Hall | null>(null), [flat, setFlat] = useState(false);
  const { room } = o;

  useEffect(() => {
    let h: Hall | null = null, gone = false;
    void scene().then((m) => {
      if (gone || !canvas.current) return;
      if (!m.webglAvailable()) return setFlat(true);
      const { room, insets, drift } = latest.current;
      h = m.createHall(canvas.current, { read: () => latest.current.room.pulse(), theme: room.theme, year: room.year, calm: calmMotion(), onPick: (id) => latest.current.onPick(id), onLost: () => { setHall(null); setFlat(true); } });
      h.setInsets(insets); h.setDrift(drift); h.setPlayers(room.players, room.meId);
      setHall(h);
    }).catch((e) => { console.error("bingo hall", e); setFlat(true); });
    return () => { gone = true; h?.dispose(); };
  }, [room.theme]);

  useEffect(() => { hall?.setPlayers(room.players, room.meId); }, [hall, room.players, room.meId]);
  useEffect(() => { hall?.setDrift(o.drift); }, [hall, o.drift]);
  const insets = useRef(o.insets);
  if (!same(insets.current, o.insets)) insets.current = o.insets;
  useEffect(() => { hall?.setInsets(insets.current); }, [hall, insets.current]);

  // What's said from now on: the history isn't acted out.
  const heard = useRef<Set<string> | null>(null);
  useEffect(() => {
    const was = heard.current;
    heard.current = new Set(o.messages.map((m) => m.id));
    if (!was || !hall) return;
    const fresh = o.messages.filter((m) => !was.has(m.id));
    if (fresh.length > 5) return; // back after a cut: it's history too
    for (const m of fresh) {
      if (!m.userId) continue;
      hall.say(m.userId);
      const magic = magicOf(m.text);
      if (magic === "wave") hall.wave(m.userId);
      if (magic === "luck") hall.react("🍀", m.userId, null);
      if (magic === "party") hall.react("🎉", m.userId, null);
    }
  }, [o.messages, hall]);
  const thrown = useRef(0);
  useEffect(() => {
    const fresh = o.reactions.filter((r) => r.id > thrown.current);
    if (!fresh.length) return;
    thrown.current = fresh.at(-1)!.id;
    if (o.emojis) for (const r of fresh) hall?.react(r.emoji, r.from, r.to);
  }, [o.reactions, hall]);
  const right = room.guess?.last;
  useEffect(() => { if (right?.users.length) hall?.cheer(right.users); }, [right?.ball, right?.users.length]);
  return { canvas, hall, flat };
}
