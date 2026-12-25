import { useDeferredValue, useMemo, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { loginHref } from "../../../lib/links";
import { num } from "../../../lib/format";
import { Reactions } from "../../hall/chat/Write";
import { count, isYou } from "../../hall/kit";
import Sheet from "../../hall/Sheet";
import { fatesOf, type Fate } from "../fates";
import { Chip } from "./Mine";
import { useUi } from "./ctx";
import { gameName } from "./words";

type Item = { head: string; n: number } | Fate;
/** Every ticket: who's in, then who fell, the latest first, round by round. */
function useEverybody(): Fate[] {
  const { room } = useUi(), n = room.participants.length;
  return useMemo(() => fatesOf(Array.from({ length: n }, (_, i) => i), { stages: room.stages, fallen: room.fallen, winners: room.winners, total: n }), [n, room.stages, room.fallen, room.winners.length]);
}

function Row({ f }: { f: Fate }) {
  const { room, arena, pick, point, meId } = useUi(), p = room.participants[f.index], me = !!meId && p.ownerId === meId, name = p.nickname || "Anónimo", off = f.state === "out";
  const show = () => arena?.highlight(f.index), hide = () => arena?.highlight(null);
  return (
    <li>
      <button type="button" onClick={() => (p.ownerId ? pick(p.ownerId) : point(f.index))} onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-1 text-left transition hover:bg-white/8 ${f.state === "won" ? "bg-gold-400/20" : me ? "bg-emerald-400/12" : ""}`}>
        <span className={`nums flex h-7 min-w-9 shrink-0 items-center justify-center rounded-full px-1.5 font-display text-sm font-extrabold ${f.state === "won" ? "bg-gold-400 text-slate-950" : off ? "bg-white/8 text-white/65" : me ? "bg-emerald-400 text-slate-950" : "bg-white/15 text-white"}`}><span className="sr-only">Ticket </span>{p.number}</span>
        <Avatar src={p.avatarUrl} name={name} size={28} gold={p.suertudo} className={off ? "opacity-60 grayscale" : ""} />
        <span className={`min-w-0 flex-1 truncate text-sm font-bold ${off ? "text-white/75" : "text-white"}`}>{name}{isYou(name, me) && <span className="font-semibold text-emerald-300"> (tú)</span>}</span>
        {f.state !== "in" && <span className={`nums shrink-0 text-xs font-bold ${f.state === "won" ? "text-gold-300" : "text-white/65"}`}>{f.state === "won" ? (room.winners.length > 1 ? `Puesto ${f.place}` : "Ganó") : `${f.place}.º`}</span>}
      </button>
    </li>
  );
}

/** The list of everybody, to look somebody up by name or by number. Fast with thousands: only what's in sight is drawn. */
export function Roster() {
  const { room } = useUi(), all = useEverybody(), [q, setQ] = useState(""), [more, setMore] = useState(60), ask = useDeferredValue(q.trim().toLowerCase()), ps = room.participants;
  const items = useMemo<Item[]>(() => {
    if (ask) return all.filter((f) => (/^\d+$/.test(ask) ? String(ps[f.index].number).startsWith(ask) : (ps[f.index].nickname ?? "anónimo").toLowerCase().includes(ask)));
    const list: Item[] = [], heads = new Map<string, { head: string; n: number }>();
    for (const f of all) {
      const head = f.state === "in" ? "En juego" : f.state === "won" ? (room.winners.length > 1 ? "Ganaron" : "Ganó") : `${room.stages[f.stage]?.isFinale ? "Final" : `Ronda ${f.stage + 1}`}: ${gameName(room.stages[f.stage])}`;
      let h = heads.get(head);
      if (!h) { h = { head, n: 0 }; heads.set(head, h); list.push(h); }
      h.n++; list.push(f);
    }
    return list;
  }, [all, ask]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <label className="relative mx-2 mb-1.5 block shrink-0"><span className="sr-only">Buscar por nombre o número de ticket</span><Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" /><input value={q} onChange={(e) => { setQ(e.target.value); setMore(60); }} placeholder="Nombre o número de ticket" enterKeyHint="search" className="hall-field" data-icon /></label>
      <ol className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-2">
        {items.slice(0, more).map((x) => ("head" in x ? <li key={x.head} className="nums sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#0a1a16] px-2 py-1.5 text-xs font-bold uppercase tracking-wider text-gold-300"><span className="truncate">{x.head}</span><span className="shrink-0 text-white/75">{num(x.n)}</span></li> : <Row key={x.index} f={x} />))}
        {!items.length && <li className="px-3 py-6 text-center text-sm text-white/70">Nadie con ese nombre ni ese número.</li>}
        {items.length > more && <li className="p-2 text-center"><button type="button" onClick={() => setMore(more + 200)} className="min-h-11 px-4 text-sm font-bold text-emerald-300 hover:underline">Ver más</button></li>}
      </ol>
    </div>
  );
}
export function PeopleSheet() {
  const { room, panel, shut } = useUi(), n = room.participants.length;
  return <Sheet open={panel === "people"} onClose={() => shut("people")} title={room.status === "playing" ? `Quedan ${num(room.left)} de ${num(n)}` : count(n, "ticket")}><div className="-mx-3 -my-2 flex h-[62dvh] flex-col">{panel === "people" && <Roster />}</div></Sheet>;
}

/** Somebody, up close: their tickets and how each is doing, what they wrote for the show, and two things to do about it. */
export function PersonCard({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const { room, chat, meId, mention, point } = useUi(), ps = room.participants, n = ps.length;
  const theirs = useMemo(() => (userId ? fatesOf(ps.flatMap((p, i) => (p.ownerId === userId ? [i] : [])), { stages: room.stages, fallen: room.fallen, winners: room.winners, total: n }) : []), [userId, ps, room.fallen, room.winners.length]);
  const p = theirs.length ? ps[theirs[0].index] : null, said = userId && !p ? chat.messages.findLast((m) => m.userId === userId) : null, name = p?.nickname ?? said?.nickname ?? (p ? "Anónimo" : ""), me = !!userId && userId === meId;
  const on = theirs.filter((f) => f.state !== "out").length, note = theirs.map((f) => ps[f.index].comment).find(Boolean), playing = room.status !== "finished";
  return (
    <Sheet open={!!userId && !!name} onClose={onClose} title={name} bare>
      <div className="flex items-center gap-4 pr-12">
        <Avatar src={p?.avatarUrl ?? said?.avatarUrl} name={name} size={64} gold={p?.suertudo} />
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-extrabold text-white">{name}</h2>
          <p className="text-sm font-semibold text-white/75">{me ? "Eres tú. " : ""}{!p ? "Mira sin ticket" : theirs[0].state === "won" ? "Ganó el sorteo" : `${count(theirs.length, "ticket")}${playing ? `, ${on ? `${on} en juego` : "ya en la tribuna"}` : ""}`}</p>
        </div>
      </div>
      {note && <p className="mt-4 rounded-2xl bg-white/6 px-4 py-3 text-[0.9375rem] leading-snug text-white/90"><span className="mb-0.5 block text-xs font-bold uppercase tracking-wider text-gold-300">Su mensaje para el show</span>“{note}”</p>}
      {p && <><p className="mb-2 mt-4 text-sm font-bold text-white">{theirs.length === 1 ? "Su ticket" : "Sus tickets"}<span className="ml-1.5 font-medium text-white/65">Toca uno para verlo en el escenario</span></p><div className="scrollbar-thin grid max-h-44 grid-cols-3 gap-2 overflow-y-auto p-0.5">{theirs.map((f) => <Chip key={f.index} f={f} big onTap={(i) => { onClose(); point(i); }} />)}</div></>}
      {!me && (chat.me ? !chat.closed && (
        <div className="mt-5">
          {chat.react && p && <><p className="mb-1 text-sm font-bold text-white">Dale ánimo</p><Reactions to={userId!} /></>}
          <button type="button" onClick={() => { onClose(); mention(name); }} className="btn btn-gold mt-4 w-full"><Icon name="chat" className="h-4.5 w-4.5" /> Mencionar a {name}</button>
        </div>
      ) : chat.me === null && !chat.closed && <a href={loginHref()} className="btn btn-gold mt-5 w-full">Entra para animar y escribirle</a>)}
    </Sheet>
  );
}
