import { useEffect, useMemo, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import Share from "../../ui/Share";
import Countdown from "../../Countdown";
import { copyText } from "../../../lib/links";
import { usd } from "../../../lib/format";
import { openByClosing, raffleHref, subscribeRaffles, type RaffleLite } from "../../../lib/rafflesStore";
import { useUi } from "./ctx";
import { myEnding, PhotoButton } from "./Finale";
import { count, isYou, Kicker } from "../../hall/kit";
import PlayCard from "./PlayCard";
import Sheet from "../../hall/Sheet";

const LINE = "btn border border-white/25 text-white hover:bg-white/10";

/** How it ended: who won and with which card, my prize if it was me, and what comes next. */
export default function Result() {
  const { room, game, panel, open, onReplay } = useUi(), on = panel === "result";
  const [next, setNext] = useState<RaffleLite | null>(null), [copied, setCopied] = useState("");
  useEffect(() => subscribeRaffles((rs) => setNext(openByClosing(rs).find((r) => r.slug !== room.slug) ?? null)), [room.slug]);
  const { winners, win } = room, tie = winners.length > 1, won = game.won, last = room.balls.at(-1) ?? null;
  const drawn = useMemo(() => new Set(room.balls), [room.balls.length]), kind = myEnding({ won, cards: room.cards.length, best: game.cards[0]?.missing ?? null });
  const prize = Math.round((win?.shareUsd ?? winners.find((w) => w.userId && w.userId === room.meId)?.shareUsd ?? 0) * 100);
  const copy = async (c: string) => { if (await copyText(c)) { setCopied(c); window.setTimeout(() => setCopied(""), 1500); } };
  return (
    <Sheet open={on} onClose={() => open(null)} title={won ? "Bingo, ganaste" : tie ? "Bingo, hubo empate" : "Bingo, tenemos ganador"} bare>
      <div className={won ? "hall-won -mx-5 -mt-5 mb-5 px-5 pb-5 pt-6" : "pr-12"}>
        <Kicker icon="trophy">{won ? "Bingo" : tie ? "Bingo, hubo empate" : "Bingo"}</Kicker>
        <h2 className="mt-1 text-3xl font-extrabold leading-tight text-white">{won ? (prize > 0 ? `Ganaste ${usd(prize)}` : "Ganaste") : tie ? "Se reparte el premio" : `Ganó ${winners[0]?.nickname ?? "alguien"}`}</h2>
        {won ? <p className="mt-1.5 leading-relaxed text-white/85">Llenaste tu tarjeta antes que nadie. Felicidades.</p> : kind && <p className="mt-1.5 leading-relaxed text-white/85">{kind}</p>}
        {win && win.claimCodes.length > 0 && (
          <div className="mt-4 rounded-2xl bg-black/35 p-3.5">
            <p className="text-sm font-bold text-gold-200">Tu código para cobrar</p>
            {win.claimCodes.map((c) => <button key={c} type="button" onClick={() => void copy(c)} className="mt-2 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-white px-4 text-left"><code className="font-display text-lg font-extrabold tracking-wide text-slate-900">{c}</code><span className="flex items-center gap-1 text-sm font-bold text-emerald-800"><Icon name={copied === c ? "check" : "copy"} className="h-4 w-4" />{copied === c ? "Copiado" : "Copiar"}</span></button>)}
            <p className="mt-2.5 text-sm leading-relaxed text-white/85">Entrega este código por Discord a <strong>@shoko_cc</strong> y a nadie más. También queda en <a href="/cuenta?tab=premios" className="font-bold text-gold-200 underline">Mis premios</a>.</p>
          </div>
        )}
      </div>
      <ul className="space-y-3">{winners.map((w, i) => (
        <li key={i} className="rounded-2xl bg-white/6 p-3">
          <div className="flex items-center gap-3"><Avatar src={w.avatarUrl} name={w.nickname} size={44} className="ring-2 ring-gold-300" />
            <div className="min-w-0 flex-1"><p className="truncate font-bold text-white">{w.nickname}{isYou(w.nickname, !!w.userId && w.userId === room.meId) && <span className="text-emerald-300"> (tú)</span>}</p><p className="truncate text-sm text-white/75">{w.message ? `“${w.message}”` : `Jugó con ${count(w.cards, "tarjeta")}`}</p></div>
            {w.shareUsd > 0 && <strong className="nums font-display text-2xl font-extrabold text-gold-300">{usd(Math.round(w.shareUsd * 100))}</strong>}</div>
          {w.card && <div className="mt-3 flex flex-col items-center"><PlayCard item={{ card: w.card, missing: [] }} lone={{ drawn, last }} />{last !== null && <p className="mt-2 text-sm text-white/75">La tarjeta que ganó. Se llenó con el <strong className="text-gold-300">{last}</strong>.</p>}</div>}
        </li>
      ))}</ul>
      {tie && <p className="mt-3 text-sm leading-relaxed text-white/75">Llenaron su tarjeta con la misma bola, así que el premio se reparte en partes iguales.</p>}
      <PhotoButton className={`btn mt-4 w-full ${won ? "btn-gold btn-lg" : "btn-gold"}`} />
      {room.mode === "demo" ? (
        <div className="mt-4 grid gap-2.5"><p className="text-center text-sm text-white/75">Esta partida era de demostración. Las de verdad se juegan igual.</p><a href="/sorteos" className="btn btn-primary">Ver sorteos abiertos</a><button type="button" onClick={onReplay} className={LINE}>Jugar otra demostración</button></div>
      ) : (
        <>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5"><a href={`/verificar?slug=${room.slug}`} className={LINE}><Icon name="shield" className="h-4.5 w-4.5" /> Comprobar</a>{onReplay ? <button type="button" onClick={() => { open(null); onReplay(); }} className={LINE}><Icon name="play" className="h-4 w-4" /> Repetición</button> : <button type="button" onClick={() => open(null)} className={LINE}>Ver la sala</button>}</div>
          <div className="mt-5"><Share tone="dark" hint={false} path={`/sorteos/${room.slug}`} text={won ? `Gané el bingo ${room.title} en qori:` : `Así fue el bingo ${room.title} en qori:`} /></div>
          {next && !won && <a href={raffleHref(next)} className="mt-5 block rounded-2xl border border-white/15 p-4 transition hover:border-white/40"><p className="text-sm font-semibold text-white/70">El próximo sorteo</p><p className="mb-3 font-bold text-white">{next.title}</p>{next.closesAt && <Countdown tone="dark" to={next.closesAt} />}</a>}
        </>
      )}
    </Sheet>
  );
}
