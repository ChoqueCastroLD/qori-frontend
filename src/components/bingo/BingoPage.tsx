import { useEffect, useMemo, useRef, useState } from "react";
import { useMe } from "../ui/hooks";
import { api } from "../../lib/api";
import { arrived } from "../../lib/enter";
import { useChat, type ChatMessage } from "../../lib/useChat";
import { live } from "../../lib/live";
import { colsToCard, completionIndex, type BingoCols } from "../../lib/fair/bingo";
import BingoRoom, { type Gate } from "./BingoRoom";
import { DEMO_LINES, DEMO_ME, DEMO_PRIZE, demoGame, demoVotes } from "./demo";
import { winningCard, type Game, type GamePlayer } from "./engine";
import { themeOf } from "../hall/theme";
import { preloadHall } from "./useHall";
import { useLive } from "./useLive";
import { useTape } from "./useTape";
import type { BingoWinner, HallChat, Reaction, Theme } from "./types";

preloadHall(); // while the game is being asked for

/** /bingo/:slug: the hall. Its lobby, the live game and, once over, its replay. */
export default function BingoPage({ slug }: { slug: string }) {
  const [replay, setReplay] = useState(false);
  useEffect(arrived, []);
  return replay ? <Replay slug={slug} onExit={() => setReplay(false)} /> : <Live slug={slug} onReplay={() => setReplay(true)} />;
}

const Loading = ({ text }: { text: string }) => <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-slate-950 text-lg font-semibold text-white/80"><img src="/logo.png" alt="" width="64" height="64" className="h-16 w-16 animate-bounce" />{text}</div>;

function useReactions(slug: string): Reaction[] {
  const [list, setList] = useState<Reaction[]>([]), id = useRef(1);
  useEffect(() => live().on((e) => { if ("t" in e && e.t === "react" && e.slug === slug) setList((l) => [...l.slice(-40), { id: id.current++, emoji: e.emoji, from: e.userId, to: e.to ?? null }]); }), [slug]);
  return list;
}

function Live({ slug, onReplay }: { slug: string; onReplay: () => void }) {
  const { room, state, late } = useLive(slug), reactions = useReactions(slug), back = `/sorteos/${slug}`;
  const talk = useChat(slug), me = useMe();
  // Cancelled at the last moment, or gone. ?ahora: the page it goes back to may
  // still have a copy from before, which would send them here again.
  useEffect(() => { if (state === "missing") location.replace(`${back}?ahora=1`); }, [state]);
  useEffect(() => { if (room) document.title = `${room.status === "finished" ? "Bingo" : room.status === "lobby" ? "Sala abierta" : "En vivo"}: ${room.title} | qori`; }, [room?.title, room?.status]);
  if (!room) return <Loading text={state === "loading" ? "Abriendo la sala" : "Un momento"} />;
  const chat: HallChat = { ...talk, me, react: me ? (emoji, to) => live().react(emoji, to) : undefined };
  const gate: Gate = late ? { title: "Este bingo ya terminó", text: "Mira quién ganó o vívelo de nuevo desde la primera bola.", go: "Ver el resultado", alt: { label: "Ver la repetición", run: onReplay } }
    : room.status === "lobby" ? { title: "La sala está abierta", text: room.cards.length ? "Busca tu asiento, saluda y espera la primera bola con todos." : "Mira quién va llegando y conversa mientras empieza.", go: "Entrar a la sala" }
      : { title: "El bingo está en vivo", text: room.cards.length ? "Tus tarjetas se marcan solas. Sube el volumen: vamos a cantar cada bola." : "Pasa a verlo. Sube el volumen: vamos a cantar cada bola.", go: "Entrar a la sala" };
  return <BingoRoom room={room} reactions={reactions} backHref={back} chat={chat} gate={gate} onReplay={room.status === "finished" ? onReplay : undefined} />;
}

interface Audit { raffle: { title: string; prizeUsd: number; intervalSec: number; startsAt?: string | null }; balls: number[]; players: GamePlayer[]; cards: { seq: number; ownerId: string; cols: BingoCols }[]; winners: { userId: string | null; nickname: string | null; avatarUrl: string | null; shareUsd?: number }[]; }
function Replay({ slug, onExit }: { slug: string; onExit: () => void }) {
  const [a, setA] = useState<Audit | null>(null), [failed, setFailed] = useState(false), me = useMe();
  useEffect(() => { void api<Audit>(`/raffles/${slug}/bingo/audit`).then((r) => (r.ok ? setA(r.data) : setFailed(true))); }, [slug]);
  useEffect(() => { if (failed) onExit(); }, [failed]);
  return a && me !== undefined ? <Tape slug={slug} a={a} me={me} /> : <Loading text="Cargando la repetición" />;
}
function Tape({ slug, a, me }: { slug: string; a: Audit; me: HallChat["me"] }) {
  const game: Game = useMemo(() => ({ cards: a.cards, players: a.players, balls: a.balls, last: Math.min(...a.cards.map((c) => completionIndex(colsToCard(c.cols), a.balls))) }), [a]);
  const winners: BingoWinner[] = useMemo(() => a.winners.map((w) => ({ userId: w.userId, nickname: w.nickname ?? "Ganador", avatarUrl: w.avatarUrl, shareUsd: w.shareUsd ?? 0, cards: a.cards.filter((c) => c.ownerId === w.userId).length, card: winningCard(game, w.userId) })), [a, game]);
  const startsAt = a.raffle.startsAt ? Date.parse(a.raffle.startsAt) : 0;
  const { room, playedAt } = useTape(game, { mode: "replay", slug, title: a.raffle.title, prizeUsd: a.raffle.prizeUsd, theme: themeOf(a.raffle.title, startsAt || null), winners, meId: me?.id ?? null, gapMs: 3600, played: { startsAt, intervalMs: a.raffle.intervalSec * 1000 } });
  const talk = useChat(slug), messages = useSaidBy(talk.messages, startsAt ? playedAt : null);
  return <BingoRoom room={room} backHref={`/sorteos/${slug}`} chat={{ ...talk, messages, closed: true, me }} onReplay={() => room.tape!.seek(0)} />;
}
/** A replay is lived again with its chat: each message shows up when it was said. */
function useSaidBy(all: ChatMessage[], playedAt: (() => number) | null): ChatMessage[] {
  const [n, setN] = useState(0), latest = useRef({ all, playedAt });
  latest.current = { all, playedAt };
  useEffect(() => {
    const look = () => { const { all, playedAt } = latest.current, t = playedAt ? new Date(playedAt()).toISOString() : "9"; let k = 0; while (k < all.length && all[k].createdAt <= t) k++; setN(k); };
    look();
    const id = window.setInterval(look, 250);
    return () => window.clearInterval(id);
  }, []);
  return useMemo(() => all.slice(0, n), [all, n]);
}

/** /bingo-demo: an invented game, close to the end so it gets exciting fast.
 * The address can ask for something else: ?desde=0 from the entrance, ?sala=30
 * with half a minute in the lobby, ?semilla=8 another game, ?tema=navidad. */
export function BingoDemo() {
  const q = useMemo(() => new URLSearchParams(location.search), []), [seed, setSeed] = useState(Number(q.get("semilla")) || 20260905);
  return <DemoGame key={seed} seed={seed} q={q} again={() => setSeed((s) => (s * 7 + 11) % 4294967296)} />;
}
function DemoGame({ seed, q, again }: { seed: number; q: URLSearchParams; again: () => void }) {
  const { game, winners } = useMemo(() => demoGame(seed), [seed]), votes = useMemo(() => demoVotes(seed), [seed]);
  const lobbyMs = Number(q.get("sala")) * 1000 || 0, from = lobbyMs ? 0 : Math.max(0, Math.min(game.last, q.has("desde") ? Number(q.get("desde")) || 0 : game.last - 7)), gapMs = 8000, opened = useMemo(() => Date.now(), [seed]);
  const { room, playedAt } = useTape(game, { mode: "demo", slug: "", title: "Bingo de demostración", prizeUsd: DEMO_PRIZE, theme: (q.get("tema") as Theme) || themeOf("", null), winners, meId: DEMO_ME, gapMs, from, lobbyMs, votes, played: { startsAt: opened + lobbyMs - (from + 1) * gapMs * (from ? 1 : 0), intervalMs: gapMs } });
  const [messages, setMessages] = useState<ChatMessage[]>([]), [reactions, setReactions] = useState<Reaction[]>([]), n = useRef(1);
  const say = (p: { userId: string; nickname: string; suertudo: boolean }, text: string) => setMessages((m) => [...m.slice(-60), { id: String(n.current++), userId: p.userId, nickname: p.nickname, avatarUrl: null, suertudo: p.suertudo, text, createdAt: new Date(playedAt()).toISOString() }]);
  const react = (emoji: string, from: string, to: string | null = null) => setReactions((l) => [...l.slice(-40), { id: n.current++, emoji, from, to }]);
  const on = !!room.tape?.playing;
  useEffect(() => {
    const someone = () => game.players[Math.floor(Math.random() * (game.players.length - 1))], line = () => DEMO_LINES[Math.floor(Math.random() * DEMO_LINES.length)];
    if (!on) return;
    if (n.current === 1) for (let i = 0; i < 4; i++) say(someone(), line());
    const id = window.setInterval(() => { const r = Math.random(); if (r < 0.6) say(someone(), line()); else react(["🎉", "🔥", "🍀", "👏"][Math.floor(Math.random() * 4)], someone().userId, r > 0.9 ? DEMO_ME : null); }, 2600);
    return () => window.clearInterval(id);
  }, [game, on]);
  const chat: HallChat = { messages, ready: true, closed: false, me: { id: DEMO_ME, role: "USER" }, react: (e, to) => react(e, DEMO_ME, to ?? null), send: async (t) => { say({ userId: DEMO_ME, nickname: "Tú", suertudo: false }, t); return null; } };
  return <BingoRoom room={room} reactions={reactions} backHref="/" onReplay={again} chat={chat} gate={{ title: "Prueba el bingo", text: "Una partida inventada con las reglas de verdad: jugadores, tarjetas y voz. Te damos 8 tarjetas.", go: "Jugar" }} />;
}
