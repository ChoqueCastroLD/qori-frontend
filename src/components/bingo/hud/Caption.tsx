import Icon from "../../Icon";
import { ballOf, LETTER_COLORS, LETTERS, type Ball, type Phase } from "../types";
import { useUi } from "./ctx";
import Guess from "./Guess";
import { count } from "../../hall/kit";
import { INK } from "./kit";

const RANGE = (b: Ball) => { const i = LETTERS.indexOf(b.letter); return `La ${b.letter} va del ${i * 15 + 1} al ${i * 15 + 15}`; };

/** What a ball means for whoever is looking. */
function useMeaning(): (n: number) => { mine: number; text: string } {
  const { room, game } = useUi();
  return (n) => {
    const mine = game.has(n), had = room.cardsPerNumber[n], others = had ? `Estaba en ${count(had, "tarjeta")}` : "";
    return { mine, text: mine ? `La tienes${mine > 1 ? ` en ${mine} tarjetas` : room.cards.length > 1 ? " en 1 tarjeta" : ""}` : room.cards.length ? `No la tienes${others && `. ${others}`}` : others };
  };
}

/** Said once per ball to whoever doesn't see the screen. */
export function Announcer() {
  const { room } = useUi(), meaning = useMeaning(), n = room.balls.at(-1), over = room.status === "finished";
  return <p role="status" className="sr-only">{over && room.winners.length ? `Bingo. ${room.winners.length > 1 ? "Ganaron" : "Ganó"} ${room.winners.map((w) => w.nickname).join(" y ")}.` : n ? `Salió ${ballOf(n).letter} ${n}. ${meaning(n).text}` : ""}</p>;
}

/** The ball in words, like the lower third of a TV show: the letter, then its number, then what it means for me. */
function Call({ ball, phase }: { ball: Ball; phase: Phase }) {
  const { room, stamps } = useUi(), meaning = useMeaning(), g = room.guess?.last, color = LETTER_COLORS[ball.letter];
  const told = phase === "call" || phase === null, m = told ? meaning(ball.number) : null, ask = !!m?.mine && stamps.waiting === ball.number, sealed = !!m?.mine && stamps.mine.has(ball.number);
  const guessed = g && (phase === "letter" || phase === "number") ? (g.mine ? (g.mine === g.letter ? `Acertaste la letra${room.guess!.streak > 1 ? `, van ${room.guess!.streak} seguidas` : ""}` : `Dijiste ${g.mine}. Acertaron ${g.right} de ${g.total}`) : g.total ? `Acertaron la letra ${g.right} de ${g.total}` : null) : null;
  return (
    <div className="hall-third flex items-center gap-3 py-2 pl-2 pr-2">
      <span aria-hidden="true" key={`${ball.number}${phase === "flight" ? "f" : phase === "letter" ? "l" : "n"}`} className="hall-pop flex h-[3.25rem] w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-full font-display font-extrabold leading-none" style={{ background: phase === "flight" ? "rgb(255 255 255 / .14)" : color, color: INK }}>
        {phase === "flight" ? <span className="live-dot text-gold-300" /> : phase === "letter" ? <span className="text-4xl">{ball.letter}</span> : <><span className="text-[0.8125rem]">{ball.letter}</span><span className="nums text-2xl">{ball.number}</span></>}
      </span>
      <div aria-hidden="true" className="min-w-0 flex-1">
        {/* At the letter beat the letter is the news: big, in its colour. */}
        <p className="flex items-baseline gap-2 truncate font-display text-xl font-extrabold leading-tight text-white">{phase === "flight" ? "Sale una bola" : phase === "letter" ? <>Es la <span className="text-[2rem] leading-none" style={{ color }}>{ball.letter}</span></> : `${ball.letter} ${ball.number}`}</p>
        <p className={`flex items-center gap-1 text-sm font-semibold leading-snug ${m?.mine ? "text-emerald-300" : guessed && g?.mine === g?.letter ? "text-gold-300" : "text-white/80"}`}>
          {m?.mine ? <Icon name="check-circle" className="h-4 w-4 shrink-0" /> : null}
          <span className="truncate">{phase === "flight" ? "Atento a la letra" : m ? (sealed ? m.text.replace("La tienes", "Sellada") : m.text || "Ya está cantada") : (guessed ?? RANGE(ball))}</span>
        </p>
      </div>
      {/* One tap stamps it on every card that has it, also the ones that aren't in sight. */}
      {ask ? <button type="button" onClick={() => stamps.stamp(ball.number)} aria-label={`Sellar el ${ball.number} en mis tarjetas. Si no, se marca sola`} className="hall-pop flex h-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400 px-4 font-display text-lg font-extrabold leading-none text-slate-950 transition active:scale-95">Sellar</button>
        : sealed && stamps.streak > 1 ? <span key={stamps.streak} aria-hidden="true" className="hall-pop mr-1 flex shrink-0 items-center gap-1 rounded-full bg-gold-400 px-2.5 py-1 text-xs font-extrabold text-slate-900"><Icon name="bolt" className="h-3 w-3" />Racha {stamps.streak}</span> : null}
    </div>
  );
}

/** The slot between the show and my cards: the call while a ball is out, the guessing game while waiting for the next. */
export default function LowerThird() {
  const { room, prefs } = useUi(), last = room.balls.at(-1);
  if (room.status !== "drawing") return null;
  if (room.ball && room.phase) return <Call ball={room.ball} phase={room.phase} />;
  if (room.guess?.open && prefs.guess) return <Guess />;
  return last ? <Call ball={ballOf(last)} phase={null} /> : null;
}
