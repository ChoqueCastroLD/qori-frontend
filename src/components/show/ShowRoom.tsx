import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { num, usd } from "../../lib/format";
import { limaDay } from "../../lib/time";
import { Talk, type TalkUi } from "../hall/chat/ctx";
import { useEars, useUnread } from "../hall/chat/ears";
import { mentionOf } from "../hall/chat/story";
import { Bubbles } from "../hall/chat/Float";
import Door, { type Gate } from "../hall/Door";
import { usePrefs } from "../hall/prefs";
import { audible, playSfx, unlock } from "../hall/sound/desk";
import type { HallChat, Reaction } from "../hall/types";
import { useCover, useLayout } from "../hall/useLayout";
import { useWakeLock } from "../ui/hooks";
import { fatesOf } from "./fates";
import { Announcer } from "./hud/Caption";
import { Falls } from "./hud/ChatPanel";
import { Ui, type Panel, type ShowUi } from "./hud/ctx";
import { useFinale } from "./hud/Finale";
import { fitOf } from "./hud/fit";
import FlatStage from "./hud/FlatStage";
import { TicketsSheet } from "./hud/Mine";
import Options, { Steps } from "./hud/Options";
import { PeopleSheet, PersonCard } from "./hud/People";
import Result from "./hud/Result";
import Sides from "./hud/Sides";
import Stack from "./hud/Stack";
import TopBar from "./hud/TopBar";
import { useLuck } from "./hud/useLuck";
import { useNow } from "./hud/useNow";
import { phrasesFor } from "./phrases";
import { useArena } from "./useArena";
import type { ShowRoom as Room } from "./useShow";

/** The server takes 30 reactions every 10 seconds from each person. */
const THROWS = 30, EVERY_MS = 10_000, NOTHING = {}, POINTED_MS = 4500;

/** A show that waits for a tap opens on a door: the demo, and a replay (what was raffled and when, and a way straight
 * to the result). Live there is none: people come in by themselves at the hour of the draw. */
function gateOf(room: Room): Gate | null {
  const n = room.participants.length, prize = room.prizeUsd > 0 ? `Un premio de ${usd(Math.round(room.prizeUsd * 100))}` : "Un premio";
  if (room.mode === "demo") return { title: "Prueba un sorteo", text: `Un sorteo inventado con las reglas de verdad, entre ${num(n)} tickets.${room.mine.size ? ` Te damos ${room.mine.size === 1 ? "uno" : room.mine.size}.` : ""}`, go: "Empezar" };
  if (room.mode === "replay") return { title: room.title, text: `${prize} entre ${num(n)} tickets. Se sorteó el ${limaDay(room.playedAt())}.`, go: "Ver la repetición", alt: { label: "Ir al resultado", run: () => room.tape?.seek(room.timeline.ms + 20_000) } };
  return null;
}

/** A raffle's show: the 3D arena and everything drawn over it. It doesn't know
 * whether it's live or a replay: it just shows a Room. */
export default function ShowRoom({ room, chat, reactions, meId, backHref, onReplay }: { room: Room; chat: HallChat; reactions: Reaction[]; meId: string | null; backHref: string; /** The demo: another raffle, instead of the same one again. */ onReplay?: () => void }) {
  const l = useLayout(), fit = fitOf(l), [prefs, setPrefs] = usePrefs(NOTHING), { participants } = room, over = room.status === "finished";
  const [gate] = useState(() => gateOf(room)), [entered, setEntered] = useState(!gate), [sound, setSound] = useState(false), [scrub, setScrub] = useState(() => room.mode === "replay" && window.innerHeight >= 640);
  const [panel, open] = useState<Panel | null>(null), [talking, talk] = useState(false), [person, pick] = useState<string | null>(null), [pointed, setPointed] = useState<number | null>(null);
  const [text, setText] = useState(""), input = useRef<HTMLInputElement>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useWakeLock(entered && !over && (room.mode === "live" || !!room.tape?.playing));
  const shut = (which: Panel) => open((p) => (p === which ? null : p));
  const say = (t: string) => setToast({ id: Date.now(), text: t });
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 3400); return () => window.clearTimeout(id); }, [toast]);

  // Sound needs a tap, any tap: whoever already used the page before the draw has it from the start.
  const soundOn = () => { unlock(); window.setTimeout(() => setSound(audible()), 150); };
  useEffect(() => {
    if (!gate && (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) soundOn();
    window.addEventListener("pointerdown", soundOn); window.addEventListener("keydown", soundOn);
    return () => { window.removeEventListener("pointerdown", soundOn); window.removeEventListener("keydown", soundOn); };
  }, []);
  const enter = (loud: boolean, then?: () => void) => { if (loud) { soundOn(); playSfx("click"); } setEntered(true); if (room.tape && !room.tape.playing && !over) room.tape.toggle(); then?.(); };

  const top = useRef<HTMLElement>(null), bottom = useRef<HTMLDivElement>(null), left = useRef<HTMLElement>(null), right = useRef<HTMLElement>(null), insets = useCover({ top, bottom, left, right });
  const { canvas, arena, flat } = useArena({ room, messages: chat.messages, reactions, insets, drift: prefs.drift, emojis: prefs.emojis, onPick: (i) => pick(participants[i]?.ownerId ?? null) });

  // --- how it's going for me
  const fates = useMemo(() => fatesOf(room.mine, { stages: room.stages, fallen: room.fallen, winners: room.winners, total: participants.length }), [room.mine, room.stages, room.fallen, room.winners.length]);
  const { caption, danger } = useNow(room), luck = useLuck(room, fates, caption), intro = room.status === "playing" && !!room.next;
  const point = (index: number) => { setPointed(index); arena?.highlight(index); talk(false); };
  useEffect(() => { if (pointed === null) return; const id = window.setTimeout(() => { setPointed(null); arena?.highlight(null); }, POINTED_MS); return () => window.clearTimeout(id); }, [pointed]);
  const banner = useFinale(room, entered, () => open("result"));
  useEffect(() => { if (!over) shut("result"); }, [over]);

  // --- the chat
  const people = useMemo(() => new Map(participants.flatMap((p) => (p.ownerId ? [[p.ownerId, p.nickname ?? "Anónimo"] as const] : []))), [participants]), names = useMemo(() => [...new Set(people.values())], [people]);
  const myName = (meId && people.get(meId)) || null, phrases = useMemo(() => phrasesFor(room, meId), [room.status, room.stage, room.alive.length, room.mine, room.left <= 25, meId]);
  const unread = useUnread(chat.messages, talking || l.kind === "sides", chat.me?.id);
  useEars({ messages: chat.messages, reactions, nameOf: (id) => people.get(id), meId, myName, say });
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
  const draft = useMemo(() => ({ text, set: setText, input }), [text]);
  const talkUi: TalkUi = { chat, moments: room.facts, run: (list) => <Falls list={list} />, hushed: true, phrases, names, meId, myName, live: room.mode === "live", scene: arena, seated: (id) => people.has(id), bubbles: fit.bubbles, draft, talk, pick, mention, react, say };
  const ui: ShowUi = { room, chat, meId, arena, flat, l, fit, insets, prefs, setPrefs, sound: sound || !entered /* the door turns it on */, soundOn, panel, open, shut, talking, talk, pick, mention, say, fates, caption, danger, luck, pointed, point, intro, banner, scrub, setScrub, backHref, onReplay };
  return (
    <Ui.Provider value={ui}><Talk.Provider value={talkUi}>
      <div className="hall-ui relative h-[100dvh] w-full overflow-hidden font-sans" style={{ "--free-l": `${insets.left}px`, "--free-r": `${insets.right}px` } as CSSProperties}>
        {flat ? <FlatStage /> : <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block h-full w-full" />}
        <div className="contents" inert={!entered}>
          <Bubbles />
          <TopBar ref={top} />
          {toast && <p key={toast.id} role="status" className="hall-toast" style={{ top: insets.top + 4 }}>{toast.text}</p>}
          {l.kind === "stack" ? <Stack solid={bottom} unread={unread} /> : <Sides left={left} right={right} solid={bottom} />}
          <Announcer />
          <TicketsSheet /><PeopleSheet /><Result /><Options />
          <PersonCard userId={person} onClose={() => pick(null)} />
        </div>
        {!entered && gate && <Door gate={gate} tag={room.mode === "demo" ? "Demostración" : "Repetición"} auto={false} help={l.h >= (gate.alt ? 820 : 740) ? <Steps small /> : undefined} helpKey="qori_show_help" onEnter={enter} />}
      </div>
    </Talk.Provider></Ui.Provider>
  );
}
