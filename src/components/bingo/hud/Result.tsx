import { useEffect, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import Dialog from "../../ui/Dialog";
import Share from "../../ui/Share";
import Countdown from "../../Countdown";
import { copyText } from "../../../lib/links";
import { usd } from "../../../lib/format";
import { openByClosing, raffleHref, subscribeRaffles, type RaffleLite } from "../../../lib/rafflesStore";
import type { Room } from "../types";

/** How it ended: who won, your prize if it was you, and what comes next. */
export default function Result({ room, open, onClose, onReplay }: { room: Room; open: boolean; onClose: () => void; onReplay?: () => void }) {
  const [next, setNext] = useState<RaffleLite | null>(null), [copied, setCopied] = useState("");
  useEffect(() => subscribeRaffles((rs) => setNext(openByClosing(rs).find((r) => r.slug !== room.slug) ?? null)), [room.slug]);
  const { winners, win } = room, tie = winners.length > 1, won = !!win || winners.some((w) => w.userId && w.userId === room.meId);
  return (
    <Dialog open={open} onClose={onClose} title={won ? "Bingo, ganaste" : tie ? "Bingo, hubo empate" : "Bingo, tenemos ganador"}>
      {win && (
        <div className="mb-5 rounded-2xl bg-gold-100 p-5">
          <p className="text-sm font-semibold text-gold-800">Tu premio</p><p className="font-display text-4xl font-extrabold text-slate-900">{usd(Math.round(win.shareUsd * 100))}</p>
          {win.claimCodes.map((c) => <button key={c} type="button" onClick={async () => { if (await copyText(c)) { setCopied(c); setTimeout(() => setCopied(""), 1500); } }} className="mt-3 flex w-full items-center justify-between rounded-xl bg-white px-4 py-3 text-left"><code className="font-display text-lg font-extrabold tracking-wide text-slate-900">{c}</code><span className="text-sm font-bold text-emerald-800">{copied === c ? "Copiado" : "Copiar"}</span></button>)}
          <p className="mt-3 text-sm leading-relaxed text-slate-700">Entrega este código por Discord a <strong>@shoko_cc</strong> y a nadie más. También queda en <a href="/cuenta?tab=premios" className="font-bold underline">Mis premios</a>.</p>
        </div>
      )}
      <ul className="space-y-2">{winners.map((w, i) => (
        <li key={i} className="flex items-center gap-3.5 rounded-2xl bg-slate-50 p-3.5"><Avatar src={w.avatarUrl} name={w.nickname} size={48} />
          <div className="min-w-0 flex-1"><p className="truncate font-bold text-slate-900">{w.nickname}{w.userId && w.userId === room.meId && " (tú)"}</p>{w.message ? <p className="truncate text-sm text-slate-600">“{w.message}”</p> : <p className="text-sm text-slate-500">Jugó con {w.cards} {w.cards === 1 ? "tarjeta" : "tarjetas"}</p>}</div>
          <strong className="font-display text-xl font-extrabold text-emerald-800">{usd(Math.round(w.shareUsd * 100))}</strong></li>
      ))}</ul>
      {tie && <p className="mt-3 text-sm text-slate-600">Completaron su tarjeta con la misma bola, así que el premio se reparte en partes iguales.</p>}
      {room.mode === "demo" ? <div className="mt-6 grid gap-2.5"><p className="text-center text-sm text-slate-600">Esta partida era de demostración. Las de verdad se juegan igual.</p><a href="/sorteos" className="btn btn-primary">Ver sorteos abiertos</a><button type="button" onClick={onReplay} className="btn btn-line">Jugar otra demostración</button></div> : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2.5"><a href={`/verificar?slug=${room.slug}`} className="btn btn-dark"><Icon name="shield" className="h-4.5 w-4.5" /> Comprobar</a>{onReplay ? <button type="button" onClick={onReplay} className="btn btn-line"><Icon name="play" className="h-4 w-4" /> Repetición</button> : <button type="button" onClick={onClose} className="btn btn-line">Ver la sala</button>}</div>
          <div className="mt-5"><Share hint={false} path={`/sorteos/${room.slug}`} text={won ? `Gané el bingo ${room.title} en qori:` : `Así fue el bingo ${room.title} en qori:`} /></div>
          {next && !won && <a href={raffleHref(next)} className="mt-6 block rounded-2xl border border-slate-200 p-4 transition hover:border-slate-400"><p className="text-sm font-semibold text-slate-500">El próximo sorteo</p><p className="mb-3 font-bold text-slate-900">{next.title}</p>{next.closesAt && <Countdown to={next.closesAt} />}</a>}
        </>
      )}
    </Dialog>
  );
}
