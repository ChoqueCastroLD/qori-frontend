import { useEffect } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { num } from "../../../lib/format";
import Feed from "../../hall/chat/Feed";
import { TalkBar } from "../../hall/chat/Write";
import type { Moment } from "../../hall/types";
import { names, type Fact } from "../facts";
import { useUi } from "./ctx";

/** The narrator, about the tickets that fell one after another while nobody was talking: one line, with their faces. */
export function Falls({ list }: { list: Moment[] }) {
  const { room, open } = useUi(), ps = room.participants, tickets = (list as Fact[]).flatMap((f) => f.tickets ?? []), n = tickets.length;
  const who = (i: number) => ps[i]?.nickname || "Anónimo", faces = [...new Map(tickets.map((i) => [ps[i]?.ownerId ?? `t${i}`, ps[i]])).values()].slice(-4);
  return (
    <button type="button" onClick={() => open("people")} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1 text-left text-xs font-medium leading-snug text-white/75 transition hover:bg-white/8">
      <span aria-hidden="true" className="flex shrink-0 -space-x-1.5">{faces.map((p, i) => <Avatar key={i} src={p?.avatarUrl} name={p?.nickname} size={20} className="opacity-80 ring-1 ring-slate-950 grayscale" />)}</span>
      <span className="min-w-0">{n === 1 ? list[0].text : `Cayeron ${num(n)} tickets: ${names(tickets.map(who))}`}</span>
    </button>
  );
}

/** How many are here: live, who's watching; later, who took part. */
function Crowd() {
  const { room, open } = useUi(), live = room.mode === "live" && room.viewers > 0;
  return <button type="button" onClick={() => open("people")} className="nums hall-hit flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3 text-xs font-bold text-white hover:bg-white/15"><Icon name={live ? "eye" : "users"} className="h-3.5 w-3.5" />{num(live ? room.viewers : room.participants.length)}<span className="sr-only">{live ? "viendo" : "tickets"}. Ver a todos</span></button>;
}

/** Phones: the whole chat, over my tickets. The show stays in sight above it. */
export function ChatSheet({ height }: { height: number }) {
  const { chat, talk, l } = useUi();
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === "Escape") talk(false); }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);
  return (
    <section role="dialog" aria-label={chat.closed ? "Lo que se dijo" : "Chat en vivo"} className="hall-panel hall-rise mx-auto flex max-w-xl flex-col rounded-t-3xl" style={{ height }}>
      <header className="flex shrink-0 items-center gap-2 py-1 pl-4 pr-1.5">
        {chat.closed ? <Icon name="chat" className="h-4 w-4 text-white/70" /> : <span className="live-dot text-emerald-400" />}
        <h2 className="flex-1 font-sans text-[0.9375rem] font-bold tracking-normal text-white">{chat.closed ? "Lo que se dijo esa noche" : "Chat en vivo"}</h2>
        <Crowd />
        <button type="button" onClick={() => talk(false)} aria-label="Cerrar el chat y volver al show" className="flex h-11 w-11 items-center justify-center rounded-full text-white/85 hover:bg-white/10"><Icon name="chevron-down" className="h-5 w-5" /></button>
      </header>
      <Feed />
      <div className="shrink-0 border-t border-white/10 pb-[env(safe-area-inset-bottom)]"><TalkBar hint={height > 320} low={l.low} typing={!!l.kb} /></div>
    </section>
  );
}

/** Big screens: the chat, always open at the side. */
export function ChatColumn() {
  const { chat, l } = useUi();
  return (
    <div className="hall-panel flex min-h-0 flex-1 flex-col rounded-tl-3xl">
      <header className="flex h-12 shrink-0 items-center gap-2 pl-4 pr-2">
        {chat.closed ? <Icon name="chat" className="h-4 w-4 text-white/70" /> : <span className="live-dot text-emerald-400" />}
        <h2 className="flex-1 truncate font-sans text-[0.9375rem] font-bold tracking-normal text-white">{chat.closed ? "Lo que se dijo" : "Chat en vivo"}</h2>
        {l.low ? null : <Crowd />}
      </header>
      <Feed />
      <div className="shrink-0 border-t border-white/10"><TalkBar hint={!l.low} low={l.low} typing={!!l.kb} /></div>
    </div>
  );
}
