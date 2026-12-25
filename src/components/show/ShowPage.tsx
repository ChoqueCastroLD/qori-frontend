import { useEffect, useMemo, useRef, useState } from "react";
import { arrived, wayOut } from "../../lib/enter";
import { live } from "../../lib/live";
import { useChat, type ChatMessage } from "../../lib/useChat";
import type { Me } from "../../lib/api";
import { useReactions, useSaidBy } from "../hall/chat/useLiveChat";
import type { HallChat, Reaction } from "../hall/types";
import { useMe } from "../ui/hooks";
import { DEMO_ME, demoShow, SHOW_LINES } from "./demo";
import ShowRoom from "./ShowRoom";
import { preloadArena } from "./useArena";
import { useShow, useShowData, type ShowData } from "./useShow";

preloadArena(); // while the show is being asked for

/** /sorteos/:slug/show: a raffle being drawn, live for everybody at once and, from then on, as a replay. */
export default function ShowPage({ slug }: { slug: string }) {
  const { data, problem, retry } = useShowData(slug), me = useMe();
  useEffect(arrived, []);
  if (problem && !data) return <Waiting><p className="max-w-sm text-white/80">{problem === "none" ? "El show todavía se está preparando. Entras en cuanto esté listo." : "No pudimos cargar el show. Revisa tu conexión: seguimos intentando."}</p><div className="flex flex-wrap justify-center gap-2.5"><button type="button" onClick={retry} className="btn btn-gold">Reintentar</button><a href="/sorteos" className="btn border border-white/25 text-white hover:bg-white/10">Ver los sorteos</a></div></Waiting>;
  return data ? <Show key={data.startsAt} d={data} me={me} /> : <Waiting><p className="text-lg font-semibold text-white/80">Preparando el escenario</p></Waiting>;
}
const Waiting = ({ children }: { children: React.ReactNode }) => <div className="flex h-[100dvh] flex-col items-center justify-center gap-5 bg-[#05050f] px-4 text-center"><img src="/logo.png" alt="" width="64" height="64" className="pixel h-16 w-16 animate-bounce" />{children}</div>;

function Show({ d, me }: { d: ShowData; me: Me | null | undefined }) {
  const room = useShow(d, me), { slug, title } = d.raffle, talk = useChat(slug), reactions = useReactions(slug);
  // Once the chat closes, a replay brings back that night's conversation, in its time.
  const messages = useSaidBy(talk.messages, room.mode === "replay" && talk.closed ? room.playedAt : null);
  useEffect(() => { document.title = `${room.mode === "live" && room.status !== "finished" ? "En vivo" : "Repetición"}: ${title} | qori`; }, [room.mode, room.status, title]);
  const chat: HallChat = { ...talk, messages, me, react: me && !talk.closed ? (emoji, to) => live().react(emoji, to) : undefined };
  return <ShowRoom room={room} chat={chat} reactions={reactions} meId={me?.id ?? null} backHref={wayOut(slug, room.mode === "live" && room.status !== "finished")} />;
}

/** /sorteo-demo: an invented raffle anybody can live through. The address can ask for another one: ?semilla=8,
 * ?tickets=300, ?mios=0, ?ganadores=3, ?gano, ?desde=30 (seconds into the show). */
export function ShowDemo() {
  const q = useMemo(() => new URLSearchParams(location.search), []), [seed, setSeed] = useState(Number(q.get("semilla")) || 1 + (Date.now() % 997));
  useEffect(arrived, []);
  return <DemoShow key={seed} seed={seed} q={q} again={() => setSeed((s) => s + 1)} />;
}
const ME = { id: DEMO_ME, role: "USER" as const };
function DemoShow({ seed, q, again }: { seed: number; q: URLSearchParams; again: () => void }) {
  const d = useMemo(() => demoShow(seed, { tickets: Number(q.get("tickets")) || 60, mine: q.has("mios") ? Number(q.get("mios")) : 5, winners: Number(q.get("ganadores")) || 1, win: q.has("gano") || undefined }), [seed]);
  const room = useShow(d, ME, true), [messages, setMessages] = useState<ChatMessage[]>([]), [reactions, setReactions] = useState<Reaction[]>([]), n = useRef(1);
  useEffect(() => { if (q.has("desde")) room.tape?.seek(Number(q.get("desde")) * 1000); }, []);
  const say = (p: { ownerId?: string | null; nickname: string | null; suertudo?: boolean }, text: string) => setMessages((m) => [...m.slice(-60), { id: String(n.current++), userId: p.ownerId ?? null, nickname: p.nickname ?? "Anónimo", avatarUrl: null, suertudo: p.suertudo, text, createdAt: new Date(room.playedAt()).toISOString() }]);
  const react = (emoji: string, from: string, to: string | null = null) => setReactions((l) => [...l.slice(-40), { id: n.current++, emoji, from, to }]);
  const on = !!room.tape?.playing;
  useEffect(() => {
    const others = d.participants.filter((p) => p.ownerId !== DEMO_ME), someone = () => others[Math.floor(Math.random() * others.length)], line = () => SHOW_LINES[Math.floor(Math.random() * SHOW_LINES.length)];
    if (!on || !others.length) return;
    if (n.current === 1) for (let i = 0; i < 3; i++) say(someone(), line());
    const id = window.setInterval(() => { const r = Math.random(); if (r < 0.6) say(someone(), line()); else react(["🎉", "🔥", "🍀", "👏"][Math.floor(Math.random() * 4)], someone().ownerId!, r > 0.9 ? DEMO_ME : null); }, 2400);
    return () => window.clearInterval(id);
  }, [d, on]);
  const chat: HallChat = { messages, ready: true, closed: false, me: ME, react: (e, to) => react(e, DEMO_ME, to ?? null), send: async (t) => { say({ ownerId: DEMO_ME, nickname: "Tú" }, t); return null; } };
  return <ShowRoom room={room} chat={chat} reactions={reactions} meId={DEMO_ME} backHref="/" onReplay={again} />;
}
