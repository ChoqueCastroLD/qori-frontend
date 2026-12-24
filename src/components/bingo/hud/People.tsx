import { useMemo, useState } from "react";
import Icon from "../../Icon";
import Avatar from "../../ui/Avatar";
import { loginHref } from "../../../lib/links";
import { num } from "../../../lib/format";
import { LETTERS, type Participant } from "../types";
import { Reactions } from "./chat/Write";
import { useUi } from "./ctx";
import { count, ordinal, Tile } from "./kit";
import Sheet from "./Sheet";

const FULL = 25;
/** How far somebody is, in the words of the moment. */
function farText(p: Participant, me: boolean, status: string): string {
  const left = FULL - p.marks;
  if (status === "lobby") return "En la sala";
  if (!left) return "Tarjeta llena";
  return status === "finished" ? `${me ? "Te" : "Le"} ${left === 1 ? "faltó 1" : `faltaron ${left}`}` : `${me ? "Te" : "Le"} ${left === 1 ? "falta 1" : `faltan ${left}`}`;
}
export const placeText = (place: number | null, of: number): string => (place ? `Vas ${ordinal(place)} de ${num(of)}` : `${num(of)} jugando`);

/** Phones: the race in one chip at the edge of the show: how far the first one is, and where I stand. */
export function RaceChip() {
  const { room, game, open } = useUi(), top = room.players.slice(0, 3), first = top[0];
  if (room.status !== "drawing" || !room.balls.length || !first) return null;
  const left = FULL - first.marks, mine = first.userId === room.meId;
  return (
    <button type="button" onClick={() => open("players")} aria-label={`Quién va ganando: a ${mine ? "ti" : first.nickname} ${mine ? "te" : "le"} ${left === 1 ? "falta 1" : `faltan ${left}`}. ${placeText(game.place, room.players.length)}. Ver a todos`} className="pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-black/50 py-1 pl-1.5 pr-3 text-left">
      <span className="flex -space-x-2.5" aria-hidden="true">{top.map((p) => <Avatar key={p.userId} src={p.avatarUrl} name={p.nickname} size={28} className={p.userId === room.meId ? "z-10 ring-2 ring-emerald-400" : "ring-2 ring-slate-950"} />)}</span>
      <span className="nums text-xs font-bold leading-tight text-white">
        <span className={`block ${left <= 3 ? "text-gold-300" : ""}`}>{mine ? "Vas primero" : `Al 1.º le ${left === 1 ? "falta 1" : `faltan ${left}`}`}</span>
        <span className="block font-semibold text-white/80">{mine ? `Te ${left === 1 ? "falta 1" : `faltan ${left}`}` : placeText(game.place, room.players.length)}</span>
      </span>
    </button>
  );
}

function Row({ p, i }: { p: Participant; i: number }) {
  const { room, hall, pick } = useUi(), me = p.userId === room.meId, left = FULL - p.marks, racing = room.status !== "lobby";
  return (
    <li>
      <button type="button" onClick={() => pick(p.userId)} onMouseEnter={() => hall?.highlight(p.userId)} onMouseLeave={() => hall?.highlight(null)} onFocus={() => hall?.highlight(p.userId)} onBlur={() => hall?.highlight(null)}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2 py-1 text-left transition hover:bg-white/8 ${p.won ? "bg-gold-400/20" : me ? "bg-emerald-400/12" : ""}`}>
        {racing && <span className={`nums w-6 shrink-0 text-center text-sm font-extrabold ${i < 3 ? "text-gold-300" : "text-white/60"}`}>{i + 1}</span>}
        <Avatar src={p.avatarUrl} name={p.nickname} size={30} gold={p.suertudo} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-white">{p.nickname}{me && <span className="font-semibold text-emerald-300"> (tú)</span>}</span>
          {racing && <span className="mt-0.5 flex gap-0.5" aria-hidden="true">{LETTERS.map((L) => <Tile key={L} letter={L} size={13} dim={!p.bestLetters.includes(L)} />)}</span>}
        </span>
        <span className={`nums shrink-0 text-[0.8125rem] font-bold ${p.won || (racing && left <= 3) ? "text-gold-300" : "text-white/75"}`}>{p.won ? "Bingo" : farText(p, me, room.status)}</span>
      </button>
    </li>
  );
}

/** The race: who's closest. `brief` shows the podium only. */
export function Race({ brief }: { brief?: boolean }) {
  const { room, game } = useUi(), [q, setQ] = useState(""), [more, setMore] = useState(60), all = room.players;
  const found = useMemo(() => { const t = q.trim().toLowerCase(); return t ? all.map((p, i) => ({ p, i })).filter((x) => x.p.nickname.toLowerCase().includes(t)) : all.map((p, i) => ({ p, i })); }, [all, q]);
  if (brief) return <ol className="px-1.5">{all.slice(0, 3).map((p, i) => <Row key={p.userId} p={p} i={i} />)}{game.me && game.place! > 3 && <Row p={game.me} i={game.place! - 1} />}</ol>;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {all.length > 12 && <label className="relative mx-2 mb-1.5 block"><span className="sr-only">Buscar a alguien</span><Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar a alguien" className="hall-field pl-10" /></label>}
      <ol className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-2">
        {!q && game.me && game.place! > 5 && <Row p={game.me} i={game.place! - 1} />}
        {found.slice(0, more).map(({ p, i }) => <Row key={p.userId} p={p} i={i} />)}
        {!found.length && <li className="px-3 py-6 text-center text-sm text-white/70">Nadie con ese nombre.</li>}
        {found.length > more && <li className="p-2 text-center"><button type="button" onClick={() => setMore(more + 100)} className="min-h-11 px-4 text-sm font-bold text-emerald-300 hover:underline">Ver más</button></li>}
      </ol>
    </div>
  );
}
export function PlayersSheet() {
  const { room, game, panel, open } = useUi();
  return <Sheet open={panel === "players"} onClose={() => open(null)} title={room.status === "lobby" ? `${num(room.players.length)} en la sala` : placeText(game.place, room.players.length)}><div className="-mx-3 -my-2 flex h-[60dvh] flex-col"><Race /></div></Sheet>;
}

/** Somebody, up close: how they're doing, and two things to do about it. */
export function PersonCard({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const { room, chat, mention } = useUi(), at = userId ? room.players.findIndex((x) => x.userId === userId) : -1, p = at < 0 ? null : room.players[at];
  const said = userId && !p ? chat.messages.findLast((m) => m.userId === userId) : null, name = p?.nickname ?? said?.nickname ?? "", me = !!userId && userId === room.meId;
  return (
    <Sheet open={!!userId && !!name} onClose={onClose} title={name} bare>
      <div className="flex items-center gap-4 pr-12">
        <Avatar src={p?.avatarUrl ?? said?.avatarUrl} name={name} size={64} gold={p?.suertudo} />
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-extrabold text-white">{name}</h2>
          <p className="text-sm font-semibold text-white/75">{me ? "Eres tú" : p ? (room.status === "lobby" ? "Ya tomó asiento" : `Va ${ordinal(at + 1)} de ${num(room.players.length)}`) : "Mira sin tarjeta"}</p>
        </div>
      </div>
      {p && room.status !== "lobby" && (
        <dl className="mt-5 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 rounded-2xl bg-white/6 p-4 text-sm">
          <dt className="text-white/75">En su mejor tarjeta</dt><dd className={`nums text-right font-display text-lg font-extrabold ${FULL - p.marks <= 3 ? "text-gold-300" : "text-white"}`}>{p.won ? "Bingo" : farText(p, me, room.status)}</dd>
          <dt className="text-white/75">Letras completas</dt><dd className="flex justify-end gap-1" aria-label={p.bestLetters.length ? p.bestLetters.join(", ") : "Ninguna todavía"}>{LETTERS.map((L) => <Tile key={L} letter={L} size={22} dim={!p.bestLetters.includes(L)} />)}</dd>
          {p.cards !== null && <><dt className="text-white/75">Juega con</dt><dd className="text-right font-bold text-white">{count(p.cards, "tarjeta")}</dd></>}
        </dl>
      )}
      {!me && (chat.me ? !chat.closed && (
        <div className="mt-5">
          {chat.react && p && <><p className="mb-1 text-sm font-bold text-white">Dale ánimo</p><Reactions to={userId!} /></>}
          <button type="button" onClick={() => { onClose(); mention(name); }} className="btn btn-gold mt-4 w-full"><Icon name="chat" className="h-4.5 w-4.5" /> Mencionar a {name}</button>
        </div>
      ) : chat.me === null && !chat.closed && <a href={loginHref()} className="btn btn-gold mt-5 w-full">Entra para animar y escribirle</a>)}
    </Sheet>
  );
}
