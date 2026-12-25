import type { ReactNode } from "react";
import Icon from "../../Icon";
import { loginHref } from "../../../lib/links";
import { count } from "../../hall/kit";
import Sheet from "../../hall/Sheet";
import type { Fate } from "../fates";
import { useUi } from "./ctx";
import { fateOf, tally, whereOf } from "./words";

/** One ticket, as the arena wears it: its number on a green pill while it's in, red under the light, dim in the stands, gold if it won. */
export function Chip({ f, onTap, big }: { f: Fate; onTap?: (index: number) => void; /** With what became of it written under the number. */ big?: boolean }) {
  const { room, danger, pointed, luck, point } = useUi(), p = room.participants[f.index], hot = f.state === "in" && danger.has(f.index);
  const o = { stages: room.stages, total: room.participants.length, winners: room.results.length }, felt = luck?.tickets.includes(f.index) ? (luck.tone === "final" || luck.tone === "safe" ? "cheer" : "fell") : undefined;
  return (
    <button type="button" onClick={() => (onTap ?? point)(f.index)} aria-pressed={pointed === f.index} aria-label={big ? undefined : `Ticket ${p.number}: ${hot ? "en peligro" : fateOf(f, o)}. Señalarlo en el escenario`}
      className="show-tk nums" data-s={f.state} data-hot={hot || undefined} data-felt={felt} data-big={big || undefined}>
      {f.state === "won" && <Icon name="trophy" className="h-3.5 w-3.5" />}
      <b>{big && <span className="sr-only">Ticket </span>}{p.number}</b>
      {big && <small>{hot ? "En peligro" : whereOf(f, o)}<span className="sr-only">. Señalarlo en el escenario</span></small>}
    </button>
  );
}

/** What to tell whoever has no ticket: why it's still worth being here, and how to be in the next one. */
export function NoTicket({ wide }: { wide?: boolean }) {
  const { room, meId } = useUi(), demo = room.mode === "demo", over = room.status === "finished";
  // Signed out we can't know: the way in is already in the bar to talk, so this one stays quiet.
  const guest = !meId && !demo, cta = guest ? <a href={loginHref()} className="btn min-h-11 shrink-0 border border-white/25 px-3.5 text-sm text-white hover:bg-white/10">Entrar</a> : <a href="/sorteos" className="btn btn-gold min-h-11 shrink-0 px-3.5 text-sm"><Icon name="ticket" className="h-4 w-4" />{over ? "Ver sorteos" : "Quiero uno"}</a>;
  return (
    <div className={`flex items-center gap-2.5 ${wide ? "flex-col items-stretch rounded-2xl bg-white/6 p-3.5" : "h-[4.25rem] px-2.5"}`}>
      <p className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-white/85"><strong className="flex items-center gap-1.5 text-sm text-white"><Icon name={guest ? "ticket" : "eye"} className="h-4 w-4 shrink-0 text-gold-300" />{guest ? "¿Tienes tickets?" : "Miras sin ticket"}</strong>{guest ? "Entra para seguirlos desde aquí." : over ? "En el próximo puedes estar en el escenario." : "Toca a alguien del escenario y dale ánimo."}</p>
      {cta}
    </div>
  );
}

/** The line over my tickets: what just happened to one of them, the one I pointed at, or how many are still in. */
function useHeadline(): { text: ReactNode; tone: "calm" | "fall" | "bye" | "final" | "safe" | "won"; key: string } {
  const { room, fates, luck, pointed } = useUi(), ps = room.participants, o = { stages: room.stages, total: ps.length, winners: room.results.length };
  const at = pointed === null ? undefined : fates.find((f) => f.index === pointed);
  if (luck) return { text: luck.text, tone: luck.tone, key: luck.key };
  if (at) return { text: <>Ticket {ps[at.index].number}: <span className="font-semibold text-white/85">{fateOf(at, o).toLowerCase()}</span></>, tone: "calm", key: `p${at.index}` };
  // The whole sentence is in the result: here, the short of it.
  if (room.status === "finished" && fates[0]) { const best = fates[0], n = ps[best.index].number; return best.state === "won" ? { text: `Ganó tu ticket ${n}`, tone: "won", key: "end" } : { text: <>{fates.length === 1 ? "Tu ticket" : "Tus tickets"}<span className="ml-1.5 font-semibold text-white/75">{fates.length === 1 ? "quedó" : `el ${n} quedó`} {best.place}.º de {o.total}</span></>, tone: "calm", key: "end" }; }
  return { text: <>{fates.length === 1 ? "Tu ticket" : "Tus tickets"}<span className="ml-1.5 font-semibold text-white/75">{room.status === "waiting" ? count(fates.length, "ticket") : tally(fates)}</span></>, tone: "calm", key: "tally" };
}
const TONE = { calm: "text-white", fall: "text-rose-200", bye: "text-white", final: "text-gold-200", safe: "text-emerald-300", won: "text-gold-200" }, ICON = { calm: "ticket", fall: "chevron-down", bye: "eye", final: "star", safe: "check-circle", won: "trophy" };

/** Phones: my tickets in one row under the action, the ones still in first. One tap points a ticket out on stage. */
export function MineStrip() {
  const { fates, open } = useUi(), h = useHeadline();
  if (!fates.length) return <NoTicket />;
  // The goodbye needs two lines: it takes the place of the tickets for a moment.
  if (h.tone === "bye") return <p key={h.key} role="status" className="hall-rise flex h-[4.25rem] items-center gap-2.5 px-3 text-[0.8125rem] font-semibold leading-snug text-white"><Icon name="eye" className="h-5 w-5 shrink-0 text-gold-300" />{h.text}</p>;
  return (
    <div className="h-[4.25rem]">
      <p key={h.key} className={`show-head flex h-6 items-center gap-1.5 truncate px-3 text-[0.8125rem] font-bold ${TONE[h.tone]}`} data-tone={h.tone}><Icon name={ICON[h.tone]} className="h-3.5 w-3.5 shrink-0 text-gold-300" /><span className="truncate">{h.text}</span></p>
      <div className="flex items-center">
        <div role="group" aria-label="Mis tickets" className="scrollbar-none flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto px-2.5 py-0.5">{fates.map((f) => <Chip key={f.index} f={f} />)}</div>
        {fates.length > 5 && <button type="button" onClick={() => open("tickets")} aria-label={`Ver mis ${fates.length} tickets`} className="mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"><Icon name="grid" className="h-5 w-5" /></button>}
      </div>
    </div>
  );
}

/** Wide screens: every ticket with what became of it. */
export function MineList({ low }: { /** A phone on its side: one column, no room for more. */ low?: boolean }) {
  const { fates } = useUi(), h = useHeadline();
  if (!fates.length) return <div className="px-3 pt-1"><NoTicket wide /></div>;
  return (
    <section aria-label="Mis tickets" className={`flex min-h-0 flex-col ${low ? "flex-1" : "max-h-[46%] shrink-0"}`}>
      <p key={h.key} role={h.tone === "calm" ? undefined : "status"} className={`show-head flex shrink-0 items-center gap-2 px-4 py-1 text-sm font-bold leading-snug ${low ? "min-h-12" : "min-h-9"} ${TONE[h.tone]}`} data-tone={h.tone}><Icon name={ICON[h.tone]} className="h-4 w-4 shrink-0 text-gold-300" /><span>{h.text}</span></p>
      <div className={`scrollbar-thin grid min-h-0 content-start gap-1.5 overflow-y-auto px-3 pb-2 pt-1 ${low ? "grid-cols-2" : "grid-cols-3"}`}>{fates.map((f) => <Chip key={f.index} f={f} big />)}</div>
    </section>
  );
}

/** All of mine, to look at calmly. */
export function TicketsSheet() {
  const { fates, panel, open, shut, point } = useUi();
  return (
    <Sheet open={panel === "tickets"} onClose={() => shut("tickets")} title={`Mis ${count(fates.length, "ticket")}`}>
      <p className="mb-3 text-sm text-white/75">Toca uno para verlo en el escenario.</p>
      <div className="grid grid-cols-3 gap-2">{fates.map((f) => <Chip key={f.index} f={f} big onTap={(i) => { open(null); point(i); }} />)}</div>
    </Sheet>
  );
}
