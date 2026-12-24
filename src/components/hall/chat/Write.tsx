import { useRef, useState, type PointerEvent, type SyntheticEvent } from "react";
import Icon from "../../Icon";
import { REACTIONS } from "../../RaffleChat";
import { loginHref } from "../../../lib/links";
import { CHIP } from "../kit";
import { magicOf, type Magic } from "../magic";
import { playSfx } from "../sound/desk";
import { useTalk } from "./ctx";

const DOES: Record<Exclude<Magic, null>, string> = { wave: "Esto empieza una ola en toda la sala", luck: "Esto lanza un trébol en la sala", party: "Esto lanza una fiesta en la sala" };
export const SAYS: Record<string, string> = { "🎉": "celebra contigo", "🔥": "dice que estás en racha", "🍀": "te manda suerte", "😂": "se ríe contigo", "😱": "no lo puede creer", "👏": "te aplaude", "💚": "te manda cariño", "🤞": "cruza los dedos por ti" };
const NAMES: Record<string, string> = { "🎉": "fiesta", "🔥": "fuego", "🍀": "trébol", "😂": "risa", "😱": "susto", "👏": "aplauso", "💚": "corazón", "🤞": "dedos cruzados" };

/** Whether one can talk here, and how to send. */
export function useSend(): { can: boolean; send: (text: string) => Promise<string | null> } {
  const { chat } = useTalk();
  return { can: !!chat.me && !chat.closed, send: async (text) => { const problem = await chat.send(text); if (!problem) playSfx("message"); return problem; } };
}

/** Things to say with one tap, that change with how the game is going for me. */
export function Phrases({ className = "" }: { className?: string }) {
  const { phrases, say } = useTalk(), { can, send } = useSend(), [busy, setBusy] = useState(false);
  if (!can) return null;
  const tap = async (t: string) => { setBusy(true); const problem = await send(t); if (problem) say(problem); window.setTimeout(() => setBusy(false), 1200); };
  return <div role="group" aria-label="Frases rápidas" className={`scrollbar-none flex items-center gap-1.5 overflow-x-auto ${className}`}>{phrases.map((t) => <button key={t} type="button" disabled={busy} onClick={() => void tap(t)} className={`${CHIP} disabled:opacity-60`}>{t}</button>)}</div>;
}

/** The eight reactions. Holding one down, or tapping again and again, throws several. */
export function Reactions({ to, className = "" }: { to?: string; className?: string }) {
  const { react, chat } = useTalk(), timer = useRef(0);
  if (!chat.react) return null;
  const stop = () => window.clearInterval(timer.current);
  const hold = (emoji: string) => (e: PointerEvent) => { if (e.button) return; stop(); if (react(emoji, to)) timer.current = window.setInterval(() => { if (!react(emoji, to)) stop(); }, 170); };
  return (
    <div role="group" aria-label={to ? "Mandarle una reacción" : "Reaccionar"} className={`scrollbar-none flex items-center justify-between overflow-x-auto ${className}`}>
      {REACTIONS.map((r) => <button key={r} type="button" onPointerDown={hold(r)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (!e.detail) react(r, to); /* the keyboard */ }} aria-label={`Lanzar ${NAMES[r]}`} className="hall-emoji">{r}</button>)}
    </div>
  );
}

/** The field. Signed out, the way in; a closed chat, why. */
export default function Write({ onFocus, hint }: { onFocus?: () => void; /** Room to tell what some words do. */ hint?: boolean }) {
  const { chat, draft } = useTalk(), { send } = useSend(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  if (chat.closed) return <p className="flex min-h-11 items-center justify-center gap-2 px-3 text-center text-sm text-white/70"><Icon name="chat" className="h-4 w-4 shrink-0" />Así se conversó esa noche. El chat ya cerró.</p>;
  if (chat.me === null) return <a href={loginHref()} className="btn btn-gold min-h-11 w-full"><Icon name="chat" className="h-4.5 w-4.5" /> Entra para escribir</a>;
  if (!chat.me) return <div className="h-11" />;
  const magic = magicOf(draft.text);
  async function submit(e: SyntheticEvent) {
    e.preventDefault();
    const t = draft.text.trim();
    if (!t || busy) return;
    setBusy(true);
    const problem = await send(t);
    setErr(problem ?? "");
    if (!problem) draft.set("");
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="min-w-0 flex-1">
      {err ? <p role="alert" className="mb-1.5 px-1 text-sm font-semibold text-red-300">{err}</p>
        : magic ? <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[0.8125rem] font-semibold text-gold-300"><Icon name="bolt" className="h-3.5 w-3.5 shrink-0" />{DOES[magic]}</p>
          : hint && !draft.text && <p className="mb-1.5 flex items-center gap-1.5 px-1 text-xs text-white/65"><Icon name="bolt" className="h-3.5 w-3.5 shrink-0 text-gold-300" />Escribe ola, suerte o vamos y mira la sala</p>}
      <div className="flex items-center gap-1.5">
        <input ref={draft.input} value={draft.text} onChange={(e) => { draft.set(e.target.value); setErr(""); }} onFocus={onFocus} maxLength={300} placeholder="Escribe un mensaje" aria-label="Mensaje para el chat" autoComplete="off" enterKeyHint="send" className="hall-field" />
        <button disabled={busy || !draft.text.trim()} aria-label="Enviar" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-slate-950 transition hover:bg-emerald-400 disabled:bg-white/10 disabled:text-white/45"><Icon name="send" className="h-5 w-5" /></button>
      </div>
    </form>
  );
}

/** Phrases, reactions and the field: everything one talks with. */
export function TalkBar({ hint, low, typing }: { hint?: boolean; /** A phone on its side. */ low?: boolean; /** The keyboard is up. */ typing?: boolean }) {
  const { can } = useSend();
  return (
    <div className="space-y-1.5 px-2 pb-2 pt-1.5">
      {/* With the keyboard up, or on a phone on its side, every line counts: the messages come first. */}
      {can && (low ? <div className="scrollbar-none flex items-center gap-1.5 overflow-x-auto"><Reactions className="shrink-0 !overflow-visible" /><Phrases className="shrink-0 !overflow-visible" /></div> : <><Phrases />{!typing && <Reactions />}</>)}
      <Write hint={hint} />
    </div>
  );
}
