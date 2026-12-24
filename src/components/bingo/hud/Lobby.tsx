import { useEffect, useRef, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import Share from "../../ui/Share";
import { num } from "../../../lib/format";
import { unlock } from "../../hall/sound/desk";
import { sayNumber } from "../voice";
import { useUi } from "./ctx";
import { CHIP, count, Kicker } from "../../hall/kit";
import Sheet from "../../hall/Sheet";

const pad = (n: number) => String(n).padStart(2, "0");
const clock = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`);

/** Seconds until the draw, counted without redrawing anything else. */
function useSeconds(read: () => number): number {
  const [s, setS] = useState(() => Math.ceil(read())), latest = useRef(read);
  latest.current = read;
  useEffect(() => { const id = window.setInterval(() => setS(Math.ceil(latest.current())), 250); return () => window.clearInterval(id); }, []);
  return s;
}

/** Before the game: when it starts, who's here, my cards, and something to do meanwhile. It starts by itself. */
export default function Lobby({ onSound }: { onSound: () => void }) {
  const { room, open, flat } = useUi(), lobby = room.lobby!, s = useSeconds(room.secondsLeft), [invite, setInvite] = useState(false);
  const mine = room.cards.length, here = room.players, path = room.mode === "demo" ? "/bingo-demo" : `/sorteos/${room.slug}`;
  // The hall itself counts the last ten seconds, in gold and huge.
  const soon = s > 0 && s <= 10 && !flat;
  return (
    <section aria-label="Antes de empezar" className="hall-third px-4 pb-3.5 pt-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <Kicker icon={lobby.open ? "clock" : "lock"}>{lobby.open ? "Empieza en" : "Lista cerrada"}</Kicker>
          {s > 0 ? <p role="timer" aria-label={`Empieza en ${s >= 60 ? `${Math.floor(s / 60)} minutos` : `${s} segundos`}`} className={`nums font-display text-5xl font-extrabold leading-none tracking-tight ${soon ? "text-gold-300" : "text-white"}`}>{clock(s)}</p>
            : <p className="flex items-center gap-2 pt-1 font-display text-2xl font-extrabold leading-tight text-white"><span className="live-dot text-gold-300" />Ya casi</p>}
        </div>
        <button type="button" onClick={() => open("players")} className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/8 py-1 pl-1.5 pr-3 hover:bg-white/15">
          <span aria-hidden="true" className="flex -space-x-2">{here.slice(-3).map((p) => <Avatar key={p.userId} src={p.avatarUrl} name={p.nickname} size={28} className="ring-2 ring-slate-950" />)}</span>
          <span className="nums text-sm font-bold text-white">{num(here.length)}<span className="font-medium text-white/70"> aquí</span><span className="sr-only">. Ver quiénes</span></span>
        </button>
      </div>
      <p className="mt-2 text-sm leading-snug text-white/80">{lobby.open ? "Empieza solo, no cierres esta página." : "Ya no entra nadie más. Esperamos un número público que nadie controla, ni nosotros: con él se ordenan las bolas."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {mine ? <button type="button" onClick={() => open("cards")} className={`${CHIP} !border-gold-300/60 !text-gold-200`}><Icon name="ticket" className="h-4 w-4" />Ver {mine === 1 ? "mi tarjeta" : `mis ${mine} tarjetas`}</button>
          : lobby.open && room.mode === "live" ? <a href={path} className="btn btn-gold min-h-11 px-4"><Icon name="ticket" className="h-4.5 w-4.5" />{lobby.free ? "Consigue tu tarjeta gratis" : "Consigue tu tarjeta"}</a>
            : <span className="flex min-h-9 items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-sm font-semibold text-white/85"><Icon name="eye" className="h-4 w-4" />Miras sin tarjeta</span>}
        <button type="button" onClick={() => { onSound(); unlock(); sayNumber("B", 12, 1); }} className={CHIP}><Icon name="volume" className="h-4 w-4" />Probar el sonido</button>
        <button type="button" onClick={() => setInvite(true)} className={CHIP}><Icon name="share" className="h-4 w-4" />Invitar</button>
      </div>
      {lobby.open && lobby.total > 0 && <p className="nums mt-2.5 text-xs text-white/65">{lobby.free ? "Entrar es gratis. " : ""}Van {count(lobby.sold, "tarjeta")} de {num(lobby.total)}.</p>}
      <Sheet open={invite} onClose={() => setInvite(false)} title="Invita a alguien">
        <p className="mb-4 leading-relaxed text-white/80">Mientras más gente, mejor se pone la sala. Manda el enlace antes de que empiece.</p>
        <Share tone="dark" path={path} text={`Estoy en la sala del bingo ${room.title} en qori. Entra antes de que empiece:`} />
      </Sheet>
    </section>
  );
}
