import type { Ref } from "react";
import Icon from "../../Icon";
import { num, usd } from "../../../lib/format";
import { count, ROUND } from "../../hall/kit";
import { useUi } from "./ctx";
import { gameName, roundOf } from "./words";

const PILL = "flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-white";

/** Live and how many are watching or, when it isn't, what this is: on phones that one brings out the replay's controls. */
export function Badge() {
  const { room, l, scrub, setScrub } = useUi(), over = room.status === "finished";
  if (room.mode === "live") return <p title={over ? "Personas que lo vieron" : "Personas viendo ahora"} className={`${PILL} ${over ? "bg-black/50" : "bg-red-600"}`}>{over ? <Icon name="eye" className="h-4 w-4" /> : <span className="live-dot" />}{over ? null : <span>En vivo</span>}{room.viewers > 0 && <span className="nums font-semibold">{num(room.viewers)}</span>}<span className="sr-only">{over ? "lo vieron" : room.viewers === 1 ? "persona viendo" : "personas viendo"}</span></p>;
  const name = room.mode === "demo" ? "Demo" : "Repetición";
  return room.tape && l.kind === "stack" ? <button type="button" onClick={() => setScrub(!scrub)} aria-expanded={scrub} aria-label={`${name}: ${scrub ? "ocultar" : "mostrar"} los controles`} className={`${PILL} hall-hit bg-black/50 aria-expanded:bg-white aria-expanded:text-slate-900`}><Icon name={room.tape.playing ? "play" : "pause"} className="h-3.5 w-3.5" />{name}</button> : <p className={`${PILL} bg-black/50`}>{name}</p>;
}

/** Which round of how many, with its whole name: on a phone the arena's own sign is out of sight during the action. */
function Round() {
  // In the pause the next round is already on the sign, the scoreboard and the title card: here too.
  const { room } = useUi(), { stages, status } = room, stage = room.next ? room.stage + 1 : room.stage, s = stages[stage], look = "flex h-7 min-w-0 items-center gap-1.5 rounded-full bg-black/50 pl-1 pr-3 text-xs font-bold text-white";
  const disc = "flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-gold-400 px-1 font-display text-[0.8125rem] font-extrabold leading-none text-slate-950";
  if (status === "waiting") return <p className={look}><span className={disc}>{stages.length}</span>{stages.length === 1 ? "ronda" : "rondas"}, {count(room.results.length, "ganador", "ganadores")}</p>;
  if (status === "finished") return <p className={look}><span className={disc}><Icon name="trophy" className="h-3 w-3" /></span>Fin del sorteo</p>;
  return (
    <p className={look}>
      <span className="sr-only">{roundOf(stages, stage)}: </span>
      <span aria-hidden="true" key={stage} className={`${disc} hall-pop`}>{s.isFinale ? <Icon name="star" className="h-3 w-3" /> : stage + 1}</span>
      {!s.isFinale && <span aria-hidden="true" className="nums shrink-0 font-semibold text-white/75">de {stages.length}</span>}
      <span className="whitespace-nowrap">{gameName(s)}</span>
    </p>
  );
}
/** How many are left: one tap away from who they are. */
function Left() {
  const { room, open, l } = useUi(), n = room.participants.length, playing = room.status === "playing", words = l.w >= 360 && room.left < 1000;
  return (
    <button type="button" onClick={() => open("people")} className="hall-hit nums flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-black/50 px-3 text-xs font-bold text-white hover:bg-black/70">
      {(!playing || !words) && <Icon name="users" className="h-3.5 w-3.5 text-white/75" />}
      <span aria-hidden="true">{playing ? (words ? <>Quedan <span key={room.left} className="show-tick text-gold-300">{num(room.left)}</span></> : num(room.left)) : count(n, "ticket")}</span>
      <span className="sr-only">{playing ? `Quedan ${room.left} de ${n} tickets` : `${n} tickets`}. Ver a todos</span>
    </button>
  );
}

/** What's at stake, live or not, the round and how many are left: always on top, over a shade instead of a box. */
export default function TopBar({ ref }: { ref: Ref<HTMLElement> }) {
  const { room, l, fit, open, sound, soundOn, backHref } = useUi(), sides = l.kind === "sides", cents = Math.round(room.prizeUsd * 100);
  // A phone has one line for everything: once the show starts, the title gives way instead of ending in dots.
  const brief = !sides && room.status !== "waiting";
  const what = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <a href={backHref} aria-label={room.mode === "demo" ? "Volver al inicio" : "Salir del show"} className={ROUND}><Icon name="chevron-left" className="h-5 w-5" /></a>
      <div className="min-w-0">
        <p className="nums flex items-baseline gap-1.5 whitespace-nowrap font-display text-xl font-extrabold leading-tight text-gold-300">{cents > 0 ? usd(cents) : "Sorteo"}{cents > 0 && !brief && <span className="font-sans text-xs font-semibold text-white/80">en juego</span>}</p>
        {brief ? <h1 className="sr-only">{room.title}</h1> : <h1 className={`font-sans font-semibold leading-tight tracking-normal text-white/85 ${sides ? "truncate text-[0.8125rem]" : "line-clamp-2 text-xs"}`}>{room.title}</h1>}
        {brief && cents > 0 && <p className="-mt-0.5 text-[0.6875rem] font-semibold leading-none text-white/80">en juego</p>}
      </div>
    </div>
  );
  // Whoever came in by themselves came in silence: this stays in sight until they tap it.
  const unmute = !sound && <button type="button" onClick={soundOn} className="hall-pop flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold-400 px-3.5 text-sm font-extrabold text-slate-900 shadow-lift"><Icon name="volume-off" className="h-4.5 w-4.5" />Activar sonido</button>;
  const gear = <button type="button" onClick={() => open("options")} aria-label="Sonido y opciones" className={ROUND}><Icon name="settings" className="h-5 w-5" /></button>;
  return (
    <header ref={ref} style={{ zoom: fit.zoom }} className="show-top absolute inset-x-0 top-0 z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))]">
      {sides ? <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3"><div className="flex min-w-0">{what}</div><div className="flex min-w-0 items-center gap-2"><Round /><Left /></div><div className="flex items-center justify-end gap-2"><Badge />{unmute}{gear}</div></div>
        : <><div className="flex items-center gap-1.5">{what}<Badge />{gear}</div><div className="mt-1 flex h-7 items-center justify-between gap-1.5"><Round /><Left /></div>{unmute && <div className="mt-1.5 flex justify-end">{unmute}</div>}</>}
    </header>
  );
}
