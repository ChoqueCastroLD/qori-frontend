import { useEffect } from "react";
import { arrived } from "../../lib/enter";
import { live } from "../../lib/live";
import { useChat } from "../../lib/useChat";
import type { Me } from "../../lib/api";
import { useReactions, useSaidBy } from "../hall/chat/useLiveChat";
import type { HallChat } from "../hall/types";
import { useMe } from "../ui/hooks";
import ShowRoom from "./ShowRoom";
import { preloadArena } from "./useArena";
import { useShow, useShowData, type ShowData } from "./useShow";

preloadArena(); // while the show is being asked for

/** /sorteos/:slug/show: a raffle being drawn, live for everybody at once and, from then on, as a replay. */
export default function ShowPage({ slug }: { slug: string }) {
  const { data, problem, retry } = useShowData(slug), me = useMe();
  useEffect(arrived, []);
  if (problem) return <Waiting><p className="max-w-sm text-white/80">{problem === "none" ? "Este sorteo todavía no tiene show." : "No se pudo cargar el show. Revisa tu conexión."}</p><div className="flex flex-wrap justify-center gap-2.5">{problem === "network" && <button type="button" onClick={retry} className="btn btn-gold">Reintentar</button>}<a href={`/sorteos/${slug}`} className="btn border border-white/25 text-white hover:bg-white/10">Volver al sorteo</a></div></Waiting>;
  return data ? <Show key={data.startsAt} d={data} me={me} /> : <Waiting><p className="text-lg font-semibold text-white/80">Preparando el escenario</p></Waiting>;
}
const Waiting = ({ children }: { children: React.ReactNode }) => <div className="flex h-[100dvh] flex-col items-center justify-center gap-5 bg-[#05050f] px-4 text-center"><img src="/logo.png" alt="" width="64" height="64" className="pixel h-16 w-16 animate-bounce" />{children}</div>;

function Show({ d, me }: { d: ShowData; me: Me | null | undefined }) {
  const room = useShow(d, me), { slug, title } = d.raffle, talk = useChat(slug), reactions = useReactions(slug);
  // Once the chat closes, a replay brings back that night's conversation, in its time.
  const messages = useSaidBy(talk.messages, room.mode === "replay" && talk.closed ? room.playedAt : null);
  useEffect(() => { document.title = `${room.mode === "live" && room.status !== "finished" ? "En vivo" : "Repetición"}: ${title} | qori`; }, [room.mode, room.status, title]);
  const chat: HallChat = { ...talk, messages, me, react: me && !talk.closed ? (emoji, to) => live().react(emoji, to) : undefined };
  return <ShowRoom room={room} chat={chat} reactions={reactions} meId={me?.id ?? null} backHref={`/sorteos/${slug}`} />;
}
