import { useState } from "react";
import Icon from "../../Icon";
import Write, { Phrases, Reactions } from "../../hall/chat/Write";
import { ROUND } from "../../hall/kit";
import { useUi } from "./ctx";

/** Phones: the bar to talk from without leaving the show: the chat's door, the field and the reactions. */
export default function Dock({ unread, typing }: { unread: number; typing: boolean }) {
  const { chat, fit, talk } = useUi(), on = !!chat.me && !chat.closed;
  // Tall phones always have a row of phrases; the smile swaps it for the reactions. Short ones open it over my tickets.
  const [row, setRow] = useState<"say" | "throw" | null>(null), shown = row ?? (fit.quick || typing ? "say" : null);
  return (
    <div className="relative mx-auto max-w-2xl px-2.5 pb-1.5 pt-1">
      {on && shown && <div className={fit.quick || typing ? "pb-1.5" : "hall-panel absolute inset-x-2 bottom-full mb-1 rounded-2xl p-1.5"}>{shown === "say" ? <Phrases /> : <Reactions className="h-9" />}</div>}
      <div className="flex items-end gap-1.5">
        <button type="button" onClick={() => talk(true)} aria-label={`Abrir el chat${unread ? `: ${unread} sin leer` : ""}`} className={`${ROUND} relative`}><Icon name="chat" className="h-5 w-5" />{unread > 0 && <span className="nums absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[0.6875rem] font-extrabold text-white">{unread > 99 ? "99+" : unread}</span>}</button>
        {chat.closed ? <button type="button" onClick={() => talk(true)} className="flex h-11 min-w-0 flex-1 items-center rounded-full border border-white/20 bg-white/10 px-4 text-left text-[0.9375rem] text-white/85"><span className="truncate">Lee lo que se dijo esa noche</span></button> : <div className="flex min-w-0 flex-1"><Write /></div>}
        {on && chat.react && <button type="button" onClick={() => setRow(shown === "throw" ? (fit.quick ? "say" : null) : "throw")} aria-pressed={shown === "throw"} aria-label="Reacciones" className={`${ROUND} aria-pressed:bg-gold-400 aria-pressed:text-slate-900`}><Icon name="smile" className="h-5 w-5" /></button>}
      </div>
    </div>
  );
}
