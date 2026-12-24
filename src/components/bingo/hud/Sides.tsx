import type { Ref } from "react";
import Icon from "../../Icon";
import LowerThird from "./Caption";
import { ChatColumn } from "./ChatPanel";
import { useUi } from "./ctx";
import { DeckList, DeckPager } from "./Deck";
import Finale from "./Finale";
import { count } from "../../hall/kit";
import Lobby from "./Lobby";
import TapeBar from "./TapeBar";

/** Wide screens: my cards on the left, the chat and the race on the right, and the show between them. */
export default function Sides({ left, right, solid, banner, onSound }: { left: Ref<HTMLElement>; right: Ref<HTMLElement>; solid: Ref<HTMLDivElement>; banner: boolean; onSound: () => void }) {
  const { room, l, fit, game, insets, stamps, intro } = useUi(), over = room.status === "finished", lobby = room.status === "lobby", cards = game.cards.length;
  const z = fit.zoom;
  const big = lobby ? <Lobby onSound={onSound} /> : over && banner ? <Finale /> : null;
  return (
    <>
      {cards > 0 && (
        <aside ref={left} aria-label="Mis tarjetas" className="hall-shade-left absolute bottom-0 left-0 z-20 flex flex-col pl-[env(safe-area-inset-left)]" style={{ top: insets.top, width: fit.left * z }}>
          {l.low ? <DeckPager /> : (
            <div className="flex min-h-0 flex-1 flex-col" style={{ zoom: z }}>
              <h2 className="flex h-9 shrink-0 items-center gap-2 px-4 font-sans text-sm font-bold tracking-normal text-white"><Icon name="ticket" className="h-4 w-4 text-gold-300" />{cards === 1 ? "Tu tarjeta" : `Tus ${cards} tarjetas`}{stamps.streak > 1 && cards <= fit.cols && <span className="ml-auto flex items-center gap-1 rounded-full bg-gold-400 px-2 py-0.5 text-xs font-extrabold text-slate-900"><Icon name="bolt" className="h-3 w-3" />Racha {stamps.streak}</span>}</h2>
              <DeckList />
            </div>
          )}
        </aside>
      )}
      <aside ref={right} aria-label="Chat y jugadores" className="absolute bottom-0 right-0 z-20 flex flex-col pr-[env(safe-area-inset-right)]" style={{ top: insets.top + (l.low ? 0 : 8), width: fit.right * z }}><div className="flex min-h-0 flex-1 flex-col" style={{ zoom: z }}><ChatColumn /></div></aside>
      <div className="pointer-events-none absolute bottom-0 z-20 flex flex-col items-center px-3" style={{ left: cards ? fit.left * z : 0, right: fit.right * z }}>
        {!l.low && !big && !intro && <div className="pointer-events-auto mb-2 w-full max-w-[30rem] empty:hidden" style={{ zoom: z }}><LowerThird /></div>}
        <div ref={solid} style={{ zoom: z }} className="pointer-events-auto flex w-full max-w-[30rem] flex-col gap-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {big}
          {/* Lying down there's so little height that the show has to be framed over this too. Always the same place, so the camera stays put. */}
          {l.low && !big && !intro && room.status === "drawing" && <div className="flex min-h-[4.75rem] flex-col justify-end"><LowerThird /></div>}
          {!cards && room.status === "drawing" && !l.low && <p className="mx-auto flex items-center gap-1.5 rounded-full bg-black/45 px-3.5 py-1.5 text-sm font-semibold text-white/85"><Icon name="eye" className="h-4 w-4" />Miras sin tarjeta. Entre {count(room.totalCards, "tarjeta")}, gana la primera que se llene.</p>}
          {room.tape && <TapeBar />}
        </div>
      </div>
    </>
  );
}
