import { useEffect, useState } from "react";
import Countdown from "../../Countdown";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import Share from "../../ui/Share";
import { usd } from "../../../lib/format";
import { loginHref } from "../../../lib/links";
import { openByClosing, raffleHref, subscribeRaffles, type RaffleLite } from "../../../lib/rafflesStore";
import { count, isYou, Kicker, ordinal } from "../../hall/kit";
import Sheet from "../../hall/Sheet";
import { names } from "../facts";
import { useUi } from "./ctx";
import { PhotoButton, useEnding } from "./Finale";

const LINE = "btn border border-white/25 text-white hover:bg-white/10";

/** How it ended: who won and with which ticket, my prize if it was me, how close I was, how to check it and what comes next. */
export default function Result() {
  const { room, meId, panel, open, shut, pick, onReplay } = useUi(), on = panel === "result", { won, mine } = useEnding(), ps = room.participants, { winners } = room, many = winners.length > 1;
  const [next, setNext] = useState<RaffleLite | null>(null), cents = Math.round(room.prizeUsd * 100), demo = room.mode === "demo";
  useEffect(() => { if (!demo) return subscribeRaffles((rs) => setNext(openByClosing(rs).find((r) => r.slug !== room.slug) ?? null)); }, [room.slug, demo]);
  const title = won ? "Ganaste" : many ? "Ya hay ganadores" : `Ganó ${ps[winners[0]]?.nickname || "Anónimo"}`, again = (final?: boolean) => { open(null); room.again?.(final); };
  return (
    <Sheet open={on && winners.length > 0} onClose={() => shut("result")} title={title} bare>
      <div className={won ? "hall-won -mx-5 -mt-5 mb-5 px-5 pb-5 pt-6" : "mb-4 pr-12"}>
        <Kicker icon="trophy">Fin del sorteo</Kicker>
        <h2 className="mt-1 text-3xl font-extrabold leading-tight text-white">{won ? (cents > 0 && !many ? `Ganaste ${usd(cents)}` : "Ganaste") : many ? `Ganaron ${names(winners.map((w) => ps[w].nickname || "Anónimo"))}` : title}</h2>
        <p className="mt-1.5 leading-relaxed text-white/85">{won ? `${mine}. Felicidades.` : (mine ?? `${count(ps.length, "ticket")} en el escenario, ${count(room.stages.length, "ronda")} y ${many ? `${winners.length} ganadores` : "un ganador"}.`)}{!won && mine ? "." : ""}</p>
        {won && !demo && <div className="mt-4 rounded-2xl bg-black/35 p-3.5"><p className="text-sm leading-relaxed text-white/90">Tu código para cobrar ya está en tu cuenta y te lo mandamos por correo.</p><a href="/cuenta?tab=premios" className="btn btn-gold btn-lg mt-3 w-full"><Icon name="gift" className="h-5 w-5" /> Ver mi premio</a></div>}
      </div>
      <ol className="space-y-2">{winners.map((w, i) => { const p = ps[w], me = !!meId && p.ownerId === meId, name = p.nickname || "Anónimo"; return (
        <li key={w}>
          <button type="button" disabled={!p.ownerId} onClick={() => { open(null); pick(p.ownerId!); }} className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition enabled:hover:bg-white/10 ${i ? "bg-white/6" : "bg-gold-400/15 ring-1 ring-inset ring-gold-300/50"}`}>
            <span className={`nums w-8 shrink-0 text-center font-display text-lg font-extrabold ${i < 3 ? "text-gold-300" : "text-white/70"}`}>{ordinal(i + 1)}</span>
            <Avatar src={p.avatarUrl} name={name} size={44} className={i ? "" : "ring-2 ring-gold-300"} />
            <span className="min-w-0 flex-1"><span className="block truncate font-bold text-white">{name}{isYou(name, me) && <span className="text-emerald-300"> (tú)</span>}</span><span className="block truncate text-sm text-white/75">{p.comment ? `“${p.comment}”` : many ? `Ticket ${p.number}` : `Entre ${count(ps.length, "ticket")}`}</span></span>
            <span className="show-tk nums" data-s="won"><b>{p.number}</b></span>
          </button>
        </li>
      ); })}</ol>
      {cents > 0 && <p className="nums mt-3 flex items-baseline justify-between gap-3 rounded-2xl bg-white/6 px-4 py-3 text-sm font-semibold text-white/80">{many ? "Premios del sorteo" : "Premio"}<strong className="font-display text-2xl font-extrabold text-gold-300">{usd(cents)}</strong></p>}
      <PhotoButton className={`btn mt-4 w-full ${won ? "btn-gold btn-lg" : "btn-gold"}`} />
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <button type="button" onClick={() => again(true)} className={LINE}><Icon name="star" className="h-4 w-4" /> Ver la final</button>
        <button type="button" onClick={() => again()} className={LINE}><Icon name="refresh" className="h-4 w-4" /> Ver todo</button>
      </div>
      {demo ? (
        <div className="mt-4 grid gap-2.5"><p className="text-center text-sm text-white/75">Este sorteo era de demostración. Los de verdad se sortean igual.</p><a href="/sorteos" className="btn btn-primary">Ver sorteos abiertos</a><button type="button" onClick={onReplay} className={LINE}>Ver otra demostración</button></div>
      ) : (
        <>
          <a href={`/verificar?slug=${room.slug}`} className={`${LINE} mt-2.5 w-full`}><Icon name="shield" className="h-4.5 w-4.5" /> Comprobar el sorteo</a>
          <p className="mt-2 text-center text-xs leading-snug text-white/65">Todo salió de un número público que nadie controla. Puedes repetirlo en tu navegador.</p>
          <div className="mt-5"><Share tone="dark" hint={false} path={`/sorteos/${room.slug}`} text={won ? `Gané ${room.title} en qori:` : `Así se sorteó ${room.title} en qori:`} /></div>
          {next ? <a href={raffleHref(next)} className="mt-5 block rounded-2xl border border-white/15 p-4 transition hover:border-white/40"><p className="text-sm font-semibold text-white/70">El próximo sorteo</p><p className="mb-3 font-bold text-white">{next.title}</p>{next.closesAt && <Countdown tone="dark" to={next.closesAt} />}</a>
            : meId === null && <a href={loginHref("/registro")} className="btn btn-primary mt-5 w-full">Crea tu cuenta para el próximo</a>}
        </>
      )}
    </Sheet>
  );
}
