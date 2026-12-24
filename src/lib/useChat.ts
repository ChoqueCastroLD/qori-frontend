// The chat of one raffle, live. Messages arrive over the socket; the history is
// fetched on entry and again after every reconnection, so nothing is lost.
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { live } from "./live";
import { serverNow } from "./time";

export interface ChatMessage { id: string; userId: string | null; nickname: string; avatarUrl: string | null; text: string; createdAt: string; ticketNumbers?: number[]; suertudo?: boolean; }

export const CHAT_ERROR: Record<string, string> = {
  chat_disabled: "Tu cuenta no puede escribir en el chat por ahora.",
  chat_closed: "El chat de este sorteo ya cerró.",
  too_fast: "Espera un momento entre mensajes.",
  no_links: "Por seguridad no se pueden enviar enlaces.",
  unauthenticated: "Entra a tu cuenta para escribir.",
  network: "No hay conexión. Tu mensaje no se envió.",
};
const KEEP = 300;

export function useChat(slug: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [closesAt, setClosesAt] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [ready, setReady] = useState(false);
  const last = useRef<string | null>(null);

  const add = useCallback((incoming: ChatMessage[]) => {
    if (!incoming.length) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      if (!fresh.length) return prev;
      const next = [...prev, ...fresh].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-KEEP);
      last.current = next[next.length - 1].createdAt;
      return next;
    });
  }, []);

  const sync = useCallback(async () => {
    const r = await api(`/raffles/${slug}/chat${last.current ? `?after=${encodeURIComponent(last.current)}` : ""}`);
    if (!r.ok) return;
    add(r.data.messages);
    setClosesAt(r.data.closesAt);
    setClosed(r.data.closed);
    setReady(true);
  }, [slug, add]);

  useEffect(() => {
    const hub = live();
    hub.join(slug);
    void sync();
    const off = hub.on((e) => {
      if (!("t" in e)) return;
      if (e.t === "chat" && e.slug === slug) add([e.message]);
      if (e.t === "chat-del" && e.slug === slug) setMessages((prev) => prev.filter((m) => m.id !== e.id));
      if (e.t === "status" && e.up) void sync();
    });
    // Without a socket (some office networks block it) fall back to polling. A
    // slow pass also refreshes when the chat closes.
    let n = 0;
    const id = window.setInterval(() => { if (!document.hidden && (!hub.up || ++n % 10 === 0)) void sync(); }, 3000);
    return () => { off(); window.clearInterval(id); };
  }, [slug, sync, add]);

  // It closes on the clock even if nobody writes.
  useEffect(() => {
    if (!closesAt || closed) return;
    const id = window.setTimeout(() => setClosed(true), Math.max(0, new Date(closesAt).getTime() - serverNow()));
    return () => window.clearTimeout(id);
  }, [closesAt, closed]);

  /** Send a message. Resolves to an error text, or null when it went through. */
  const send = useCallback(async (text: string): Promise<string | null> => {
    const r = await api(`/raffles/${slug}/chat`, { body: { text } });
    if (!r.ok) return CHAT_ERROR[r.error!] ?? "No se pudo enviar. Intenta de nuevo.";
    add([r.data.message]);
    return null;
  }, [slug, add]);

  const remove = useCallback(async (id: string) => { await api(`/admin/chat/${id}`, { method: "DELETE" }); }, []);

  return { messages, closed, closesAt, ready, send, remove };
}
