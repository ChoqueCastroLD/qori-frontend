import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Talk, type TalkUi } from "../hall/chat/ctx";
import { useEars, useUnread } from "../hall/chat/ears";
import { mentionOf } from "../hall/chat/story";
import { Bubbles } from "../hall/chat/Float";
import Door, { type Gate } from "../hall/Door";
import { usePrefs } from "../hall/prefs";
import { hush, playSfx, unlock } from "../hall/sound/desk";
import { useCover, useLayout } from "../hall/useLayout";
import { useWakeLock } from "../ui/hooks";
import { BallBoard, Came } from "./hud/Balls";
import { Announcer } from "./hud/Caption";
import { Ui, type HallUi, type Panel } from "./hud/ctx";
import { CardsSheet } from "./hud/Deck";
import { useFinale } from "./hud/Finale";
import { fitOf } from "./hud/fit";
import FlatStage from "./hud/FlatStage";
import Options from "./hud/Options";
import { PersonCard, PlayersSheet } from "./hud/People";
import Result from "./hud/Result";
import Sides from "./hud/Sides";
import Stack from "./hud/Stack";
import { Steps } from "./hud/Steps";
import TitleCard, { useEntrance } from "./hud/TitleCard";
import TopBar from "./hud/TopBar";
import { useGame } from "./hud/useGame";
import { phrasesFor } from "./phrases";
import type { HallChat, Moment, Reaction, Room } from "./types";
import { useHall } from "./useHall";
import { useStamps } from "./useStamps";
import { primeLetters } from "./voice";

export type { Gate };
const NONE: Reaction[] = [], ASKS = { stamp: true, guess: true };
/** The server takes 30 reactions every 10 seconds from each person. */
const THROWS = 30, EVERY_MS = 10_000;

/**
 * The bingo hall: the 3D show and everything drawn over it. It doesn't know
 * whether the game is live, a replay or the demo: it just shows a Room.
 */
export default function BingoRoom({ room, chat, reactions = NONE, gate, onReplay, backHref }: { room: Room; chat: HallChat; reactions?: Reaction[]; gate?: Gate; onReplay?: () => void; backHref: string }) {
  const l = useLayout(), [prefs, setPrefs] = usePrefs(ASKS), over = room.status === "finished";
  const [entered, setEntered] = useState(!gate), [sound, setSound] = useState(!gate), [scrub, setScrub] = useState(false);
  const [panel, open] = useState<Panel | null>(null), [talking, talk] = useState(false), [person, pick] = useState<string | null>(null);
  const [text, setText] = useState(""), input = useRef<HTMLInputElement>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useWakeLock(entered && !over);
  useEffect(() => { if (!gate) { unlock(); primeLetters(); room.tape?.toggle(); } return hush; }, []);
  const soundOn = () => { unlock(); primeLetters(); setSound(true); };
  const enter = (loud: boolean, then?: () => void) => { if (loud) { soundOn(); playSfx("click"); } setEntered(true); if (room.tape && !room.tape.playing && !over) room.tape.toggle(); then?.(); };

  const game = useGame(room), stamps = useStamps(room, prefs.stamp), fit = fitOf(l, { tape: !!room.tape && scrub, cards: room.cards.length }), myName = game.me?.nickname ?? null;
  const say = (t: string) => setToast({ id: Date.now(), text: t });
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 3400); return () => window.clearTimeout(id); }, [toast]);

  // --- the 3D hall, framed in what the panels leave free
  const top = useRef<HTMLElement>(null), bottom = useRef<HTMLDivElement>(null), left = useRef<HTMLElement>(null), right = useRef<HTMLElement>(null);
  const insets = useCover({ top, bottom, left, right });
  const { canvas, hall, flat } = useHall({ room, messages: chat.messages, reactions, insets, drift: prefs.drift, emojis: prefs.emojis, onPick: pick });

  const thrown = useRef<number[]>([]);
  const react = (emoji: string, to?: string): boolean => {
    const now = Date.now(), recent = thrown.current.filter((t) => now - t < EVERY_MS);
    if (!chat.react || recent.length >= THROWS) { if (chat.react) say("Un respiro: son 30 reacciones cada 10 segundos"); return false; }
    thrown.current = [...recent, now];
    chat.react(emoji, to); playSfx("throw"); navigator.vibrate?.(8);
    return true;
  };
  const mention = (nickname: string) => {
    const at = mentionOf(nickname);
    setText((t) => (t.includes(at.trim()) ? t : `${t}${t && !t.endsWith(" ") ? " " : ""}${at}`));
    open(null);
    if (l.kind === "stack") talk(true);
    window.setTimeout(() => input.current?.focus(), 80);
  };
  const intro = useEntrance(room, entered);
  const banner = useFinale(room, entered, () => open("result"));
  useEffect(() => { if (!over) open((p) => (p === "result" ? null : p)); }, [over]);
  const unread = useUnread(chat.messages, talking || l.kind === "sides", chat.me?.id);
  useEars({ messages: chat.messages, reactions, nameOf: (id) => room.players.find((p) => p.userId === id)?.nickname, meId: room.meId, myName, say });

  // Space stamps the number that's asking for it, wherever the focus is (except while typing).
  const waiting = useRef(stamps);
  waiting.current = stamps;
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const s = waiting.current, el = e.target as HTMLElement; if (e.code !== "Space" || s.waiting === null || /^(INPUT|TEXTAREA|BUTTON|A|SELECT)$/.test(el.tagName)) return; e.preventDefault(); s.stamp(s.waiting); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const draft = useMemo(() => ({ text, set: setText, input }), [text]), names = useMemo(() => room.players.map((p) => p.nickname), [room.players]), seated = useMemo(() => new Set(room.players.map((p) => p.userId)), [room.players]);
  const phrases = useMemo(() => phrasesFor(room, game.drawn), [room.status, room.balls.length, room.winners.length, room.cards, game.drawn]);
  const talkUi: TalkUi = { chat, moments: room.moments, run: (list) => <Came balls={list as Moment[]} />, phrases, names, meId: room.meId, myName, live: room.mode === "live", scene: hall, seated: (id) => seated.has(id), bubbles: fit.bubbles, draft, talk, pick, mention, react, say };
  const ui: HallUi = { room, chat, hall, flat, l, fit, insets, prefs, setPrefs, game, stamps, panel, open, talking, talk, pick, mention, say, intro, scrub, setScrub, backHref, onReplay };
  const vars = { "--cardw": `${fit.cardW}px`, "--ch": `${fit.cellH}px`, "--free-l": `${insets.left}px`, "--free-r": `${insets.right}px` } as CSSProperties;
  const tag = over ? "Ya terminó" : room.mode === "demo" ? "Demostración" : room.mode === "replay" ? "Repetición" : room.status === "lobby" ? "Antes de empezar" : "En vivo";

  return (
    <Ui.Provider value={ui}><Talk.Provider value={talkUi}>
      <div className="hall-ui relative h-[100dvh] w-full overflow-hidden font-sans" style={vars}>
        {flat ? <FlatStage /> : <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block h-full w-full" />}
        <div className="contents" inert={!entered}>
          <Bubbles />
          <div className="pointer-events-none absolute z-10" style={{ top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left }}>{intro && <TitleCard />}</div>
          <TopBar ref={top} sound={sound} onSound={soundOn} />
          {toast && <p key={toast.id} role="status" className="hall-toast" style={{ top: insets.top + (l.kind === "stack" && l.h >= 700 ? 40 : 4) /* short phones: over the sign, not over the ball */ }}>{toast.text}</p>}
          {l.kind === "stack" ? <Stack solid={bottom} banner={banner} unread={unread} onSound={() => setSound(true)} /> : <Sides left={left} right={right} solid={bottom} banner={banner} onSound={() => setSound(true)} />}
          <Announcer />
          <BallBoard /><PlayersSheet /><CardsSheet /><Result /><Options onSound={() => setSound(true)} />
          <PersonCard userId={person} onClose={() => pick(null)} />
        </div>
        {!entered && gate && <Door gate={gate} tag={tag} auto={room.mode === "live" && !over} help={<Steps small />} helpKey="qori_bingo_help" onEnter={enter} />}
      </div>
    </Talk.Provider></Ui.Provider>
  );
}
