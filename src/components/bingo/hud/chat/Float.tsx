import { useEffect, useMemo, useRef, useState } from "react";
import { feedOf, type FeedItem } from "../../feed";
import { useBubbles } from "../../useBubbles";
import { useUi } from "../ctx";
import { nameTint } from "../kit";

const SHOWN_MS = 9000;
interface Line { key: string; who?: string; tint?: string; text: string; loud?: boolean; }
const lineOf = (i: FeedItem): Line | null => i.type === "message" ? { key: i.key, who: i.message.nickname, tint: nameTint(i.message.userId), text: i.message.text }
  : i.type === "moment" && i.moment.kind !== "join" && i.moment.kind !== "start" ? { key: i.key, text: i.moment.text, loud: true } : null;

/** The last things said, for a while each: what a live stream shows over the picture. */
function useLines(max: number): Line[] {
  const { chat, room } = useUi(), [list, setList] = useState<Line[]>([]), seen = useRef<Set<string> | null>(null), timers = useRef(new Set<number>());
  const all = useMemo(() => feedOf(chat.messages, room.moments).map(lineOf).filter((x): x is Line => !!x), [chat.messages, room.moments]);
  useEffect(() => {
    const was = seen.current;
    seen.current = new Set(all.map((l) => l.key));
    // On coming in, the last two things said: the chat is alive.
    const fresh = (was ? all.filter((l) => !was.has(l.key)) : all.filter((l) => l.who).slice(-2)).slice(-max);
    if (!fresh.length) return;
    setList((l) => [...l, ...fresh].slice(-max));
    const id = window.setTimeout(() => { timers.current.delete(id); setList((l) => l.filter((x) => !fresh.includes(x))); }, SHOWN_MS);
    timers.current.add(id);
  }, [all]);
  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);
  return list;
}

/** Phones: the chat floats over the lower part of the show. A tap opens it whole. */
export function FloatChat({ max }: { max: number }) {
  const { talk } = useUi(), lines = useLines(max);
  return (
    <div aria-hidden="true" className="pointer-events-none flex flex-col items-start gap-1 px-2.5 pb-1.5">
      {lines.map((l) => <p key={l.key} onClick={() => talk(true)} className={`hall-float pointer-events-auto ${l.loud ? "text-gold-200" : "text-white"}`}>{l.who && <b className={l.tint}>{l.who} </b>}{l.text}</p>)}
    </div>
  );
}

/** What somebody just said, over their head in the hall. */
function Bubble({ userId, text }: { userId: string; text: string }) {
  const { hall } = useUi(), el = useRef<HTMLDivElement>(null), words = useRef<HTMLParagraphElement>(null);
  useEffect(() => (hall && el.current ? hall.follow(userId, el.current) : undefined), [hall, userId]);
  // The hall moves it every frame; a few times a second is enough to keep its words inside the screen.
  useEffect(() => {
    const fit = () => { const a = el.current, p = words.current; if (!a || !p) return; const x = a.getBoundingClientRect().left, half = p.offsetWidth / 2 + 6; p.style.setProperty("--dx", `${Math.round(Math.max(half - x, Math.min(0, window.innerWidth - half - x)))}px`); };
    fit();
    const id = window.setInterval(fit, 300);
    return () => window.clearInterval(id);
  }, []);
  return <div ref={el} className="pointer-events-none invisible absolute left-0 top-0 z-10 will-change-transform"><p ref={words} className="hall-bubble">{text}</p></div>;
}
export function Bubbles() {
  const { chat, room, fit, hall } = useUi(), seated = useMemo(() => new Set(room.players.map((p) => p.userId)), [room.players]);
  const list = useBubbles(chat.messages, fit.bubbles, (id) => seated.has(id) || id === room.meId);
  return hall ? <div aria-hidden="true">{list.map((b) => <Bubble key={b.id} userId={b.userId} text={b.text} />)}</div> : null;
}
