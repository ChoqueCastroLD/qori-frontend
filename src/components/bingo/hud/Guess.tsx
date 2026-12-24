import { useMemo, useState } from "react";
import Icon from "../../Icon";
import { LETTER_COLORS, LETTERS } from "../types";
import { useUi } from "./ctx";
import { INK } from "./kit";

const TOLD = "qori_bingo_letra";
const wasTold = () => { try { return !!localStorage.getItem(TOLD); } catch { return true; } };

/**
 * "¿Qué letra sale?": a bet with nothing at stake while the next ball comes.
 * The clue is how many balls of each letter are still in the machine.
 */
export default function Guess() {
  const { room, setPrefs } = useUi(), g = room.guess!, [told, setTold] = useState(wasTold);
  // The time that's left when it opens: the bar empties by itself, nothing redraws.
  const seconds = useMemo(() => Math.max(1, room.secondsLeft()), [room.balls.length]);
  const most = Math.max(1, ...LETTERS.map((L) => g.votes[L])), top = g.top[0];
  const choose = (L: (typeof LETTERS)[number]) => { g.choose(L); if (!told) { setTold(true); try { localStorage.setItem(TOLD, "1"); } catch { /* private mode */ } } };
  const line = !told ? "Solo por diversión, no da premio"
    : g.mine ? `Vas con la ${g.mine}${g.votes[g.mine] > 1 ? `, como ${g.votes[g.mine] - 1} más` : ""}`
      : g.hits ? `Llevas ${g.hits}${g.streak > 1 ? `, ${g.streak} seguidas` : ""}${top ? `. Mejor: ${top.nickname}, ${top.hits}` : ""}` : "El número dice cuántas quedan";
  return (
    <section aria-label="¿Qué letra sale? Solo por diversión, no da premio" className="hall-third px-2 pb-1.5 pt-0.5">
      <div className="flex min-h-6 flex-wrap items-center gap-x-2 pl-1 pr-8">
        <h2 className="shrink-0 font-sans text-[0.8125rem] font-extrabold tracking-normal text-gold-300">¿Qué letra sale?</h2>
        <p className={`min-w-0 text-xs font-medium text-white/80 ${told ? "flex-1 truncate" : ""}`}>{line}</p>
        <button type="button" onClick={() => setPrefs({ guess: false })} aria-label="Ocultar este juego. Vuelve desde las opciones" className="absolute -right-1 -top-1.5 flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"><Icon name="x" className="h-3.5 w-3.5" /></button>
      </div>
      <i key={room.balls.length} aria-hidden="true" className="hall-timer" style={{ animationDuration: `${seconds}s` }} />
      <div role="group" className="grid grid-cols-5 gap-1.5">
        {LETTERS.map((L) => (
          <button key={L} type="button" onClick={() => choose(L)} disabled={!g.left[L]} aria-pressed={g.mine === L} className="hall-guess" style={{ background: LETTER_COLORS[L], color: INK }}>
            <em className="sr-only">{L}: quedan {g.left[L]} bolas, {g.votes[L]} la eligieron</em><b aria-hidden="true">{L}</b><span aria-hidden="true" className="nums">{g.left[L]}</span>
            <i style={{ transform: `scaleX(${g.votes[L] / most})` }} />
          </button>
        ))}
      </div>
    </section>
  );
}
