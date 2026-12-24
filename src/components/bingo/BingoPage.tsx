import { useEffect, useMemo, useRef, useState } from "react";
import RaffleChat, { ChatView } from "../RaffleChat";
import { useMe } from "../ui/hooks";
import { api } from "../../lib/api";
import { arrived } from "../../lib/enter";
import type { ChatMessage } from "../../lib/useChat";
import { live } from "../../lib/live";
import { colsToCard, completionIndex, type BingoCols } from "../../lib/fair/bingo";
import BingoRoom from "./BingoRoom";
import { DEMO_LINES, DEMO_ME, DEMO_PRIZE, demoGame } from "./demo";
import type { Game, GamePlayer } from "./engine";
import { useLive } from "./useLive";
import { useTape } from "./useTape";
import type { BingoWinner, FloatingReaction } from "./types";

/** /bingo/:slug: the live game and, once over, its replay. */
export default function BingoPage({ slug }: { slug: string }) {
  const [replay, setReplay] = useState(false);
  useEffect(arrived, []);
  return replay ? <Replay slug={slug} onExit={() => setReplay(false)} /> : <Live slug={slug} onReplay={() => setReplay(true)} />;
}

const Loading = ({ text }: { text: string }) => <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f3efe2] text-lg font-semibold text-slate-700"><img src="/logo.png" alt="" width="64" height="64" className="h-16 w-16 animate-bounce" />{text}</div>;

function useReactions(slug: string): [FloatingReaction[], (emoji: string) => void] {
  const [list, setList] = useState<FloatingReaction[]>([]), id = useRef(1);
  useEffect(() => live().on((e) => { if ("t" in e && e.t === "react" && e.slug === slug) setList((l) => [...l.slice(-20), { id: id.current++, emoji: e.emoji, x: 12 + Math.random() * 76, userId: e.userId }]); }), [slug]);
  return [list, (emoji) => live().react(emoji)];
}

function Live({ slug, onReplay }: { slug: string; onReplay: () => void }) {
  const { room, state, late } = useLive(slug), [reactions, react] = useReactions(slug), back = `/sorteos/${slug}`;
  // Before the first ball everything happens on the raffle's own page. Give it a
  // few seconds, though: they may have come in at the very instant it started.
  useEffect(() => {
    if (state !== "waiting" && state !== "missing") return;
    const id = window.setTimeout(() => location.replace(back), state === "waiting" ? 8000 : 0);
    return () => window.clearTimeout(id);
  }, [state]);
  useEffect(() => { if (room) document.title = `${room.status === "finished" ? "Bingo" : "En vivo"}: ${room.title} | qori`; }, [room?.title, room?.status]);
  if (!room) return <Loading text={state === "loading" ? "Abriendo la sala" : "Un momento"} />;
  return <BingoRoom room={room} reactions={reactions} backHref={back} onReplay={room.status === "finished" ? onReplay : undefined} chat={(h) => <RaffleChat slug={slug} height={h} paid onReact={react} />}
    gate={late ? { title: "Este bingo ya terminó", text: "Mira quién ganó o vívelo de nuevo desde la primera bola.", go: "Ver el resultado", alt: { label: "Ver la repetición", run: onReplay } }
      : { title: "El bingo está en vivo", text: room.cards.length ? "Tus tarjetas se marcan solas. Sube el volumen: vamos a cantar cada bola." : "Pasa a verlo. Sube el volumen: vamos a cantar cada bola.", go: "Entrar a la sala" }} />;
}

interface Audit { raffle: { title: string; prizeUsd: number }; balls: number[]; players: GamePlayer[]; cards: { seq: number; ownerId: string; cols: BingoCols }[]; winners: { userId: string | null; nickname: string | null; avatarUrl: string | null; shareUsd?: number }[]; }
function Replay({ slug, onExit }: { slug: string; onExit: () => void }) {
  const [a, setA] = useState<Audit | null>(null), [failed, setFailed] = useState(false), me = useMe();
  useEffect(() => { void api<Audit>(`/raffles/${slug}/bingo/audit`).then((r) => (r.ok ? setA(r.data) : setFailed(true))); }, [slug]);
  useEffect(() => { if (failed) onExit(); }, [failed]);
  return a && me !== undefined ? <Tape slug={slug} a={a} meId={me?.id ?? null} /> : <Loading text="Cargando la repetición" />;
}
function Tape({ slug, a, meId }: { slug: string; a: Audit; meId: string | null }) {
  const game: Game = useMemo(() => ({ cards: a.cards, players: a.players, balls: a.balls, last: Math.min(...a.cards.map((c) => completionIndex(colsToCard(c.cols), a.balls))) }), [a]);
  const winners: BingoWinner[] = useMemo(() => a.winners.map((w) => ({ userId: w.userId, nickname: w.nickname ?? "Ganador", avatarUrl: w.avatarUrl, shareUsd: w.shareUsd ?? 0, cards: a.cards.filter((c) => c.ownerId === w.userId).length })), [a]);
  const room = useTape(game, { mode: "replay", slug, title: a.raffle.title, prizeUsd: a.raffle.prizeUsd, winners, meId, gapMs: 3600 });
  return <BingoRoom room={room} backHref={`/sorteos/${slug}`} chat={(h) => <RaffleChat slug={slug} height={h} paid />} onReplay={() => room.tape!.seek(0)} />;
}

/** /bingo-demo: an invented game, close to the end so it gets exciting fast. */
export function BingoDemo() {
  const [seed, setSeed] = useState(20260905);
  return <DemoGame key={seed} seed={seed} again={() => setSeed((s) => s * 7 + 11)} />;
}
function DemoGame({ seed, again }: { seed: number; again: () => void }) {
  const { game, winners } = useMemo(() => demoGame(seed), [seed]);
  const room = useTape(game, { mode: "demo", slug: "", title: "Bingo de demostración", prizeUsd: DEMO_PRIZE, winners, meId: DEMO_ME, gapMs: 7000, from: Math.max(1, game.last - 7) });
  const [messages, setMessages] = useState<ChatMessage[]>([]), [reactions, setReactions] = useState<FloatingReaction[]>([]), n = useRef(1);
  const say = (p: { userId: string; nickname: string; suertudo: boolean }, text: string) => setMessages((m) => [...m.slice(-60), { id: String(n.current++), userId: p.userId, nickname: p.nickname, avatarUrl: null, suertudo: p.suertudo, text, createdAt: new Date().toISOString() }]);
  const react = (emoji: string, userId: string) => setReactions((l) => [...l.slice(-20), { id: n.current++, emoji, x: 50, userId }]);
  useEffect(() => {
    const someone = () => game.players[Math.floor(Math.random() * (game.players.length - 1))], line = () => DEMO_LINES[Math.floor(Math.random() * DEMO_LINES.length)];
    for (let i = 0; i < 5; i++) say(someone(), line());
    const id = window.setInterval(() => { if (Math.random() < 0.7) say(someone(), line()); else react(["🎉", "🔥", "🍀", "👏"][Math.floor(Math.random() * 4)], someone().userId); }, 3200);
    return () => window.clearInterval(id);
  }, [game]);
  const me = { id: DEMO_ME, role: "USER" } as any;
  return <BingoRoom room={room} reactions={reactions} backHref="/" onReplay={again} chat={(h) => <ChatView messages={messages} ready closed={false} me={me} height={h} onReact={(e) => react(e, DEMO_ME)} send={async (t) => { say({ userId: DEMO_ME, nickname: "Tú", suertudo: false }, t); return null; }} />}
    gate={{ title: "Prueba el bingo", text: "Una partida inventada con las reglas de verdad: jugadores, tarjetas y voz. Te damos 8 tarjetas.", go: "Jugar" }} />;
}
