import { useEffect, useState } from "react";
import Icon from "../../../Icon";
import { num } from "../../../../lib/format";
import { useUi } from "../ctx";
import { ordinal } from "../kit";
import { placeText, Race } from "../People";
import Feed from "./Feed";
import Write, { Phrases, Reactions } from "./Write";

/** Phrases, reactions and the field: everything one talks with. */
export function Talk({ hint }: { hint?: boolean }) {
  const { chat, l } = useUi(), on = !!chat.me && !chat.closed;
  return (
    <div className="space-y-1.5 px-2 pb-2 pt-1.5">
      {/* With the keyboard up, or on a phone on its side, every line counts: the messages come first. */}
      {on && (l.low ? <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto"><Reactions className="shrink-0 !overflow-visible" /><Phrases className="shrink-0 !overflow-visible" /></div> : <><Phrases />{!l.kb && <Reactions />}</>)}
      <Write hint={hint} />
    </div>
  );
}

/** Phones: the whole chat, over the cards. The show stays in sight above it. */
export function ChatSheet({ height }: { height: number }) {
  const { chat, room, talk, open } = useUi();
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === "Escape") talk(false); }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);
  return (
    <section role="dialog" aria-label={chat.closed ? "Lo que se dijo" : "Chat en vivo"} className="hall-panel hall-rise flex flex-col rounded-t-3xl" style={{ height }}>
      <header className="flex shrink-0 items-center gap-2 py-1 pl-4 pr-1.5">
        {chat.closed ? <Icon name="chat" className="h-4 w-4 text-white/70" /> : <span className="live-dot text-emerald-400" />}
        <h2 className="flex-1 font-sans text-[0.9375rem] font-bold tracking-normal text-white">{chat.closed ? "Lo que se dijo esa noche" : "Chat en vivo"}</h2>
        <button type="button" onClick={() => open("players")} className="nums flex h-9 items-center gap-1.5 rounded-full bg-white/8 px-3 text-xs font-bold text-white hover:bg-white/15"><Icon name="users" className="h-3.5 w-3.5" />{num(room.players.length)}<span className="sr-only">en la sala. Ver quiénes</span></button>
        <button type="button" onClick={() => talk(false)} aria-label="Cerrar el chat y volver a mis tarjetas" className="flex h-11 w-11 items-center justify-center rounded-full text-white/85 hover:bg-white/10"><Icon name="chevron-down" className="h-5 w-5" /></button>
      </header>
      <Feed />
      <div className="shrink-0 border-t border-white/10 pb-[env(safe-area-inset-bottom)]"><Talk hint={height > 320} /></div>
    </section>
  );
}

/** Big screens: the race and the chat, always open at the side. */
export function ChatColumn() {
  const { chat, room, game, l } = useUi(), [tab, setTab] = useState<"chat" | "players">("chat"), racing = room.status !== "lobby";
  return (
    <div className="hall-panel flex min-h-0 flex-1 flex-col rounded-tl-3xl">
      <div role="tablist" className="flex shrink-0 gap-1 p-1.5">
        {([["chat", l.low ? "Chat" : chat.closed ? "Lo que se dijo" : "Chat en vivo"], ["players", !racing ? `${num(room.players.length)} en la sala` : l.low && game.place ? `Vas ${ordinal(game.place)}` : placeText(game.place, room.players.length)]] as const).map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="nums min-h-10 flex-1 truncate rounded-full px-3 text-sm font-bold text-white/75 transition hover:text-white aria-selected:bg-white/12 aria-selected:text-white">{label}</button>)}
      </div>
      {tab === "players" ? <Race /> : (
        <>
          {racing && !l.low && room.balls.length > 0 && <div className="shrink-0 border-b border-white/10 pb-1.5"><Race brief /></div>}
          <Feed />
          <div className="shrink-0 border-t border-white/10"><Talk hint={!l.low} /></div>
        </>
      )}
    </div>
  );
}
