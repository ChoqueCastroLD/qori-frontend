import Icon from "../../Icon";
import { Range } from "../../hall/kit";
import { useUi } from "./ctx";

const SPEEDS = [1, 2, 4];
/** A replay's controls, in one thin line: play, where it is, how fast. */
export default function TapeBar() {
  const { room } = useUi(), tape = room.tape!;
  return (
    <div role="group" aria-label="Controles de la repetición" className="flex h-11 w-full items-center gap-2 rounded-full bg-black/55 pl-1 pr-1 text-white">
      <button type="button" onClick={tape.toggle} aria-label={tape.playing ? "Pausar" : "Reproducir"} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-900 hall-hit"><Icon name={tape.playing ? "pause" : "play"} className="h-4.5 w-4.5" /></button>
      <Range value={tape.ball} max={tape.last} set={tape.seek} label="Bola" text={`Bola ${tape.ball} de ${tape.last}`} />
      <span className="nums shrink-0 text-[0.8125rem] font-semibold text-white/85">{tape.ball}/{tape.last}</span>
      <button type="button" onClick={() => tape.setSpeed(SPEEDS[(SPEEDS.indexOf(tape.speed) + 1) % SPEEDS.length])} aria-label={`Velocidad: ${tape.speed}x. Cambiar`} className="nums hall-hit flex h-9 min-w-11 shrink-0 items-center justify-center rounded-full bg-white/12 px-2 text-sm font-bold hover:bg-white/20">{tape.speed}x</button>
    </div>
  );
}
