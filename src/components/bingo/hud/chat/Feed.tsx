import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "../../../Icon";
import Avatar from "../../../ui/Avatar";
import type { ChatMessage } from "../../../../lib/useChat";
import { localDate } from "../../../../lib/time";
import { feedOf, mentions, splitMentions, type FeedItem } from "../../feed";
import type { Moment } from "../../types";
import { useUi } from "../ctx";
import { Ball, count, nameTint } from "../kit";

const ICON: Record<Moment["kind"], string> = { start: "flag", ball: "live", near: "fire", lead: "trophy", mine: "star", note: "info", join: "users", bingo: "trophy" };
const LOOK: Record<Moment["kind"], string> = {
  start: "bg-white/8 text-white", ball: "", near: "bg-gold-400/15 text-gold-200", lead: "bg-white/8 text-white", mine: "bg-emerald-400/15 text-emerald-200",
  note: "text-white/75", join: "text-white/70", bingo: "bg-gold-400 text-slate-900",
};

/** Something that happened in the game, told among the messages. */
function Happened({ m }: { m: Moment }) {
  const { pick } = useUi(), who = m.kind !== "mine" && m.kind !== "join" ? m.userIds?.[0] : undefined;
  const body = <><Icon name={ICON[m.kind]} className="h-4 w-4 shrink-0" /><span className="min-w-0">{m.text}</span></>;
  const look = `flex w-full items-center gap-2 rounded-xl px-2.5 text-left text-[0.8125rem] font-semibold leading-snug ${m.kind === "bingo" ? "py-2.5 font-display text-base font-extrabold" : m.kind === "note" || m.kind === "join" ? "py-0.5" : "py-1.5"} ${LOOK[m.kind]}`;
  return who ? <button type="button" onClick={() => pick(who)} className={`${look} transition hover:brightness-110`}>{body}</button> : <p className={look}>{body}</p>;
}
/** Balls nobody talked over, in one line. */
function Came({ balls }: { balls: Moment[] }) {
  const one = balls.length === 1 ? balls[0] : null;
  return (
    <p className="flex flex-wrap items-center gap-1 px-2.5 py-0.5 text-xs font-medium text-white/65">
      <span className="mr-0.5">{one ? "Salió" : "Salieron"}</span>
      {balls.map((b) => <Ball key={b.id} n={b.ball!.number} size={22} />)}
      {one?.cards ? <span className="ml-0.5">en {count(one.cards, "tarjeta")}</span> : null}
    </p>
  );
}

function Said({ m, names }: { m: ChatMessage; names: string[] }) {
  const { chat, room, myName, pick, mention } = useUi(), mine = !!chat.me && m.userId === chat.me.id, toMe = !mine && mentions(m.text, myName);
  const admin = chat.me?.role === "ADMIN" && chat.remove, clock = room.mode === "live" && localDate(m.createdAt, { hour: "numeric", minute: "2-digit" });
  return (
    <div className={`flex gap-2 rounded-xl px-2 py-1.5 ${toMe ? "bg-gold-400/15 ring-1 ring-inset ring-gold-300/50" : mine ? "bg-emerald-400/10" : ""}`}>
      {m.userId ? <button type="button" onClick={() => pick(m.userId)} aria-label={`Ver a ${m.nickname}`} className="h-7 shrink-0 rounded-full"><Avatar src={m.avatarUrl} name={m.nickname} size={28} gold={m.suertudo} /></button> : <Avatar src={m.avatarUrl} name={m.nickname} size={28} />}
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-1.5 text-xs">
          {mine ? <span className="font-bold text-emerald-300">Tú</span> : <button type="button" onClick={() => mention(m.nickname)} title="Responderle" aria-label={`Responder a ${m.nickname}`} className={`truncate font-bold hover:underline ${nameTint(m.userId)}`}>{m.nickname}</button>}
          {clock && <time dateTime={m.createdAt} className="shrink-0 text-white/55">{clock}</time>}
          {toMe && <span className="shrink-0 font-semibold text-gold-300">te nombró</span>}
          {admin && <button type="button" onClick={() => chat.remove!(m.id)} aria-label={`Borrar el mensaje de ${m.nickname}`} className="hall-hit ml-auto shrink-0 text-white/55 hover:text-red-400"><Icon name="trash" className="h-3.5 w-3.5" /></button>}
        </p>
        <p className="break-words text-[0.9375rem] leading-snug text-white/95">{splitMentions(m.text, names).map((p, i) => (p.name ? <strong key={i} className={mentions(p.text, myName) ? "rounded bg-gold-400 px-0.5 font-bold text-slate-900" : "font-bold text-emerald-300"}>{p.text}</strong> : p.text))}</p>
      </div>
    </div>
  );
}
const Row = ({ item, names }: { item: FeedItem; names: string[] }) => item.type === "message" ? <Said m={item.message} names={names} /> : item.type === "balls" ? <Came balls={item.balls} /> : <Happened m={item.moment} />;

/** The conversation and the game, in one list that follows its end only while the reader is there. */
export default function Feed() {
  const { chat, room } = useUi(), items = useMemo(() => feedOf(chat.messages, room.moments), [chat.messages, room.moments]);
  const names = useMemo(() => [...new Set([...room.players.map((p) => p.nickname), ...chat.messages.map((m) => m.nickname)])], [room.players, chat.messages]);
  const box = useRef<HTMLDivElement>(null), atEnd = useRef(true), had = useRef(chat.messages.length), [unseen, setUnseen] = useState(0);
  const toEnd = () => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; };
  useLayoutEffect(() => {
    const grew = chat.messages.length - had.current;
    had.current = chat.messages.length;
    if (atEnd.current) toEnd(); else if (grew > 0) setUnseen((n) => n + grew);
  }, [items]);
  // The box itself changes size (the keyboard, a turn of the phone): the end stays the end.
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(() => { if (atEnd.current) toEnd(); }); ro.observe(el); return () => ro.disconnect(); }, []);
  const onScroll = () => { const el = box.current!; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48; if (atEnd.current && unseen) setUnseen(0); };
  return (
    <div className="relative min-h-0 flex-1">
      <div ref={box} onScroll={onScroll} role="log" aria-live="off" aria-label={chat.closed ? "Lo que se dijo" : "Chat en vivo"} tabIndex={0} className="scrollbar-thin h-full space-y-0.5 overflow-y-auto overscroll-contain px-1.5 py-2">
        {items.length === 0 && <p className="px-4 pt-8 text-center text-sm text-white/70">{!chat.ready ? "Cargando mensajes" : chat.closed ? "Nadie escribió esa noche." : "Nadie ha escrito todavía. Rompe el hielo."}</p>}
        {items.map((item) => <Row key={item.key} item={item} names={names} />)}
      </div>
      {unseen > 0 && <button type="button" onClick={() => { atEnd.current = true; setUnseen(0); toEnd(); }} className="hall-pop absolute bottom-2 left-1/2 flex min-h-9 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-gold-400 px-3.5 text-[0.8125rem] font-bold text-slate-900 shadow-lift"><Icon name="chevron-down" className="h-4 w-4" />{unseen === 1 ? "1 mensaje nuevo" : `${unseen} mensajes nuevos`}</button>}
    </div>
  );
}
