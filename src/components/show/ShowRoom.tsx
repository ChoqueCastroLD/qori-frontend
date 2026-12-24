import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Talk, type TalkUi } from "../hall/chat/ctx";
import { useEars } from "../hall/chat/ears";
import { mentionOf } from "../hall/chat/story";
import { Bubbles } from "../hall/chat/Float";
import { usePrefs } from "../hall/prefs";
import { audible, playSfx, unlock } from "../hall/sound/desk";
import type { HallChat, Reaction } from "../hall/types";
import { useCover, useLayout } from "../hall/useLayout";
import { useWakeLock } from "../ui/hooks";
import { Ui, type Panel, type ShowUi } from "./hud/ctx";
import { phrasesFor } from "./phrases";
import { useArena } from "./useArena";
import type { ShowRoom as Room } from "./useShow";

/** The server takes 30 reactions every 10 seconds from each person. */
const THROWS = 30, EVERY_MS = 10_000, NOTHING = {};

/** A raffle's show: the 3D arena and everything drawn over it. It doesn't know
 * whether it's live or a replay: it just shows a Room. */
export default function ShowRoom({ room, chat, reactions, meId, backHref, onReplay }: { room: Room; chat: HallChat; reactions: Reaction[]; meId: string | null; backHref: string; /** The demo: another raffle, instead of the same one again. */ onReplay?: () => void }) {
  const l = useLayout(), [prefs, setPrefs] = usePrefs(NOTHING), { participants } = room;
  const [panel, open] = useState<Panel | null>(null), [talking, talk] = useState(false), [person, pick] = useState<string | null>(null), [sound, setSound] = useState(false);
  const [text, setText] = useState(""), input = useRef<HTMLInputElement>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useWakeLock(room.status !== "finished" && (room.mode === "live" || !!room.tape?.playing));
  const say = (t: string) => setToast({ id: Date.now(), text: t });
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 3400); return () => window.clearTimeout(id); }, [toast]);

  // Sound needs a tap, any tap: whoever already used the page before the draw has it from the start.
  const soundOn = () => { unlock(); window.setTimeout(() => setSound(audible()), 150); };
  useEffect(() => {
    if ((navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) soundOn();
    window.addEventListener("pointerdown", soundOn); window.addEventListener("keydown", soundOn);
    return () => { window.removeEventListener("pointerdown", soundOn); window.removeEventListener("keydown", soundOn); };
  }, []);

  const top = useRef<HTMLElement>(null), bottom = useRef<HTMLDivElement>(null), left = useRef<HTMLElement>(null), right = useRef<HTMLElement>(null), insets = useCover({ top, bottom, left, right });
  const { canvas, arena, flat } = useArena({ room, messages: chat.messages, reactions, insets, drift: prefs.drift, emojis: prefs.emojis, onPick: (i) => pick(participants[i]?.ownerId ?? null) });

  const people = useMemo(() => new Map(participants.flatMap((p) => (p.ownerId ? [[p.ownerId, p.nickname ?? "Anónimo"] as const] : []))), [participants]), names = useMemo(() => [...new Set(people.values())], [people]);
  const myName = (meId && people.get(meId)) || null, phrases = useMemo(() => phrasesFor(room, meId), [room.status, room.stage, room.alive.length, room.mine, room.left <= 25, meId]);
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
  const talkUi: TalkUi = { chat, moments: room.facts, run: (list) => <p className="px-2.5 py-0.5 text-xs font-medium text-white/65">{list.at(-1)!.text}</p>, phrases, names, meId, myName, live: room.mode === "live", scene: arena, seated: (id) => people.has(id), bubbles: l.kind === "stack" || l.low ? 2 : 4, draft, talk, pick, mention, react, say };
  const ui: ShowUi = { room, chat, meId, arena, flat, l, insets, prefs, setPrefs, sound, soundOn, panel, open, talking, talk, person, pick, mention, say, backHref, onReplay };
  return (
    <Ui.Provider value={ui}><Talk.Provider value={talkUi}>
      <div className="hall-ui relative h-[100dvh] w-full overflow-hidden font-sans" style={{ "--free-l": `${insets.left}px`, "--free-r": `${insets.right}px` } as CSSProperties}>
        {!flat && <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block h-full w-full" />}
        <Bubbles />
        {/* The panels go here (hud/): top, bottom, left and right are what they cover. */}
        <header ref={top} className="hall-shade-top absolute inset-x-0 top-0 z-20 p-2 text-sm"><a href={backHref}>Volver</a> {room.title}. Quedan {room.left}.</header>
        <div ref={bottom} className="absolute inset-x-0 bottom-0 z-20 p-2 text-sm">{room.tape && <button type="button" onClick={room.tape.toggle}>{room.tape.playing ? "Pausar" : "Reproducir"}</button>} {room.facts.at(-1)?.text}</div>
        {toast && <p key={toast.id} role="status" className="hall-toast" style={{ top: insets.top + 4 }}>{toast.text}</p>}
      </div>
    </Talk.Provider></Ui.Provider>
  );
}
