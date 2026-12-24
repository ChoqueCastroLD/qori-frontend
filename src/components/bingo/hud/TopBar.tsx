import type { Ref } from "react";
import Icon from "../../Icon";
import { num, usd } from "../../../lib/format";
import { CalledStrip, NextBall } from "./Balls";
import { useUi } from "./ctx";
import { ROUND } from "./kit";
import { RaceLine } from "./People";
import TapeBar from "./TapeBar";

/** Who's watching or, when it isn't live, what this is: on phones that one brings out the replay's controls. */
export function Badge() {
  const { room, l, scrub, setScrub } = useUi(), over = room.status === "finished", look = "flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-white";
  if (room.mode === "live") return <p title={over ? "Personas que lo vieron" : "Personas viendo ahora"} className={`${look} ${over ? "bg-black/50" : "bg-red-600"}`}>{over ? <Icon name="eye" className="h-4 w-4" /> : <span className="live-dot" />}<span className="nums">{num(room.viewers)}</span><span className="sr-only">{over ? "lo vieron" : "viendo en vivo"}</span></p>;
  const name = room.mode === "demo" ? "Demo" : "Repetición";
  return room.tape && l.kind === "stack" ? <button type="button" onClick={() => setScrub(!scrub)} aria-expanded={scrub} aria-label={`${name}: ${scrub ? "ocultar" : "mostrar"} los controles`} className={`${look} hall-hit bg-black/50 aria-expanded:bg-white aria-expanded:text-slate-900`}><Icon name={room.tape.playing ? "forward" : "pause"} className="h-3.5 w-3.5" />{name}</button> : <p className={`${look} bg-black/50`}>{name}</p>;
}

/** What's at stake, the balls so far and the clock: always on top, over a shade instead of a box. */
export default function TopBar({ ref, sound, onSound }: { ref: Ref<HTMLElement>; /** The sound is on (they tapped). */ sound: boolean; onSound: () => void }) {
  const { room, l, open, backHref, scrub, intro, fit } = useUi(), sides = l.kind === "sides", playing = room.status === "drawing", lobby = room.status === "lobby", cents = Math.round(room.prizeUsd * 100);
  // A phone has one line for everything: once the balls roll, the title gives them its place.
  const brief = !sides && !lobby;
  const what = (
    <div className={`flex items-center gap-2 ${brief ? "shrink-0" : "min-w-0"}`}>
      <a href={backHref} aria-label={room.mode === "demo" ? "Volver al inicio" : "Salir de la sala"} className={ROUND}><Icon name="chevron-left" className="h-5 w-5" /></a>
      <div className="min-w-0">
        <p className="nums flex items-baseline gap-1.5 font-display text-xl font-extrabold leading-tight text-gold-300">{cents > 0 ? usd(cents) : "Bingo"}{cents > 0 && !brief && <span className="font-sans text-xs font-semibold text-white/80">en juego</span>}</p>
        {brief ? <h1 className="sr-only">{room.title}</h1> : <h1 className="truncate font-sans text-[0.8125rem] font-semibold leading-tight tracking-normal text-white/85">{room.title}</h1>}
        {brief && cents > 0 && <p className="-mt-0.5 text-[0.6875rem] font-semibold leading-none text-white/80">en juego</p>}
      </div>
    </div>
  );
  // They were let in without a tap, so in silence: this stays in sight until they tap it.
  const unmute = !sound && <button type="button" onClick={onSound} className="hall-pop flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold-400 px-3.5 text-sm font-extrabold text-slate-900 shadow-lift"><Icon name="volume-off" className="h-4.5 w-4.5" />Activar sonido</button>;
  const gear = <button type="button" onClick={() => open("options")} aria-label="Sonido y opciones" className={ROUND}><Icon name="settings" className="h-5 w-5" /></button>;
  const balls = !lobby && <div className="flex min-w-0 flex-1 items-center gap-1.5"><CalledStrip />{playing && <NextBall />}</div>;
  return (
    <header ref={ref} style={{ zoom: fit.zoom }} className="hall-shade-top absolute inset-x-0 top-0 z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      {sides ? <div className="grid grid-cols-[1fr_minmax(0,30rem)_1fr] items-center gap-3"><div className="min-w-0">{what}</div><div className="flex min-w-0">{balls}</div><div className="flex items-center justify-end gap-2">{l.low && <RaceLine />}<Badge />{unmute}{gear}</div></div>
        : <><div className="flex items-center gap-1.5">{what}{balls || <span className="flex-1" />}{gear}</div>{fit.second && <div className="mt-1 flex h-7 items-center justify-between gap-2"><Badge />{!intro && <RaceLine />}</div>}{room.tape && scrub && <div className="mt-1.5"><TapeBar /></div>}{unmute && <div className="mt-1.5 flex justify-end">{unmute}</div>}</>}
    </header>
  );
}
