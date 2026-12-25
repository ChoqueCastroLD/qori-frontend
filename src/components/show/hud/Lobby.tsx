import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { num } from "../../../lib/format";
import { count, Kicker } from "../../hall/kit";
import { useUi } from "./ctx";
import { clockOf, gameName, ruleOf } from "./words";

/** Seconds until the first frame, counted without redrawing anything else. */
function useSeconds(read: () => number): number {
  const [s, setS] = useState(() => Math.ceil(read())), latest = useRef(read);
  latest.current = read;
  useEffect(() => { const id = window.setInterval(() => setS(Math.ceil(latest.current())), 200); return () => window.clearInterval(id); }, []);
  return s;
}

/** Before the first round: when it starts, how many play, mine, and what's coming. It starts by itself. */
export default function Lobby() {
  const { room, open, fates, flat, fit, l } = useUi(), s = useSeconds(room.startsIn), ps = room.participants, first = room.stages[0];
  const people = useMemo(() => { const seen = new Map<string, (typeof ps)[number]>(); for (const p of ps) if (p.ownerId && !seen.has(p.ownerId)) seen.set(p.ownerId, p); return [...seen.values()]; }, [ps]);
  const mine = fates.map((f) => ps[f.index].number).sort((a, b) => a - b);
  return (
    <section aria-label="Antes de empezar" className="show-card px-4 pb-3 pt-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <Kicker icon="clock" className="whitespace-nowrap">Empieza en</Kicker>
          {/* The arena itself counts the last three, in gold and huge. */}
          <p role="timer" aria-label={`Empieza en ${s} segundos`} className={`nums font-display text-[2.75rem] font-extrabold leading-none tracking-tight ${s <= 3 && !flat ? "text-gold-300" : "text-white"}`}>{clockOf(s * 1000)}</p>
        </div>
        <button type="button" onClick={() => open("people")} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/8 py-1 pl-1.5 pr-3 text-left hover:bg-white/15">
          <span aria-hidden="true" className="flex -space-x-2">{people.slice(0, 3).map((p) => <Avatar key={p.ownerId} src={p.avatarUrl} name={p.nickname} size={28} className="ring-2 ring-slate-950" />)}</span>
          <span className="nums text-[0.8125rem] font-bold leading-tight text-white">{count(ps.length, "ticket")}<span className="block font-medium text-white/75">{people.length > 0 ? count(people.length, "persona") : "en juego"}</span><span className="sr-only">. Ver quiénes</span></span>
        </button>
      </div>
      <p className="mt-2.5 flex items-start gap-2 text-sm font-semibold leading-snug text-white">
        <Icon name={mine.length ? "ticket" : "eye"} className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        {!mine.length ? "Miras sin ticket. Elige a alguien y dale ánimo." : mine.length === 1 ? `Juegas con el ticket ${mine[0]}. Va de verde.` : mine.length <= 6 ? `Juegas con ${mine.length} tickets: ${mine.slice(0, -1).join(", ")} y ${mine.at(-1)}. Van de verde.` : `Juegas con ${num(mine.length)} tickets. Van de verde.`}
      </p>
      {/* A phone on its side has room for the clock and my tickets, no more: the arena's own sign names the round. */}
      {!l.low && <div className="mt-2.5 flex items-center gap-2.5 rounded-xl bg-white/6 px-2.5 py-2">
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-400 font-display text-base font-extrabold text-slate-950">1</span>
        <p className="min-w-0 text-[0.8125rem] leading-tight text-white/80"><strong className="block text-sm text-white">Primero: {gameName(first)}</strong>{!fit.tight && ruleOf(first.game)}</p>
      </div>}
      {!fit.tight && <p className="mt-2 text-xs leading-snug text-white/70">{room.stages.length === 1 ? "Una sola ronda" : `Son ${room.stages.length} rondas`} y {room.results.length === 1 ? "queda un ganador" : `quedan ${room.results.length} ganadores`}. Empieza solo.</p>}
    </section>
  );
}
