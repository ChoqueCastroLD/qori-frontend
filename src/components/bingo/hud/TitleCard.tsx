import { useEffect, useState } from "react";
import { num, usd } from "../../../lib/format";
import { LETTERS } from "../types";
import { useUi } from "./ctx";
import { count, Kicker, Tile } from "./kit";

/** The entrance: a title card like the ones that open a TV show, gone before the first ball. */
export default function TitleCard() {
  const { room } = useUi(), on = room.status === "drawing" && room.balls.length === 0 && room.phase === null, [gone, setGone] = useState(false);
  useEffect(() => {
    if (!on) return setGone(false);
    const p = room.pulse(), id = window.setTimeout(() => setGone(true), Math.max(0, (p.gap - p.since - 1300) / (p.speed || 1)));
    return () => window.clearTimeout(id);
  }, [on]);
  if (!on) return null;
  return (
    <div className="hall-title pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 flex-col items-center text-center" data-gone={gone || undefined}>
      <p aria-hidden="true" className="flex gap-1">{LETTERS.map((L, i) => <span key={L} className="hall-letter-in" style={{ animationDelay: `${i * 80}ms` }}><Tile letter={L} size={30} /></span>)}</p>
      <Kicker className="mt-3">{room.mode === "live" ? "En vivo" : room.mode === "demo" ? "Demostración" : "Repetición"}</Kicker>
      <h2 className="mt-1 max-w-[18ch] text-[clamp(1.75rem,7vw,3rem)] font-extrabold leading-[1.05] text-white">{room.title}</h2>
      {room.prizeUsd > 0 && <p className="nums mt-2 font-display text-[clamp(2.5rem,11vw,4.5rem)] font-extrabold leading-none text-gold-300">{usd(Math.round(room.prizeUsd * 100))}</p>}
      <p className="nums mt-2.5 rounded-full bg-black/50 px-4 py-1.5 text-sm font-bold text-white">{count(room.players.length, "jugador", "jugadores")} · {num(room.totalCards)} {room.totalCards === 1 ? "tarjeta" : "tarjetas"} · gana la primera llena</p>
    </div>
  );
}
