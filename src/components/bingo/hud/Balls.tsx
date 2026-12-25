import { useEffect, useRef, useState } from "react";
import Icon from "../../Icon";
import { count } from "../../hall/kit";
import Sheet from "../../hall/Sheet";
import { LETTER_COLORS, LETTERS, type Moment } from "../types";
import { useUi } from "./ctx";
import { Ball, INK } from "./kit";

/** The balls called so far, the newest next to the clock that brings the next one. Tap to see all 75. */
export function CalledStrip() {
  const { room, open } = useUi(), { balls } = room;
  return (
    <button type="button" onClick={() => open("board")} className="flex h-11 min-w-0 flex-1 items-center gap-1.5 rounded-full bg-black/35 pl-3 pr-1.5 text-white transition hover:bg-black/50">
      <span className="sr-only">Salieron {balls.length} de 75 bolas. Ver el tablero</span>
      <span aria-hidden="true" className="nums flex shrink-0 items-center gap-1 text-sm font-bold"><Icon name="grid" className="h-4 w-4 text-white/70 max-[339px]:hidden" />{balls.length}<span className="-ml-0.5 hidden font-medium text-white/65 min-[400px]:inline">/75</span></span>
      {/* Reversed: the newest stays in sight and the old ones leave on the left. */}
      {balls.length === 0 ? <span aria-hidden="true" className="min-w-0 flex-1 truncate text-left text-sm text-white/75">de 75 bolas</span> : (
        <span aria-hidden="true" className="hall-fade-left flex min-w-0 flex-1 flex-row-reverse items-center gap-1 overflow-hidden">
          {balls.slice(-9).reverse().map((n, i) => <Ball key={n} n={n} size={i ? 24 : 32} className={i ? "opacity-90" : "hall-pop"} />)}
        </span>
      )}
    </button>
  );
}

/** Seconds until the next ball. */
export function NextBall() {
  const { room } = useUi(), active = room.phase === null && room.status === "drawing", total = room.intervalSec;
  const [s, setS] = useState(total), read = useRef(room.secondsLeft);
  read.current = room.secondsLeft;
  useEffect(() => { const tick = () => setS(Math.ceil(read.current())); tick(); const id = window.setInterval(tick, 250); return () => window.clearInterval(id); }, []);
  const R = 19, C = 2 * Math.PI * R, soon = active && s <= 3;
  return (
    <div role="timer" aria-label={active ? `Siguiente bola en ${s} segundos` : "Saliendo una bola"} className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/35">
      <svg viewBox="0 0 44 44" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true"><circle cx="22" cy="22" r={R} fill="none" stroke="rgb(255 255 255 / .16)" strokeWidth="3" /><circle cx="22" cy="22" r={R} fill="none" stroke={soon ? "#fccb4a" : "#34d399"} strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (active ? Math.max(0, Math.min(1, s / total)) : 0))} style={{ transition: "stroke-dashoffset .25s linear" }} /></svg>
      {active ? <span className={`nums font-display text-lg font-extrabold ${soon ? "text-gold-300" : "text-white"}`}>{s}</span> : <span className="live-dot text-gold-300" />}
    </div>
  );
}

/** All 75, the ones that came out lit. */
export function BallBoard() {
  const { room, panel, open } = useUi(), called = new Set(room.balls), last = room.balls.at(-1);
  return (
    <Sheet open={panel === "board"} onClose={() => open(null)} title={`Salieron ${room.balls.length} de 75`} wide>
      <div className="space-y-2">
        {LETTERS.map((L, li) => (
          <div key={L} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-xl font-extrabold" style={{ background: LETTER_COLORS[L], color: INK }}>{L}</span>
            <div className="grid flex-1 grid-cols-8 gap-1 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
              {Array.from({ length: 15 }, (_, i) => li * 15 + i + 1).map((n) => <span key={n} aria-label={called.has(n) ? `${n}, salió` : `${n}`} className={`nums flex aspect-square items-center justify-center rounded-full text-sm font-bold ${called.has(n) ? "" : "bg-white/8 text-white/55"} ${n === last ? "ring-3 ring-gold-300" : ""}`} style={called.has(n) ? { background: LETTER_COLORS[L], color: INK } : undefined}>{n}</span>)}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-white/65">Quedan {75 - room.balls.length} en la máquina. La última en salir tiene el borde dorado.</p>
    </Sheet>
  );
}

/** Balls nobody talked over, in one line of the chat. */
export function Came({ balls }: { balls: Moment[] }) {
  const one = balls.length === 1 ? balls[0] : null;
  return (
    <p className="flex flex-wrap items-center gap-1 px-2.5 py-0.5 text-xs font-medium text-white/65">
      <span className="mr-0.5">{one ? "Salió" : "Salieron"}</span>
      {balls.map((b) => <Ball key={b.id} n={b.ball!.number} size={22} />)}
      {one?.cards ? <span className="ml-0.5">en {count(one.cards, "tarjeta")}</span> : null}
    </p>
  );
}
