import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Avatar from "./ui/Avatar";
import { useEarlyInput, useMe } from "./ui/hooks";
import type { Me } from "../lib/api";
import { useChat, type ChatMessage } from "../lib/useChat";
import { loginHref } from "../lib/links";
import { localDate } from "../lib/time";

/** The sender's tickets next to their name. During a show: how many are still
 * alive. On paid raffles only that they have some, never how many. */
function Badge({ nums, out, paid }: { nums?: number[]; out?: Set<number>; paid?: boolean }) {
  if (!nums?.length) return null;
  const pic = <img src="/ticket.png" alt="" width={12} height={12} className="pixel h-3 w-3" />;
  if (paid && !out) return <span title="Participa en este sorteo">{pic}</span>;
  if (!out) return <span className="nums inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 text-[0.6875rem] font-bold text-emerald-800">{pic}{nums.length}</span>;
  const alive = nums.filter((n) => !out.has(n)).length;
  return <span className={`nums inline-flex items-center gap-0.5 rounded-full px-1.5 text-[0.6875rem] font-bold ${alive ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`} title={`${alive} de ${nums.length} en juego`}>{pic}{paid ? (alive ? "en juego" : "fuera") : `${alive}/${nums.length}`}</span>;
}

/** The chat of a raffle, wired to its room. */
export default function RaffleChat({ slug, ...view }: { slug: string } & Pick<ViewProps, "elimNumbers" | "paid" | "height" | "onReact">) {
  return <ChatView {...useChat(slug)} me={useMe()} {...view} />;
}

/** The only reactions the room accepts (same list in the API). */
export const REACTIONS = ["🎉", "🔥", "🍀", "😂", "😱", "👏", "💚", "🤞"];

interface ViewProps {
  messages: ChatMessage[]; closed: boolean; ready: boolean; me: Me | null | undefined;
  send: (text: string) => Promise<string | null>; remove?: (id: string) => void;
  elimNumbers?: Set<number>; paid?: boolean; height?: string; onReact?: (emoji: string) => void;
}
export function ChatView({ messages, closed, ready, me, send, remove, elimNumbers, paid, height = "h-[26rem]", onReact }: ViewProps) {
  const [text, setText] = useState("");
  const typed = useEarlyInput(setText);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [unseen, setUnseen] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const count = useRef(0);

  // Follow the conversation only if the reader is already at the end.
  useEffect(() => {
    const el = box.current, grew = messages.length - count.current;
    count.current = messages.length;
    if (!el) return;
    if (atEnd.current) el.scrollTop = el.scrollHeight;
    else if (grew > 0) setUnseen((n) => n + grew);
  }, [messages]);
  const onScroll = () => { const el = box.current!; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; if (atEnd.current) setUnseen(0); };

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    const problem = await send(t);
    setErr(problem ?? "");
    if (!problem) { setText(""); atEnd.current = true; }
    setBusy(false);
  }

  return (
    <section aria-label="Chat" className={`card relative flex flex-col overflow-hidden ${height}`}>
      <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
        {closed ? <Icon name="chat" className="h-4 w-4 text-slate-400" /> : <span className="live-dot text-emerald-600" />}
        <h3 className="font-bold text-slate-900">{closed ? "Lo que se dijo" : "Chat en vivo"}</h3>
      </header>
      <div ref={box} onScroll={onScroll} role="log" aria-live="off" className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 scrollbar-thin">
        {messages.length === 0 && <p className="pt-10 text-center text-sm text-slate-500">{!ready ? "Cargando mensajes" : closed ? "Nadie escribió en este sorteo." : "Nadie ha escrito todavía. Rompe el hielo."}</p>}
        {messages.map((m) => <Message key={m.id} m={m} out={elimNumbers} paid={paid} mine={!!me && m.userId === me.id} onRemove={me?.role === "ADMIN" && remove ? () => remove(m.id) : undefined} />)}
      </div>
      {unseen > 0 && <button type="button" onClick={() => { atEnd.current = true; setUnseen(0); box.current!.scrollTop = box.current!.scrollHeight; }} className="absolute bottom-20 left-1/2 -translate-x-1/2 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white shadow-lift">{unseen === 1 ? "1 mensaje nuevo" : `${unseen} mensajes nuevos`}</button>}
      <footer className="border-t border-slate-100 p-3">
        {onReact && me && !closed && <div role="group" aria-label="Reaccionar" className="-mt-1 mb-2 flex justify-between">{REACTIONS.map((r) => <button key={r} type="button" onClick={() => onReact(r)} aria-label={`Reaccionar con ${r}`} className="rounded-lg px-1 py-0.5 text-xl transition hover:scale-125 active:scale-95">{r}</button>)}</div>}
        {closed ? <p className="py-1 text-center text-sm text-slate-500">El chat ya cerró.</p>
          : me ? (
            <form onSubmit={submit}>
              {err && <p role="alert" className="mb-2 text-sm font-medium text-red-700">{err}</p>}
              <div className="flex gap-2">
                <input ref={typed} value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} maxLength={300} placeholder="Escribe un mensaje" aria-label="Mensaje" autoComplete="off" enterKeyHint="send" className="field py-2.5" />
                <button disabled={busy || !text.trim()} aria-label="Enviar" className="btn btn-primary w-12 shrink-0 px-0"><Icon name="send" className="h-5 w-5" /></button>
              </div>
            </form>
          ) : me === null ? <a href={loginHref()} className="btn btn-line w-full">Entra para escribir</a> : <div className="h-11" />}
      </footer>
    </section>
  );
}

function Message({ m, out, paid, mine, onRemove }: { m: ChatMessage; out?: Set<number>; paid?: boolean; mine: boolean; onRemove?: () => void }) {
  return (
    <div className="group flex gap-2.5">
      <Avatar src={m.avatarUrl} name={m.nickname} size={32} gold={m.suertudo} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs">
          <span className={`truncate font-bold ${mine ? "text-emerald-800" : "text-slate-800"}`}>{m.nickname}</span>
          <Badge nums={m.ticketNumbers} out={out} paid={paid} />
          <time dateTime={m.createdAt} title={localDate(m.createdAt)} className="shrink-0 text-slate-400">{localDate(m.createdAt, { hour: "numeric", minute: "2-digit" })}</time>
          {onRemove && <button type="button" onClick={onRemove} aria-label="Borrar mensaje" className="ml-auto text-slate-300 hover:text-red-600"><Icon name="trash" className="h-3.5 w-3.5" /></button>}
        </p>
        <p className="mt-0.5 break-words text-[0.9375rem] leading-snug text-slate-700">{m.text}</p>
      </div>
    </div>
  );
}
