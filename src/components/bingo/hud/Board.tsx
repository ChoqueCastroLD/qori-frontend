import { useEffect, useRef, useState } from "react";
import Icon from "../../Icon";
import Dialog from "../../ui/Dialog";
import { ballOf, LETTER_COLORS, LETTERS } from "../types";

/** The balls called so far, newest on the right. Tap to see all 75. */
export function CalledStrip({ balls, onOpen }: { balls: number[]; onOpen: () => void }) {
  const track = useRef<HTMLSpanElement>(null);
  useEffect(() => { track.current?.scrollTo({ left: track.current.scrollWidth, behavior: "smooth" }); }, [balls.length]);
  return (
    <button type="button" onClick={onOpen} aria-label={`Ver el tablero. Salieron ${balls.length} de 75 bolas`} className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full bg-slate-900/75 py-1.5 pl-4 pr-1.5 text-white transition hover:bg-slate-900/90">
      <span className="nums shrink-0 text-sm font-bold">{balls.length}<span className="font-medium text-white/60">/75</span></span>
      <span ref={track} className="scrollbar-none flex max-w-[52vw] items-center gap-1.5 overflow-x-auto sm:max-w-[19rem]">
        {balls.length === 0 && <span className="whitespace-nowrap pr-3 text-sm text-white/70">Aún no sale ninguna</span>}
        {balls.map((n, i) => { const b = ballOf(n), last = i === balls.length - 1; return <span key={n} className={`nums flex h-8 shrink-0 items-center justify-center rounded-full font-bold ${last ? "bingo-in gap-0.5 px-3 text-base ring-2 ring-white ring-inset" : "w-8 text-sm"}`} style={{ background: LETTER_COLORS[b.letter] }}>{last && <span className="text-xs">{b.letter}</span>}{n}</span>; })}
      </span>
      <Icon name="grid" className="mr-2 h-4 w-4 shrink-0 text-white/70" />
    </button>
  );
}

export function BallBoard({ open, balls, onClose }: { open: boolean; balls: number[]; onClose: () => void }) {
  const called = new Set(balls), last = balls.at(-1);
  return (
    <Dialog open={open} onClose={onClose} title={`Salieron ${balls.length} de 75`} wide>
      <div className="space-y-2.5">
        {LETTERS.map((L, li) => (
          <div key={L} className="flex items-center gap-2.5">
            <span className="w-7 shrink-0 text-center font-display text-2xl font-extrabold" style={{ color: LETTER_COLORS[L] }}>{L}</span>
            <div className="grid flex-1 grid-cols-8 gap-1 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
              {Array.from({ length: 15 }, (_, i) => li * 15 + i + 1).map((n) => <span key={n} className={`nums flex aspect-square items-center justify-center rounded-full text-sm font-bold ${called.has(n) ? "text-white" : "bg-slate-100 text-slate-400"} ${n === last ? "ring-3 ring-gold-400" : ""}`} style={called.has(n) ? { background: LETTER_COLORS[L] } : undefined}>{n}</span>)}
            </div>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

/** Seconds until the next ball. */
export function CountdownRing({ left, total, active }: { left: () => number; total: number; active: boolean }) {
  const [s, setS] = useState(total);
  const read = useRef(left);
  read.current = left;
  useEffect(() => { const id = window.setInterval(() => setS(read.current()), 200); return () => window.clearInterval(id); }, []);
  const R = 17, C = 2 * Math.PI * R, frac = active ? Math.max(0, Math.min(1, s / total)) : 0, soon = active && s <= 3;
  return (
    <div role="timer" aria-label={active ? `Siguiente bola en ${Math.ceil(s)} segundos` : "Saliendo una bola"} className="relative flex h-13 w-13 items-center justify-center rounded-full bg-slate-900/75">
      <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true"><circle cx="20" cy="20" r={R} fill="none" stroke="rgb(255 255 255 / .18)" strokeWidth="3.2" /><circle cx="20" cy="20" r={R} fill="none" stroke={soon ? "#fccb4a" : "#34d399"} strokeWidth="3.2" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} style={{ transition: "stroke-dashoffset .2s linear" }} /></svg>
      {active ? <span className={`nums text-lg font-extrabold ${soon ? "text-gold-300" : "text-white"}`}>{Math.ceil(s)}</span> : <span className="live-dot text-emerald-300" />}
    </div>
  );
}
