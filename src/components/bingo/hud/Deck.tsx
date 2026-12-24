import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "../../Icon";
import { calmMotion } from "../../../lib/motion";
import { columnsOf } from "../types";
import { useUi } from "./ctx";
import { count } from "../../hall/kit";
import PlayCard from "./PlayCard";
import Sheet from "../../hall/Sheet";

const GAP = 10;

/** Every card at a glance: what each one is missing. Tap one to see it. */
function Pills({ at, go }: { at: number; go: (i: number) => void }) {
  const { game, stamps, room } = useUi(), over = room.status === "finished";
  return (
    <div className="flex h-[2.125rem] items-center gap-2 px-2.5">
      <span className="shrink-0 text-xs font-bold text-white/70">{over ? "Faltaron" : "Faltan"}</span>
      <div role="tablist" aria-label="Mis tarjetas" className="scrollbar-none -my-1 flex h-10 min-w-0 flex-1 items-center overflow-x-auto">
        {game.cards.map((x, i) => <button key={x.card.seq} type="button" role="tab" aria-selected={i === at} aria-label={`Tarjeta ${x.card.seq}, faltan ${x.missing.length}`} onClick={() => go(i)} className="hall-pill nums" data-hot={(!over && x.missing.length <= 3) || undefined} data-ask={(stamps.waiting !== null && columnsOf(x.card).some((col) => col.includes(stamps.waiting))) || undefined}><i>{x.missing.length}</i></button>)}
      </div>
      {stamps.streak > 1 && <span key={stamps.streak} className="hall-pop flex shrink-0 items-center gap-1 rounded-full bg-gold-400 px-2 py-0.5 text-xs font-extrabold text-slate-900"><Icon name="bolt" className="h-3 w-3" />Racha {stamps.streak}</span>}
    </div>
  );
}

/** Phones: one card at a time, swiped like pages. The best one comes first and is followed unless another was chosen. */
export function DeckPager() {
  const { game, fit, l } = useUi(), box = useRef<HTMLDivElement>(null), [at, setAt] = useState(0);
  // A tablet shows as many as fit, centred; a phone, one.
  const room = l.kind === "stack" ? l.w : fit.left, seen = Math.max(1, Math.min(game.cards.length, Math.floor((room - 20 + GAP) / (fit.cardW + GAP)))), edge = Math.max(8, (room - seen * fit.cardW - (seen - 1) * GAP) / 2);
  const chosen = useRef<number | null>(null), order = game.cards.map((x) => x.card.seq).join(), step = fit.cardW + GAP, moving = useRef(0);
  const go = (i: number, smooth = true) => box.current?.scrollTo({ left: i * step, behavior: smooth && !calmMotion() ? "smooth" : "instant" });
  // The order changed under the reader: stay on the card they were looking at.
  useLayoutEffect(() => { const i = chosen.current === null ? 0 : Math.max(0, game.cards.findIndex((x) => x.card.seq === chosen.current)); go(i, false); setAt(i); }, [order, step]);
  useEffect(() => () => window.clearTimeout(moving.current), []);
  const onScroll = () => {
    window.clearTimeout(moving.current);
    moving.current = window.setTimeout(() => { const i = Math.max(0, Math.min(game.cards.length - 1, Math.round((box.current?.scrollLeft ?? 0) / step))); chosen.current = i ? game.cards[i].card.seq : null; setAt(i); }, 90);
  };
  return (
    <div>
      {fit.pills && <Pills at={at} go={go} />}
      <div ref={box} onScroll={onScroll} className="hall-deck scrollbar-none" style={{ gap: GAP, paddingInline: edge, scrollPaddingInline: edge }}>
        {game.cards.map((x, i) => <div key={x.card.seq} className="shrink-0 snap-start"><PlayCard item={x} best={i === 0 && game.cards.length > 1} /></div>)}
      </div>
    </div>
  );
}

/** Big screens: several at once, all of them one scroll away. */
export function DeckList() {
  const { game, fit } = useUi(), box = useRef<HTMLDivElement>(null);
  const go = (i: number) => box.current?.children[i]?.scrollIntoView({ block: "nearest", behavior: calmMotion() ? "instant" : "smooth" });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {fit.pills && <Pills at={-1} go={go} />}
      <div ref={box} className="scrollbar-thin grid min-h-0 content-start gap-3 overflow-y-auto px-4 pb-4 pt-1" style={{ gridTemplateColumns: `repeat(${fit.cols}, ${fit.cardW}px)` }}>
        {game.cards.map((x, i) => <PlayCard key={x.card.seq} item={x} best={i === 0 && game.cards.length > 1} />)}
      </div>
    </div>
  );
}

/** All of them, to look at calmly: before the game starts, or once it's over. */
export function CardsSheet() {
  const { game, panel, open, room } = useUi(), n = game.cards.length;
  return (
    <Sheet open={panel === "cards"} onClose={() => open(null)} title={n === 1 ? "Mi tarjeta" : `Mis ${count(n, "tarjeta")}`} wide>
      {room.status === "lobby" && <p className="mb-4 leading-relaxed text-white/80">Gana la primera tarjeta que se llene. Cuando salga uno de tus números, tócalo para sellarlo; si no lo tocas, se marca solo. Mientras, puedes rodear los que esperas.</p>}
      <div className="flex flex-wrap justify-center gap-3">{game.cards.map((x) => <PlayCard key={x.card.seq} item={x} />)}</div>
    </Sheet>
  );
}
