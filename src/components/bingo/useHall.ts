// Keeps the 3D hall in step with the room. three.js comes in its own chunk,
// after the page.
import { useEffect, useRef, useState, type RefObject } from "react";
import type { ChatMessage } from "../../lib/useChat";
import { calmMotion } from "../../lib/motion";
import { useActing } from "../hall/useActing";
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
      h = m.createHall(canvas.current, { read: () => latest.current.room.pulse(), theme: room.theme, year: room.year, calm: calmMotion(), onPick: (id) => latest.current.onPick(id), onLost: () => { h?.dispose(); h = null; setHall(null); setFlat(true); } });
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

  useActing(hall, o);
  const right = room.guess?.last;
  useEffect(() => { if (right?.users.length) hall?.cheer(right.users); }, [right?.ball, right?.users.length]);
  return { canvas, hall, flat };
}
