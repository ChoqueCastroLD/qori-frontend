import { useRef, useState, type PointerEvent } from "react";
import Icon from "../../Icon";
import { columnsOf, LETTER_COLORS, LETTERS, missingOf, type MyCard } from "../types";

interface Props {
  card: MyCard; drawn: Set<number>; last: number | null; finished: boolean;
  /** What the player drew on it: lines over called cells, circles on awaited ones. */
  daubs: Set<string>; circles: Set<string>; onCell: (n: number) => void;
}
export const markKey = (seq: number, n: number) => `${seq}:${n}`;

/** What's left, said the way a player thinks about it. */
export function leftText(missing: number[], finished: boolean): string {
  if (!missing.length) return "Tarjeta llena";
  if (finished) return missing.length === 1 ? `Le faltó el ${missing[0]}` : `Le faltaron ${missing.length}`;
  return missing.length === 1 ? `Solo falta el ${missing[0]}` : missing.length <= 3 ? `Faltan ${missing.slice(0, -1).join(", ")} y ${missing.at(-1)}` : `Faltan ${missing.length}`;
}

/** One card in play. Cells mark themselves; tapping them is only for fun. */
export function PlayCard({ card, drawn, last, finished, daubs, circles, onCell, header }: Props & { header?: React.ReactNode }) {
  const cols = columnsOf(card), missing = missingOf(card, drawn), near = missing.length <= 3 && !finished;
  return (
    <div className={`pointer-events-auto select-none rounded-2xl bg-white p-2.5 shadow-lift ${near ? "ring-3 ring-gold-400" : ""}`}>
      {header ?? <p className="mb-1.5 px-0.5 text-sm font-bold text-slate-900">Tarjeta {card.seq}</p>}
      <div className="grid grid-cols-5 gap-1">
        {LETTERS.map((L, c) => { const full = cols[c].every((v) => v === null || drawn.has(v)); return <span key={L} className={`flex h-7 items-center justify-center rounded-lg font-display font-extrabold ${full ? "text-white" : "bg-slate-100 text-slate-500"}`} style={full ? { background: LETTER_COLORS[L] } : undefined}>{L}</span>; })}
        {[0, 1, 2, 3, 4].map((r) => cols.map((col, c) => {
          const n = col[r];
          if (n === null) return <span key={`${r}${c}`} className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-400 text-slate-900 sm:h-11 sm:w-11"><Icon name="clover" className="h-6 w-6" /></span>;
          const on = drawn.has(n), key = markKey(card.seq, n);
          return (
            <button key={n} type="button" onClick={() => onCell(n)} aria-label={`${n}${on ? ", ya salió" : ""}`} className={`nums relative flex h-10 w-10 items-center justify-center rounded-lg font-bold sm:h-11 sm:w-11 ${on ? "bg-emerald-700 text-white" : near ? "bg-gold-100 text-gold-800 ring-2 ring-gold-400" : "bg-slate-100 text-slate-700"}`}>
              {on && n === last && <span className="bingo-flash absolute inset-0 rounded-lg ring-4 ring-gold-300" />}
              {n}
              {on && daubs.has(key) && <span className="pointer-events-none absolute left-1/2 top-1/2 h-[3px] w-[125%] -translate-x-1/2 -translate-y-1/2 -rotate-[28deg] rounded-full bg-red-500" />}
              {!on && circles.has(key) && <span className="pointer-events-none absolute inset-[3px] rounded-full ring-2 ring-red-500" />}
            </button>
          );
        }))}
      </div>
      <p className={`nums mt-2 text-center text-sm font-bold ${!missing.length ? "text-emerald-800" : near ? "text-gold-800" : "text-slate-500"}`}>{leftText(missing, finished)}</p>
    </div>
  );
}

/** Drag by a handle, never past the edges of the window. */
function useDrag() {
  const [at, setAt] = useState({ x: 0, y: 0 }), box = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number; r: DOMRect; px: number; py: number } | null>(null);
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return {
    box, style: { transform: `translate(${at.x}px, ${at.y}px)` },
    handle: {
      onPointerDown: (e: PointerEvent) => { if ((e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { ...at, r: box.current!.getBoundingClientRect(), px: e.clientX, py: e.clientY }; },
      onPointerMove: (e: PointerEvent) => { const f = from.current; if (f) setAt({ x: f.x + clamp(e.clientX - f.px, -f.r.left, innerWidth - f.r.right), y: f.y + clamp(e.clientY - f.py, -f.r.top, innerHeight - f.r.bottom) }); },
      onPointerUp: () => { from.current = null; }, onPointerCancel: () => { from.current = null; },
    },
  };
}

/** The same card as a window that can be moved around (desktop). */
export function FloatingCard({ small, onSmall, onClose, ...p }: Props & { small: boolean; onSmall: () => void; onClose: () => void }) {
  const drag = useDrag(), tool = "flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200";
  const header = (
    <div {...drag.handle} className="mb-1.5 flex cursor-grab touch-none items-center gap-1 pl-0.5 active:cursor-grabbing">
      <span className="flex-1 text-sm font-bold text-slate-900">Tarjeta {p.card.seq}</span>
      <button type="button" onClick={onSmall} aria-label={small ? "Mostrar la tarjeta" : "Encoger la tarjeta"} className={tool}><Icon name={small ? "chevron-up" : "minus"} className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={onClose} aria-label="Cerrar la tarjeta" className={tool}><Icon name="x" className="h-3.5 w-3.5" /></button>
    </div>
  );
  return (
    <div ref={drag.box} style={drag.style} className="pointer-events-auto">
      {small ? <div className="w-60 rounded-2xl bg-white p-2.5 shadow-lift">{header}<p className="nums px-0.5 text-sm font-semibold text-slate-600">{leftText(missingOf(p.card, p.drawn), p.finished)}</p></div> : <PlayCard {...p} header={header} />}
    </div>
  );
}

/** Every card at a glance, best first. */
export function CardPicker({ cards, drawn, open, onPick, row }: { cards: MyCard[]; drawn: Set<number>; open: number[]; onPick: (seq: number) => void; row?: boolean }) {
  return (
    <ul className={`pointer-events-auto ${row ? "scroll-x gap-2 px-3 py-1" : "scrollbar-thin grid max-h-[42vh] grid-cols-3 gap-2 overflow-y-auto p-1"}`}>
      {cards.map((c) => {
        const on = open.includes(c.seq), left = missingOf(c, drawn).length;
        return (
          <li key={c.seq}><button type="button" onClick={() => onPick(c.seq)} aria-pressed={on} aria-label={`Tarjeta ${c.seq}, faltan ${left}`} className={`flex w-full flex-col items-center gap-1.5 rounded-xl p-2 transition ${on ? "bg-white" : "bg-slate-900/75 hover:bg-slate-900/90"}`}>
            <span className="grid grid-cols-5 gap-[3px]" aria-hidden="true">{[0, 1, 2, 3, 4].map((r) => columnsOf(c).map((col, k) => <span key={`${r}${k}`} className={`h-[7px] w-[7px] rounded-[2px] ${col[r] === null ? "bg-gold-400" : drawn.has(col[r]!) ? (on ? "bg-emerald-600" : "bg-emerald-400") : on ? "bg-slate-200" : "bg-white/25"}`} />))}</span>
            <span className={`nums text-xs font-bold ${left <= 3 ? (on ? "text-gold-700" : "text-gold-300") : on ? "text-slate-600" : "text-white/80"}`}>{left ? `faltan ${left}` : "llena"}</span>
          </button></li>
        );
      })}
    </ul>
  );
}
