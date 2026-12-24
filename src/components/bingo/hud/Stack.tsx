import { useState, type Ref } from "react";
import Icon from "../../Icon";
import LowerThird from "./Caption";
import { ChatSheet } from "./ChatPanel";
import { FloatChat } from "../../hall/chat/Float";
import Write, { Phrases, Reactions } from "../../hall/chat/Write";
import { useUi } from "./ctx";
import { DeckPager } from "./Deck";
import Finale from "./Finale";
import { ROUND } from "../../hall/kit";
import { SLOT } from "./fit";
import Lobby from "./Lobby";

/** The bar to talk from without leaving the cards: the chat's door, the field, and the reactions. */
function Dock({ unread, typing }: { unread: number; typing: boolean }) {
  const { chat, fit, talk } = useUi(), on = !!chat.me && !chat.closed;
  // Tall phones always have a row of phrases; the smile swaps it for the reactions. Short ones open it over the cards.
  const [row, setRow] = useState<"say" | "throw" | null>(null), shown = row ?? (fit.quick || typing ? "say" : null);
  return (
    <div className="relative px-2.5 pb-1.5 pt-1">
      {on && shown && <div className={fit.quick || typing ? "pb-1.5" : "hall-panel absolute inset-x-2 bottom-full mb-1 rounded-2xl p-1.5"}>{shown === "say" ? <Phrases /> : <Reactions className="h-9" />}</div>}
      <div className="flex items-end gap-1.5">
        <button type="button" onClick={() => talk(true)} aria-label={`Abrir el chat${unread ? `: ${unread} sin leer` : ""}`} className={`${ROUND} relative`}><Icon name="chat" className="h-5 w-5" />{unread > 0 && <span className="nums absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[0.6875rem] font-extrabold text-white">{unread > 99 ? "99+" : unread}</span>}</button>
        {chat.closed ? <button type="button" onClick={() => talk(true)} className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-white/20 bg-white/10 px-4 text-left text-[0.9375rem] text-white/85"><span className="truncate">Lee lo que se dijo esa noche</span></button> : <Write />}
        {on && chat.react && <button type="button" onClick={() => setRow(shown === "throw" ? (fit.quick ? "say" : null) : "throw")} aria-pressed={shown === "throw"} aria-label="Reacciones" className={`${ROUND} aria-pressed:bg-gold-400 aria-pressed:text-slate-900`}><Icon name="smile" className="h-5 w-5" /></button>}
      </div>
    </div>
  );
}

/** A phone held upright: the show on top, then what's happening in words, my cards, and the bar to talk. */
export default function Stack({ solid, banner, unread, onSound }: { /** What really covers the hall, to be measured. */ solid: Ref<HTMLDivElement>; banner: boolean; unread: number; onSound: () => void }) {
  const { room, l, game, insets, talking, intro } = useUi(), typing = l.kb > 0, over = room.status === "finished", lobby = room.status === "lobby";
  const [mine, setMine] = useState(false); // at the end: my cards instead of the result
  const big = lobby ? <Lobby onSound={onSound} /> : over && banner && !mine ? <Finale /> : null;
  const cards = game.cards.length > 0 && !lobby && !big && !intro;
  // The whole chat leaves 150 px of show above it, keyboard or not.
  if (talking) return <div ref={solid} className="absolute inset-x-0 z-30" style={{ bottom: l.kb }}><ChatSheet height={Math.max(190, Math.min(Math.round(l.h * 0.6), l.h - l.kb - insets.top - (l.kb ? 110 : 150)))} /></div>;
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 z-20 flex flex-col" style={{ bottom: l.kb }}>
        {!intro && <FloatChat max={l.h >= 700 ? 3 : 2} aside={room.phase !== null && !typing} />}
        <div ref={solid} className="pointer-events-auto">
          {/* Its place is kept while the game is on: the hall frames the ball above it, and nothing jumps when the words change. */}
          {!typing && !big && !intro && room.status === "drawing" && <div className="flex flex-col justify-end px-2.5 pb-1.5" style={{ height: SLOT }}><LowerThird /></div>}
          {!typing && big && <div className="px-2.5 pb-1.5">{big}</div>}
          <div className="hall-shade-bottom pb-[env(safe-area-inset-bottom)]">
          {!typing && cards && <DeckPager />}
          {!typing && over && banner && game.cards.length > 0 && <p className="px-2.5 pb-1 text-center"><button type="button" onClick={() => setMine(!mine)} className="min-h-9 px-3 text-sm font-bold text-white underline decoration-white/40 underline-offset-4">{mine ? "Volver al resultado" : game.cards.length === 1 ? "Ver cómo quedó mi tarjeta" : "Ver cómo quedaron mis tarjetas"}</button></p>}
            <Dock unread={unread} typing={typing} />
          </div>
        </div>
      </div>
    </>
  );
}
