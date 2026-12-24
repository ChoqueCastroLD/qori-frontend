import { useEffect, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { num, usd } from "../../../lib/format";
import { finaleAt } from "../clock";
import { names } from "../moments";
import { shareFile } from "../../hall/photo";
import { winnerPhoto } from "../photo";
import { LETTERS, type Room } from "../types";
import { useUi } from "./ctx";
import { count, Kicker } from "../../hall/kit";
import { Tile } from "./kit";

/** The hall's own show takes its time (found at 1.7 s, crowned at 4.3 s): the panels wait for it. */
const BANNER_AT = 4300, RESULT_AT = 11000;
/** When to put the big "Bingo" up, and when to open the result, once per game. */
export function useFinale(room: Room, entered: boolean, openResult: () => void): boolean {
  const [banner, setBanner] = useState(false), over = room.status === "finished";
  useEffect(() => {
    if (!over || !entered) { setBanner(false); return; }
    const p = room.pulse(), at = finaleAt(p), speed = p.speed || 1;
    const a = window.setTimeout(() => setBanner(true), Math.max(0, (BANNER_AT - at) / speed)), b = window.setTimeout(openResult, Math.max(900, (RESULT_AT - at) / speed));
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [over, entered]);
  return banner;
}

/** "Compartir la foto": the winner in the hall, as a picture for the phone's own sharing. */
export function PhotoButton({ className = "btn btn-gold" }: { className?: string }) {
  const { room, hall, game, say } = useUi(), [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    const file = await winnerPhoto(hall, room).catch(() => null);
    setBusy(false);
    if (!file) return say("No se pudo hacer la foto. Prueba otra vez.");
    await shareFile(file, game.won ? `Gané el bingo ${room.title} en qori` : `Así terminó el bingo ${room.title} en qori`);
  };
  return <button type="button" disabled={busy} onClick={() => void share()} className={className}><Icon name="camera" className="h-4.5 w-4.5" /> {busy ? "Haciendo la foto" : "Compartir la foto"}</button>;
}

/** What to tell me at the end, by how it went. */
export function myEnding(o: { won: boolean; cards: number; best: number[] | null }): string | null {
  if (o.won || !o.cards || !o.best) return null;
  return o.best.length === 1 ? `Te faltó solo el ${o.best[0]}. Estuviste a una bola.` : o.best.length <= 3 ? `Te faltaron ${o.best.length}. Estuviste muy cerca.` : `Te faltaron ${o.best.length}. La próxima es tuya.`;
}

/** The big "Bingo" over the party: who won and what, once the hall has crowned them. */
export default function Finale() {
  const { room, game, open, l } = useUi(), { winners } = room, tie = winners.length > 1, cents = Math.round((winners[0]?.shareUsd ?? 0) * 100);
  const mine = myEnding({ won: game.won, cards: room.cards.length, best: game.cards[0]?.missing ?? null });
  const snug = l.low ? "px-2 text-sm" : "";
  return (
    <section aria-label="Resultado" className="hall-third px-4 pb-4 pt-3 text-center" data-won={game.won || undefined}>
      <p aria-hidden="true" className="flex justify-center gap-1.5">{LETTERS.map((L, i) => <span key={L} className="hall-letter-in" style={{ animationDelay: `${i * 90}ms` }}><Tile letter={L} size={46} /></span>)}</p>
      <h2 className="sr-only">Bingo</h2>
      <div className="mt-3 flex items-center justify-center gap-3">
        <span className="flex -space-x-3">{winners.slice(0, 3).map((w, i) => <Avatar key={i} src={w.avatarUrl} name={w.nickname} size={48} className="ring-2 ring-gold-300" />)}</span>
        <div className="min-w-0 text-left">
          <Kicker>{game.won ? (tie ? "Ganaste, con empate" : "Ganaste") : tie ? "Hubo empate" : "Ganó"}</Kicker>
          <p className="truncate font-display text-2xl font-extrabold leading-tight text-white">{game.won && !tie ? "Tú" : names(winners)}</p>
        </div>
        {cents > 0 && <p className="nums shrink-0 font-display text-3xl font-extrabold leading-none text-gold-300">{usd(cents)}{tie && <span className="block text-right text-xs font-bold text-white/75">cada uno</span>}</p>}
      </div>
      <p className="mt-2 text-sm leading-snug text-white/80">{mine ?? (game.won ? "La sala entera te está aplaudiendo." : `Con la bola ${num(room.balls.length)}, entre ${count(room.totalCards, "tarjeta")}.`)}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => open("result")} className={`btn btn-gold ${snug}`}><Icon name="trophy" className="h-4.5 w-4.5" /> {game.won ? "Ver mi premio" : "Ver el resultado"}</button>
        <PhotoButton className={`btn border border-white/25 text-white hover:bg-white/10 ${snug}`} />
      </div>
    </section>
  );
}
