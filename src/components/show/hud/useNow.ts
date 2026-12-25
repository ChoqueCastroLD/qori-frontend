// What the stage is showing this very moment, asked a few times per second
// instead of on every frame: the caption, and which of my tickets are under
// the red light.
import { useEffect, useMemo, useRef, useState } from "react";
import { makePlays } from "../arena/plays";
import { captionOf, type Caption } from "../captions";
import type { ShowRoom } from "../useShow";

export interface Now { caption: Caption | null; danger: ReadonlySet<number>; }
const NOBODY: ReadonlySet<number> = new Set(), CALM: Now = { caption: null, danger: NOBODY };
const sameSet = (a: ReadonlySet<number>, b: number[]) => a.size === b.length && b.every((x) => a.has(x));

export function useNow(room: ShowRoom): Now {
  // The same reading of the rounds the arena acts out. Only worth it for whoever has tickets.
  const plays = useMemo(() => (room.mine.size ? makePlays(room.stages, false) : null), [room.stages, room.mine.size > 0]);
  const latest = useRef(room), [now, set] = useState<Now>(CALM);
  latest.current = room;
  useEffect(() => {
    const look = () => {
      const r = latest.current, t = r.read(), on = r.status === "playing" && t.at >= 0;
      const caption = on ? captionOf(r.stages[t.stage], t.stage, t.at, r.participants, r.mine) : null;
      const danger = on && plays ? r.alive.filter((i) => plays[t.stage].danger(i, t.at) > 0) : [];
      set((was) => (was.caption?.key === caption?.key && was.caption?.text === caption?.text && was.caption?.count === caption?.count && sameSet(was.danger, danger) ? was : { caption, danger: danger.length ? new Set(danger) : NOBODY }));
    };
    look();
    const id = window.setInterval(look, 160);
    return () => window.clearInterval(id);
  }, [plays]);
  return now;
}
