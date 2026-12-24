import { useEffect, useState } from "react";
import Icon from "../Icon";
import Avatar from "../ui/Avatar";
import Share from "../ui/Share";
import Countdown from "../Countdown";
import { ConfettiCanvas } from "./Particles";
import { hashSeed, type Participant } from "./shared";
import type { Me } from "../../lib/api";
import { img } from "../../lib/img";
import { loginHref } from "../../lib/links";
import { openByClosing, raffleHref, subscribeRaffles, type RaffleLite } from "../../lib/rafflesStore";

/** Who won, what to do if it was you, and where to go next if it wasn't. */
export default function FinalScreen({ winners, participants, slug, title, me, onReplay, onReplayFinal }: { winners: number[]; participants: Participant[]; slug: string; title: string; me: Me | null | undefined; onReplay: () => void; onReplayFinal: () => void }) {
  const [next, setNext] = useState<RaffleLite | null>(null);
  useEffect(() => subscribeRaffles((rs) => setNext(openByClosing(rs).find((r) => r.slug !== slug) ?? null)), [slug]);
  const solo = winners.length === 1, first = participants[winners[0]], mine = winners.filter((i) => !!me && participants[i]?.ownerId === me.id), won = mine.length > 0;
  const who = (p?: Participant) => p?.nickname || "Anónimo";
  return (
    <div className="space-y-4">
      <section aria-label="Resultado" className="relative overflow-hidden rounded-3xl bg-slate-900 px-5 py-9 text-center text-white sm:px-10 sm:py-12">
        <ConfettiCanvas seed={hashSeed(777, winners[0] ?? 0)} />
        <div className="relative z-40">
          <h2 className="text-3xl font-extrabold sm:text-5xl">{won ? (mine.length > 1 ? "Ganaste varias veces" : "Ganaste") : solo ? "Tenemos ganador" : "Tenemos ganadores"}</h2>
          {solo ? (
            <div className="mt-7 flex flex-col items-center">
              <Avatar src={first?.avatarUrl} name={who(first)} size={132} className="ring-4 ring-gold-400 ring-offset-4 ring-offset-slate-900" />
              <p className="mt-5 font-display text-3xl font-extrabold">{first?.username ? <a href={`/u/${first.username}`} className="hover:underline">{who(first)}</a> : who(first)}</p>
              <p className="nums mt-1 text-lg font-semibold text-gold-300">Ticket #{first?.number}</p>
              {first?.comment?.trim() && <blockquote className="mt-4 max-w-md text-pretty text-white/75">“{first.comment.trim()}”</blockquote>}
            </div>
          ) : (
            <ol className="mx-auto mt-7 grid max-w-2xl gap-2.5 text-left sm:grid-cols-2">
              {winners.map((w, i) => { const p = participants[w]; return (
                <li key={w} className={`flex items-center gap-3 rounded-2xl p-3 ${i === 0 ? "bg-gold-400 text-slate-900 sm:col-span-2" : "bg-white/8"}`}>
                  <span className={`nums w-8 text-center font-display text-xl font-extrabold ${i === 0 ? "" : "text-white/55"}`}>{i + 1}.º</span>
                  <Avatar src={p?.avatarUrl} name={who(p)} size={i === 0 ? 52 : 40} />
                  <span className="min-w-0"><strong className="block truncate">{who(p)}</strong><span className={`nums text-sm ${i === 0 ? "text-slate-800" : "text-white/65"}`}>Ticket #{p?.number}</span></span>
                </li>
              ); })}
            </ol>
          )}
          {won && <div className="mx-auto mt-8 max-w-md"><p className="text-white/80">Tu código para cobrar ya está en tu cuenta. También te lo enviamos por correo.</p><a href="/cuenta?tab=premios" className="btn btn-lg btn-gold mt-4 w-full"><Icon name="trophy" className="h-5 w-5" /> Cobrar mi premio</a></div>}
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <a href={`/verificar?slug=${slug}`} className="btn bg-white text-slate-900 hover:bg-slate-100"><Icon name="shield" className="h-4.5 w-4.5" /> Comprobar el resultado</a>
            <button type="button" onClick={onReplayFinal} className="btn bg-white/10 hover:bg-white/20"><Icon name="refresh" className="h-4.5 w-4.5" /> Repetir la final</button>
            <button type="button" onClick={onReplay} className="btn bg-white/10 hover:bg-white/20"><Icon name="play" className="h-4 w-4" /> Ver todo de nuevo</button>
          </div>
          <div className="mt-7 flex justify-center"><Share tone="dark" hint={false} path={`/sorteos/${slug}`} text={won ? `Gané en qori: ${title}. Mira la repetición:` : `Así se sorteó ${title} en vivo en qori:`} /></div>
        </div>
      </section>
      {next && !won && (
        <a href={raffleHref(next)} className="card group grid items-center gap-5 p-4 transition hover:shadow-lift sm:grid-cols-[9rem_1fr_auto] sm:p-5">
          <img src={img(next.image, 320)} alt="" className="hidden h-24 w-36 rounded-xl object-cover sm:block" />
          <div><p className="text-sm font-semibold text-slate-500">El próximo sorteo</p><p className="font-display text-xl font-extrabold leading-tight text-slate-900 group-hover:underline">{next.title}</p><p className="mt-1 text-slate-600">{next.ticketPrice === 0 ? "Participar es gratis." : `Desde ${next.ticketPrice} lingotes.`}</p></div>
          <div className="space-y-3">{next.closesAt && <Countdown to={next.closesAt} />}<span className="btn btn-primary w-full">Participar</span></div>
        </a>
      )}
      {me === null && <p className="px-2 text-center text-slate-600">¿Quieres estar en el siguiente? <a href={loginHref("/registro", "/sorteos")} className="font-bold text-emerald-800 hover:underline">Crea tu cuenta gratis</a></p>}
    </div>
  );
}
