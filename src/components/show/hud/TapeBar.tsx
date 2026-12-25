import Icon from "../../Icon";
import { Range } from "../../hall/kit";
import { useUi } from "./ctx";
import { clockOf, gameName, roundOf } from "./words";

const SPEEDS = [1, 2, 4];
/** A replay's controls, in one thin line: play, where it is over the whole show with its rounds marked, how fast, and a jump to what comes next. */
export default function TapeBar() {
  const { room, l, fit } = useUi(), tape = room.tape!, { stages, timeline: tl } = room, over = room.status === "finished";
  const next = tl.stages.findIndex((s) => s.start > tape.at + 1500), wide = l.w / fit.zoom >= 380;
  // A round is entered through its title card.
  const jump = () => tape.seek(next < 0 ? tl.ms : tl.stages[next].start - 1200);
  return (
    <div role="group" aria-label="Controles de la repetición" className="flex h-11 w-full items-center gap-2 rounded-full bg-black/60 px-1 text-white">
      <button type="button" onClick={tape.toggle} aria-label={over ? "Ver otra vez desde el inicio" : tape.playing ? "Pausar" : "Reproducir"} className="hall-hit flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-900"><Icon name={over ? "refresh" : tape.playing ? "pause" : "play"} className="h-4.5 w-4.5" /></button>
      <div className="relative flex min-w-0 flex-1 items-center">
        <Range value={tape.at} max={tape.length} step={250} set={tape.seek} label="Momento del show" text={`${clockOf(tape.at)} de ${clockOf(tape.length)}. ${over ? "Fin del sorteo" : `${roundOf(stages, room.stage)}: ${gameName(stages[room.stage])}`}`} />
        {tl.stages.slice(1).map((s, i) => Math.abs(s.start - tape.at) > tape.length * 0.03 /* not over the thumb */ && <i key={i} aria-hidden="true" className="show-mark" style={{ left: `calc(9px + (100% - 18px) * ${s.start / tape.length})` }} />)}
      </div>
      <span className="nums shrink-0 text-[0.8125rem] font-semibold text-white/85">{clockOf(tape.at)}{wide && <span className="text-white/60"> / {clockOf(tape.length)}</span>}</span>
      <button type="button" onClick={() => tape.setSpeed(SPEEDS[(SPEEDS.indexOf(tape.speed) + 1) % SPEEDS.length])} disabled={over} aria-label={`Velocidad: ${tape.speed}x. Cambiar`} className="nums hall-hit flex h-9 min-w-10 shrink-0 items-center justify-center rounded-full bg-white/12 px-2 text-sm font-bold hover:bg-white/20 disabled:opacity-50">{tape.speed}x</button>
      <button type="button" onClick={jump} disabled={over} aria-label={next < 0 ? "Ir al resultado" : `Saltar a ${roundOf(stages, next).toLowerCase()}: ${gameName(stages[next])}`} title={next < 0 ? "Ir al resultado" : `Saltar a ${gameName(stages[next])}`} className="hall-hit flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/12 hover:bg-white/20 disabled:opacity-50"><Icon name={next < 0 ? "trophy" : "next"} className="h-4.5 w-4.5" /></button>
    </div>
  );
}
