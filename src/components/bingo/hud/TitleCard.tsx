import { useEffect, useState } from "react";
import { num, usd } from "../../../lib/format";
import { LETTERS, type Room } from "../types";
import { useUi } from "./ctx";
import { count, Kicker } from "../../hall/kit";
import { Tile } from "./kit";

/** The title stays at most this long, and always leaves a while before the first ball to look at one's cards. */
const SHOWN_MS = 5200, BEFORE_BALL_MS = 3400;
/** Whether the entrance is on: the game just started and no ball is out yet. */
export function useEntrance(room: Room, entered: boolean): boolean {
  const on = entered && room.status === "drawing" && room.balls.length === 0 && room.phase === null, [gone, setGone] = useState(false);
  useEffect(() => {
    if (!on) return setGone(false);
    const p = room.pulse(), id = window.setTimeout(() => setGone(true), Math.max(0, Math.min(SHOWN_MS, (p.gap - p.since - BEFORE_BALL_MS) / (p.speed || 1))));
    return () => window.clearTimeout(id);
  }, [on]);
  return on && !gone;
}

/** The entrance: a title card like the ones that open a TV show, gone before the first ball. */
export default function TitleCard() {
  const { room } = useUi();
  return (
    <div className="hall-title pointer-events-none absolute inset-x-3 top-[42%] flex -translate-y-1/2 flex-col items-center text-center">
      <p aria-hidden="true" className="flex gap-1.5">{LETTERS.map((L, i) => <span key={L} className="hall-letter-in" style={{ animationDelay: `${i * 80}ms` }}><Tile letter={L} size={38} /></span>)}</p>
      <Kicker className="mt-4">{room.mode === "live" ? "En vivo" : room.mode === "demo" ? "Demostración" : "Repetición"}</Kicker>
      <h2 className="mt-1 max-w-[16ch] text-[clamp(1.75rem,min(8vw,7vh),3.25rem)] font-extrabold leading-[1.05] text-white">{room.title}</h2>
      {room.prizeUsd > 0 && <p className="nums mt-2 font-display text-[clamp(3rem,min(16vw,13vh),5.5rem)] font-extrabold leading-none text-gold-300">{usd(Math.round(room.prizeUsd * 100))}</p>}
      <p className="nums mt-3 rounded-full bg-black/55 px-4 py-1.5 text-sm font-bold text-white">{count(room.players.length, "jugador", "jugadores")}, {num(room.totalCards)} {room.totalCards === 1 ? "tarjeta" : "tarjetas"}</p>
      <p className="mt-2 text-sm font-semibold text-white/85">Gana la primera tarjeta que se llene</p>
    </div>
  );
}
