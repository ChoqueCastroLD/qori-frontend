// Keeps the 3D arena in step with the room. three.js comes in its own chunk,
// after the page.
import { useEffect, useRef, useState, type RefObject } from "react";
import { calmMotion } from "../../lib/motion";
import type { ChatMessage } from "../../lib/useChat";
import type { Insets, Reaction } from "../hall/types";
import { useActing } from "../hall/useActing";
import type { Arena } from "./arena/types";
import type { ShowRoom } from "./useShow";

const scene = () => import("./arena");
/** Have it downloaded by the time it's needed. */
export const preloadArena = (): void => void scene().catch(() => {});
const same = (a: Insets, b: Insets) => a.top === b.top && a.right === b.right && a.bottom === b.bottom && a.left === b.left;

export function useArena(o: { room: ShowRoom; messages: ChatMessage[]; reactions: Reaction[]; /** What the panels cover, in px. */ insets: Insets; drift: boolean; /** Show what the others throw. */ emojis: boolean; onPick: (ticket: number) => void }): { canvas: RefObject<HTMLCanvasElement | null>; arena: Arena | null; /** No WebGL here: show the raffle without it. */ flat: boolean } {
  const canvas = useRef<HTMLCanvasElement>(null), latest = useRef(o), [arena, setArena] = useState<Arena | null>(null), [flat, setFlat] = useState(false), { room } = o;
  latest.current = o;
  useEffect(() => {
    let a: Arena | null = null, gone = false;
    void scene().then((m) => {
      if (gone || !canvas.current) return;
      if (!m.webglAvailable()) return setFlat(true);
      const { room, insets, drift } = latest.current;
      a = m.createArena(canvas.current, { read: () => latest.current.room.read(), participants: room.participants, stages: room.stages, winners: room.results, mine: room.mine, theme: room.theme, year: room.year, calm: calmMotion(), onPick: (i) => latest.current.onPick(i), onLost: () => { a?.dispose(); a = null; setArena(null); setFlat(true); } });
      a.setInsets(insets); a.setDrift(drift);
      setArena(a);
    }).catch((e) => { console.error("raffle arena", e); setFlat(true); });
    return () => { gone = true; a?.dispose(); };
  }, [room.participants, room.stages, room.theme]);
  useEffect(() => { arena?.setMine(room.mine); }, [arena, room.mine]);
  useEffect(() => { arena?.setDrift(o.drift); }, [arena, o.drift]);
  const insets = useRef(o.insets);
  if (!same(insets.current, o.insets)) insets.current = o.insets;
  useEffect(() => { arena?.setInsets(insets.current); }, [arena, insets.current]);
  useActing(arena, o);
  return { canvas, arena, flat };
}
