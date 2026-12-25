import { useEffect, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { usd } from "../../../lib/format";
import { count, Kicker } from "../../hall/kit";
import { shareFile } from "../../hall/photo";
import { playSfx } from "../../hall/sound/desk";
import { names } from "../facts";
import { endingOf } from "../fates";
import type { ShowRoom } from "../useShow";
import { useUi } from "./ctx";
import { winnerPhoto } from "./photo";

/** The arena takes its time (the light finds them, the podium rises, the crown lands): the panels wait for it. */
const BANNER_AT = 5200, RESULT_AT = 14_500;
/** When to put the winner's line up, and when to open the result, once per show. */
export function useFinale(room: ShowRoom, entered: boolean, openResult: () => void): boolean {
  const [banner, setBanner] = useState(false), over = room.status === "finished";
  useEffect(() => {
    if (!over || !entered) { setBanner(false); return; }
    const at = room.read().over, a = window.setTimeout(() => setBanner(true), Math.max(0, BANNER_AT - at)), b = window.setTimeout(openResult, Math.max(900, RESULT_AT - at));
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, [over, entered]);
  return banner;
}

/** How it went for me, and whether one of mine won. */
export function useEnding(): { won: boolean; /** One kind and true sentence. Null without tickets. */ mine: string | null } {
  const { room, fates } = useUi(), ps = room.participants;
  return { won: fates[0]?.state === "won", mine: endingOf(fates, { stages: room.stages, total: ps.length, winners: room.results.length, numberOf: (i) => ps[i].number }) };
}

/** "Compartir la foto": the winner on the podium, as a picture for the phone's own sharing. */
export function PhotoButton({ className = "btn btn-gold" }: { className?: string }) {
  const { room, arena, say } = useUi(), { won } = useEnding(), [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    const file = await winnerPhoto(arena, room).catch(() => null);
    setBusy(false);
    if (!file) return say("No se pudo hacer la foto. Prueba otra vez.");
    await shareFile(file, won ? `Gané ${room.title} en qori` : `Así terminó ${room.title} en qori`);
  };
  return <button type="button" disabled={busy} onClick={() => void share()} className={className}><Icon name="camera" className="h-4.5 w-4.5" /> {busy ? "Haciendo la foto" : "Compartir la foto"}</button>;
}

/** The big line over the party: who won, with which ticket and what they had written, once the arena has crowned them. */
export default function Finale() {
  const { room, arena, meId, open, l, fit } = useUi(), { won, mine } = useEnding(), ps = room.participants, { winners } = room, many = winners.length > 1, cents = Math.round(room.prizeUsd * 100);
  const first = ps[winners[0]], myWin = winners.find((w) => room.mine.has(w)) ?? winners[0], numbers = winners.map((w) => ps[w].number), note = winners.map((w) => ps[w].comment).find(Boolean), snug = l.low || l.w < 360 ? "px-2 text-sm" : "";
  // Up to three fit by name; more are told by how many they are.
  const who = names(winners.map((w) => ps[w].nickname || "Anónimo")), crowd = winners.length > 3;
  // Mine: the whole arena hears about it.
  useEffect(() => {
    if (!won) return;
    playSfx("bingo"); try { navigator.vibrate?.([80, 60, 80, 60, 260]); } catch { /* not here */ }
    const ids = [0, 500, 1000, 1600, 2300].map((ms, i) => window.setTimeout(() => arena?.react(i % 2 ? "🍀" : "🎉", meId, null), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [won]);
  return (
    <section aria-label="Resultado" className={`show-card hall-rise px-4 ${fit.tight ? "pb-2.5 pt-2.5" : "pb-3.5 pt-3"}`} data-won={won || undefined}>
      <div className="flex items-center gap-3">
        <span className="flex shrink-0 -space-x-4">{(won ? winners.filter((w) => room.mine.has(w)) : winners).slice(0, 3).map((w) => <Avatar key={w} src={ps[w].avatarUrl} name={ps[w].nickname} size={many ? 40 : 48} className="ring-2 ring-gold-300" />)}</span>
        <div className="min-w-0 flex-1">
          <Kicker icon="trophy">{won ? "Ganaste" : many ? "Ganaron" : "Ganó"}</Kicker>
          <p className={`line-clamp-2 font-display font-extrabold leading-tight text-white ${many && !won ? "text-xl" : "text-2xl"}`}>{won ? `Tu ticket ${ps[myWin].number}` : crowd ? `${winners.length} tickets` : who}</p>
          <p className="nums text-sm font-semibold leading-snug text-white/80">{won ? (many ? `Puesto ${winners.indexOf(myWin) + 1} de ${winners.length} ganadores` : "Aguantó hasta el final") : crowd ? who : many ? `Con los tickets ${numbers.join(", ").replace(/, (\d+)$/, " y $1")}` : `Con el ticket ${first.number}`}</p>
        </div>
        {cents > 0 && <p className="nums shrink-0 font-display text-3xl font-extrabold leading-none text-gold-300">{usd(cents)}{many && <span className="block text-right font-sans text-xs font-bold text-white/75">en premios</span>}</p>}
      </div>
      {note && !won && !fit.tight && <p className="mt-2.5 line-clamp-2 rounded-xl bg-white/6 px-3 py-2 text-sm leading-snug text-white/90">“{note}”</p>}
      {/* With little height the sentence waits in the result: the podium comes first. */}
      {!fit.tight && <p className="mt-2 text-sm leading-snug text-white/85">{won ? "Todo el escenario te está aplaudiendo. Felicidades." : (mine ?? `Entre ${count(ps.length, "ticket")}, después de ${count(room.stages.length, "ronda")}.`)}</p>}
      <div className={`grid grid-cols-2 gap-2 ${fit.tight ? "mt-2" : "mt-3"}`}>
        <button type="button" onClick={() => open("result")} className={`btn btn-gold ${snug}`}><Icon name="trophy" className="h-4.5 w-4.5" /> {won ? "Ver mi premio" : "Ver el resultado"}</button>
        <PhotoButton className={`btn border border-white/25 text-white hover:bg-white/10 ${snug}`} />
      </div>
    </section>
  );
}
