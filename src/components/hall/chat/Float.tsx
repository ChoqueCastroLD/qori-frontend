import { useEffect, useMemo, useRef, useState } from "react";
import { nameTint } from "../kit";
import { useTalk } from "./ctx";
import { feedOf, type FeedItem } from "./story";
import { useBubbles } from "./useBubbles";

const SHOWN_MS = 9000;
interface Line { key: string; userId?: string | null; who?: string; tint?: string; text: string; loud?: boolean; }
const lineOf = (i: FeedItem): Line | null => i.type === "message" ? { key: i.key, userId: i.message.userId, who: i.message.nickname, tint: nameTint(i.message.userId), text: i.message.text }
  : i.type === "moment" && i.moment.kind !== "join" && i.moment.kind !== "start" ? { key: i.key, text: i.moment.text, loud: true } : null;

/** The last things said, for a while each: what a live stream shows over the picture. */
function useLines(max: number): Line[] {
  const { chat, moments, hushed } = useTalk(), [list, setList] = useState<Line[]>([]), seen = useRef<Set<string> | null>(null), timers = useRef(new Set<number>());
  const all = useMemo(() => feedOf(chat.messages, hushed ? [] : moments).map(lineOf).filter((x): x is Line => !!x), [chat.messages, hushed || moments]);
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

/** Phones: the chat floats over the lower part of the show. A tap opens it whole.
 * With something on stage that mustn't be covered nothing goes over it, except
 * what I just said: one line at the foot of the show, or it would look like it
 * wasn't sent. */
export function FloatChat({ max, aside }: { max: number; /** Something on stage mustn't be covered. */ aside: boolean }) {
  const { talk, chat } = useTalk(), lines = useLines(max), mine = aside && chat.me ? [...lines].reverse().find((l) => l.userId === chat.me!.id) : undefined;
  const line = (l: Line) => <p key={l.key} onClick={() => talk(true)} className={`hall-float pointer-events-auto ${l.loud ? "text-gold-200" : "text-white"}`}>{l.who && <b className={l.tint}>{l.who} </b>}{l.text}</p>;
  return (
    <div aria-hidden="true" className="pointer-events-none relative px-2.5 pb-1.5">
      <div className={`flex flex-col items-start gap-1 transition-opacity duration-300 ${aside ? "invisible opacity-0" : ""}`}>{lines.map(line)}</div>
      {mine && <div className="absolute bottom-1.5 left-2.5 max-w-[70%] [&>p]:truncate">{line(mine)}</div>}
    </div>
  );
}

/** What somebody just said, over their head in the hall. */
function Bubble({ userId, text }: { userId: string; text: string }) {
  const { scene } = useTalk(), el = useRef<HTMLDivElement>(null);
  useEffect(() => (scene && el.current ? scene.follow(userId, el.current) : undefined), [scene, userId]);
  return <div ref={el} className="pointer-events-none invisible absolute left-0 top-0 z-10 will-change-transform"><p className="hall-bubble">{text}</p></div>;
}
export function Bubbles() {
  const { chat, scene, seated, bubbles, meId } = useTalk(), list = useBubbles(chat.messages, bubbles, (id) => seated(id) || id === meId);
  return scene ? <div aria-hidden="true">{list.map((b) => <Bubble key={b.id} userId={b.userId} text={b.text} />)}</div> : null;
}
