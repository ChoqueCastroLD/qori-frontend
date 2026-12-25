// How the show is going for me, as it happens: one of mine falls, the last one
// does, I reach the final. Felt, not only told: a line, a sound and the phone
// shaking in the hand.
import { useEffect, useRef, useState } from "react";
import { playSfx } from "../../hall/sound/desk";
import type { Fate } from "../fates";
import type { ShowRoom } from "../useShow";
import type { Caption } from "../captions";
import { byeLine, finalLine, safeLine, savedIn } from "./words";

export interface Luck { key: string; tone: "fall" | "bye" | "final" | "safe"; text: string; /** Tickets it's about. */ tickets: number[]; }
const SHOWN_MS = { fall: 5200, bye: 9000, final: 5200, safe: 4200 };
const buzz = (pattern: number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not here */ } };

export function useLuck(room: ShowRoom, fates: Fate[], caption: Caption | null): Luck | null {
  const [luck, set] = useState<Luck | null>(null), seen = useRef<Set<string> | null>(null), stage = useRef(room.stage);
  const ps = room.participants, mine = room.facts.filter((f) => f.kind === "mine");
  useEffect(() => {
    const was = seen.current;
    seen.current = new Set(mine.map((f) => f.id));
    if (!was || room.status !== "playing") return;
    const fresh = mine.filter((f) => !was.has(f.id));
    // Several at once is a jump in a replay: that's history, not news.
    if (fresh.length !== 1) return;
    const f = fresh[0], tickets = f.tickets ?? [], lastOne = fates.find((x) => x.index === tickets.at(-1));
    if (room.alive.length || !lastOne) { set({ key: f.id, tone: "fall", text: f.text, tickets }); buzz([70, 50, 70]); }
    else { set({ key: f.id, tone: "bye", text: byeLine({ number: ps[lastOne.index].number, lone: room.mine.size === 1, place: lastOne.place, total: ps.length }), tickets }); buzz([70, 50, 70, 50, 200]); }
    playSfx("wrong");
  }, [mine.length, room.status]);
  useEffect(() => {
    const from = stage.current;
    stage.current = room.stage;
    if (room.stage !== from + 1 || !room.stages[room.stage]?.isFinale || !room.alive.length || room.status !== "playing") return;
    set({ key: `final${room.stage}`, tone: "final", text: finalLine(room.alive.map((i) => ps[i].number)), tickets: room.alive });
    buzz([40, 40, 40, 40, 120]); playSfx("right");
  }, [room.stage]);
  // The best moment of the show: it was aimed at one of mine, and it clicked.
  useEffect(() => {
    const saved = caption && savedIn(caption) ? (caption.tickets ?? []).filter((t) => room.mine.has(t) && !room.out.has(t)) : [];
    if (!saved.length) return;
    set({ key: `safe${caption!.key}`, tone: "safe", text: safeLine(saved.map((i) => ps[i].number)), tickets: saved });
    buzz([30, 60, 30]); playSfx("right");
  }, [caption?.key]);
  useEffect(() => { if (!luck) return; const id = window.setTimeout(() => set(null), SHOWN_MS[luck.tone]); return () => window.clearTimeout(id); }, [luck]);
  // Going back in a replay: what was said no longer holds.
  useEffect(() => { if (room.status !== "playing") set(null); }, [room.status]);
  return luck;
}
