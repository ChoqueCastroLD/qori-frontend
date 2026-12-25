import { useEffect, useState } from "react";
import Icon from "../../Icon";
import { GAME_ICON } from "../../../lib/format";
import { names } from "../facts";
import { useUi } from "./ctx";
import { gameName, roundOf, ruleOf, savedIn } from "./words";

/** Said to whoever doesn't see the screen: each round, what happens to mine, the end. Never every fall. */
export function Announcer() {
  const { room, luck } = useUi(), [said, say] = useState(""), ps = room.participants;
  useEffect(() => { if (room.status === "playing") say(`${roundOf(room.stages, room.stage)}: ${gameName(room.stages[room.stage])}. Quedan ${room.left}.`); }, [room.stage, room.status]);
  useEffect(() => { if (luck) say(luck.text); }, [luck?.key]);
  useEffect(() => { if (room.winners.length) say(`Fin del sorteo. ${room.winners.some((w) => room.mine.has(w)) ? "Ganaste" : `Ganó ${names(room.winners.map((w) => ps[w]?.nickname || "Anónimo"))}`} con el ticket ${ps[room.winners[0]]?.number}.`); }, [room.winners.length]);
  return <p role="status" className="sr-only">{said}</p>;
}

/** A round announced like on TV, in the pause before it: its number, its name and how it goes. Gone when the action starts. */
export function TitleCard({ stage }: { stage: number }) {
  const { room } = useUi(), s = room.stages[stage];
  return (
    <div className="show-card hall-title flex items-center gap-3 px-3 py-2.5">
      <span aria-hidden="true" className="hall-pop flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold-400 font-display text-2xl font-extrabold text-slate-950">{s.isFinale ? <Icon name="star" className="h-6 w-6" /> : stage + 1}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.6875rem] font-bold uppercase leading-none tracking-[.14em] text-gold-300">{roundOf(room.stages, stage)}</p>
        <h2 className="mt-1 font-display text-[1.375rem] font-extrabold leading-none text-white">{gameName(s)}</h2>
        <p className="mt-1 text-[0.8125rem] font-medium leading-tight text-white/85">{ruleOf(s.game)}</p>
      </div>
    </div>
  );
}

/** What's happening right now, under the action: read in half a second. It grows when it matters: the last
 * three seconds, a shot, one of my tickets in it. Its box never moves. */
export default function LowerThird() {
  const { room, caption: c, danger } = useUi();
  if (!c) return null;
  const mine = !!c.tickets?.some((t) => room.mine.has(t)), shot = c.title === "Clic" || c.title === "Pum", safe = mine && savedIn(c);
  const big = safe || (!!c.hot && (mine || shot || c.count !== undefined || danger.size > 0)), tone = safe ? "safe" : mine || danger.size ? "mine" : c.hot ? "hot" : "calm";
  return (
    <div aria-hidden="true" className="show-card show-cap flex items-center gap-3 py-2 pl-2.5 pr-3" data-big={big || undefined} data-tone={tone}>
      <span key={c.count ?? c.key} className="show-cap-disc hall-pop nums">{c.count ?? <Icon name={shot ? (c.hot ? "bolt" : "check") : (GAME_ICON[room.stages[room.stage]?.game] ?? "bolt")} className="h-5 w-5" />}</span>
      <div className="min-w-0 flex-1">
        <p key={c.key} className="show-cap-title truncate font-display font-extrabold leading-tight text-white">{c.title}</p>
        <p className="line-clamp-2 text-sm font-semibold leading-tight text-white/85">{danger.size > 0 && !mine ? (danger.size === 1 ? `Tu ticket ${room.participants[[...danger][0]].number} está en peligro` : `${danger.size} de tus tickets están en peligro`) : c.text}</p>
      </div>
    </div>
  );
}
