import type { KeyboardEvent } from "react";
import Icon from "../../Icon";
import { columnsOf, LETTER_COLORS, LETTERS } from "../types";
import { useUi } from "./ctx";
import { INK } from "./kit";
import type { Ranked } from "./useGame";

/** What a card is missing, said the way a player thinks about it. */
export function leftText(missing: number[], finished: boolean): string {
  if (!missing.length) return "Tarjeta llena";
  if (finished) return missing.length === 1 ? `Faltó solo el ${missing[0]}` : `Faltaron ${missing.length}`;
  return missing.length === 1 ? `Ganas con el ${missing[0]}` : missing.length <= 3 ? `Faltan ${missing.slice(0, -1).join(", ")} y ${missing.at(-1)}` : `Faltan ${missing.length}`;
}
type Cell = "ask" | "hand" | "soft" | "win" | "need" | "miss" | "plain";
const SAYS: Record<Cell, string> = { ask: "acaba de salir, tócalo para sellarlo", hand: "sellado", soft: "ya salió", win: "con este ganas", need: "te falta", miss: "no salió", plain: "" };

/** Arrows move inside the card, so the keyboard crosses it in one Tab. */
function onArrows(e: KeyboardEvent<HTMLDivElement>) {
  const step: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }, d = step[e.key], at = (e.target as HTMLElement).dataset.at;
  if (!d || !at) return;
  e.preventDefault();
  let [r, c] = at.split(",").map(Number);
  for (let i = 0; i < 2; i++) { // twice: the free centre isn't a button
    r += d[0]; c += d[1];
    const next = e.currentTarget.querySelector<HTMLElement>(`[data-at="${r},${c}"]`);
    if (next) return next.focus();
  }
}

/**
 * One of my cards: paper, and ink. A called number lights up asking for its
 * stamp; whoever doesn't tap loses nothing, it stamps itself with the next ball.
 */
export default function PlayCard({ item, best, lone }: { item: Ranked; /** The closest of several. */ best?: boolean; /** Not mine to play: the card that won. */ lone?: { drawn: Set<number>; last: number | null } }) {
  const { room, game, stamps, fit } = useUi(), { card, missing } = item, cols = columnsOf(card);
  const over = room.status === "finished" || !!lone, drawn = lone?.drawn ?? game.drawn, playing = room.status === "drawing" && !lone;
  // Being shown right now, or the last one called: the one whose ink is still wet.
  const wet = lone ? lone.last : room.ball && (room.phase === "number" || room.phase === "call") ? room.ball.number : room.phase === null ? (room.balls.at(-1) ?? null) : null;
  const ask = playing && stamps.waiting !== null && cols.some((col) => col.includes(stamps.waiting)) ? stamps.waiting : null;
  const hot = !over && missing.length <= 3, full = !missing.length;
  const kind = (n: number): Cell => n === ask ? "ask" : !lone && stamps.mine.has(n) ? "hand" : drawn.has(n) ? "soft" : over ? "miss" : !playing ? "plain" : missing.length === 1 ? "win" : hot ? "need" : "plain";
  const tap = (n: number, k: Cell) => { if (k === "ask") stamps.stamp(n); else if (k === "plain" || k === "need" || k === "win") stamps.circle(card.seq, n); };

  return (
    <div role="group" aria-label={`Tarjeta ${card.seq}. ${leftText(missing, over)}`} className="hall-card" data-hot={hot || undefined} data-full={(over && full) || undefined} data-ask={ask !== null || undefined}>
      {/* While a number asks for its stamp, the whole header says what to do. */}
      {ask !== null ? <p key={ask} className="hall-pop mb-1 flex h-6 items-center justify-center truncate rounded-full bg-slate-900 px-2.5 text-[0.8125rem] font-bold text-gold-300">Toca el {ask} o se marca sola</p> : (
        <div className="flex h-7 items-center justify-between gap-2 px-0.5 pb-1">
          <p className="flex min-w-0 items-center gap-1 truncate text-[0.8125rem] font-bold text-slate-600">{hot && fit.cardW < 260 ? "" : "Tarjeta "}{card.seq}{best && <span className="flex items-center gap-0.5 rounded-full bg-slate-900 px-1.5 py-px text-[0.6875rem] font-bold text-gold-300"><Icon name="star" className="h-2.5 w-2.5" />{!hot && "mejor"}</span>}</p>
          <p className={`nums flex shrink-0 items-center gap-1 font-display text-[0.9375rem] font-extrabold ${full ? "text-emerald-700" : hot ? "text-[#a04a00]" : "text-slate-800"}`}>{hot && <Icon name="fire" className="h-4 w-4 shrink-0" />}{leftText(missing, over)}</p>
        </div>
      )}
      <div className="grid grid-cols-5 gap-[3px]" onKeyDown={onArrows}>
        {LETTERS.map((L) => <span key={L} aria-hidden="true" className="flex h-[1.125rem] items-center justify-center rounded-t-md font-display text-[0.8125rem] font-extrabold leading-none" style={{ background: LETTER_COLORS[L], color: INK }}>{L}</span>)}
        {[0, 1, 2, 3, 4].map((r) => cols.map((col, c) => {
          const n = col[r];
          if (n === null) return <span key="libre" role="img" aria-label="Centro libre" className="hall-cell" data-k="free"><Icon name="clover" className="h-[58%] w-auto" /></span>;
          const k = kind(n), circled = (k === "plain" || k === "need") && stamps.circles.has(`${card.seq}:${n}`), won = !!lone && n === lone.last;
          return (
            <button key={n} type="button" data-at={`${r},${c}`} data-k={k} tabIndex={ask !== null ? (k === "ask" ? 0 : -1) : r + c === 0 ? 0 : -1} onClick={() => tap(n, k)} aria-label={`${n}${SAYS[k] && `, ${SAYS[k]}`}${circled ? ", lo esperas" : ""}`} className="hall-cell nums">
              {(k === "hand" || k === "soft") && <i className="hall-ink" data-wet={n === wet ? k : undefined} data-won={won || undefined} />}
              <span className="relative">{n}</span>
              {circled && <i className="hall-circle" />}
            </button>
          );
        }))}
      </div>
    </div>
  );
}
