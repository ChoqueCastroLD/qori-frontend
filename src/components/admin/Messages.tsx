import { useEffect, useState } from "react";
import Field from "../ui/Field";
import { api } from "../../lib/api";
import { num } from "../../lib/format";
import { Act, sayError, useSay } from "./kit";

/** Sends to everybody in three steps: a test to yourself, how many people it
 * reaches, and only then the real thing. */
export function Broadcast({ path, body, ready = true, me, what }: { path: string; body?: object; ready?: boolean; me: string; what: string }) {
  const say = useSay(), [reach, setReach] = useState<{ emails: number; devices: number; subject: string } | null>(null);
  // What was prepared is what gets sent: edit it and it has to be prepared again.
  const text = JSON.stringify(body ?? null);
  useEffect(() => setReach(null), [text]);
  const post = (q: string) => api(`${path}${q}`, { method: "POST", ...(body ? { body } : {}) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2.5"><Act disabled={!ready} className="btn btn-line" run={async () => { const r = await post(`?test=${encodeURIComponent(me)}`); say(r.ok ? (r.data.ok ? `Te enviamos una prueba a ${me}.` : "El proveedor de correo rechazó la prueba.") : sayError(r), !r.ok || !r.data.ok); }}>Enviarme una prueba</Act><Act disabled={!ready} className="btn btn-dark" run={async () => { const r = await post(""); if (r.ok) setReach(r.data); else say(sayError(r), true); }}>Preparar el envío</Act></div>
      {reach && <div className="rounded-2xl bg-gold-50 p-5"><p className="text-slate-800">Asunto: <strong>{reach.subject}</strong>. Llegaría a <strong>{num(reach.emails)} correos</strong>{what === "raffle" && reach.devices > 0 && <> y <strong>{num(reach.devices)} dispositivos</strong> con avisos</>}. Quien se dio de baja no lo recibe.</p><div className="mt-4"><Act className="btn btn-gold" go={`Enviar a ${num(reach.emails)} personas`} ask={{ title: "Enviar a todos", text: "Sale en este momento y no se puede detener ni borrar después." }} run={async () => { const r = await post("?confirm=SEND"); say(r.ok ? `Enviados ${num(r.data.sent)} de ${num(r.data.total)}.` : sayError(r), !r.ok); setReach(null); }}>Enviar a todos</Act></div></div>}
    </div>
  );
}

export default function Messages({ me }: { me: string }) {
  const [f, setF] = useState({ subject: "", heading: "", text: "", ctaLabel: "", ctaUrl: "" }), set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ready = f.subject.trim().length > 2 && f.heading.trim().length > 2 && f.text.trim().length > 2 && !!f.ctaLabel === !!f.ctaUrl;
  const body = { subject: f.subject, heading: f.heading, text: f.text, ...(f.ctaLabel && f.ctaUrl ? { ctaLabel: f.ctaLabel, ctaUrl: f.ctaUrl } : {}) };
  return (
    <div className="grid gap-14 lg:grid-cols-2">
      <section><h2 className="text-2xl font-extrabold text-slate-900">Escribir a todos</h2><p className="mb-5 mt-1 text-slate-600">Para anunciar un sorteo usa el botón Anunciar del propio sorteo: arma el correo solo.</p>
        <div className="space-y-5"><Field label="Asunto" value={f.subject} maxLength={150} onChange={set("subject")} /><Field label="Título dentro del correo" value={f.heading} maxLength={150} onChange={set("heading")} /><div><label htmlFor="texto" className="mb-1.5 block text-sm font-semibold text-slate-800">Texto</label><textarea id="texto" rows={6} value={f.text} maxLength={5000} onChange={set("text")} className="field" /></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Texto del botón (opcional)" value={f.ctaLabel} maxLength={60} onChange={set("ctaLabel")} /><Field label="Adónde lleva" value={f.ctaUrl} placeholder="/sorteos" onChange={set("ctaUrl")} /></div><Broadcast path="/admin/announce" body={body} ready={ready} me={me} what="announce" /></div></section>
      <Gift />
    </div>
  );
}
function Gift() {
  const [n, setN] = useState("10"), [tag, setTag] = useState(""), [note, setNote] = useState(""), [plan, setPlan] = useState<any>(null), say = useSay();
  const body = { lingotes: Number(n), tag: tag.trim(), ...(note.trim() ? { note: note.trim() } : {}) }, ready = Number(n) > 0 && tag.trim().length > 2;
  return (
    <section><h2 className="text-2xl font-extrabold text-slate-900">Regalar lingotes a todos</h2><p className="mb-5 mt-1 text-slate-600">Cada campaña tiene un nombre: nadie la recibe dos veces, aunque la repitas.</p>
      <div className="space-y-5"><Field label="Lingotes para cada persona" inputMode="numeric" value={n} onChange={(e) => { setN(e.target.value.replace(/\D/g, "")); setPlan(null); }} /><Field label="Nombre de la campaña" value={tag} placeholder="navidad-2026" onChange={(e) => { setTag(e.target.value); setPlan(null); }} /><Field label="Lo que verán en sus movimientos" value={note} placeholder="Regalo de qori" maxLength={140} onChange={(e) => setNote(e.target.value)} />
        <Act disabled={!ready} className="btn btn-dark" run={async () => { const r = await api("/admin/gift-all", { body }); if (r.ok) setPlan(r.data); else say(sayError(r), true); }}>Calcular</Act>
        {plan && <div className="rounded-2xl bg-gold-50 p-5"><p className="text-slate-800"><strong>{num(plan.users)} personas</strong> recibirían {num(plan.amount)} lingotes. Son <strong>{num(plan.costUsd)} dólares</strong> en juego{plan.alreadyGifted > 0 && `. ${num(plan.alreadyGifted)} ya lo recibieron`}.</p><div className="mt-4"><Act className="btn btn-gold" disabled={!plan.users} go={`Regalar a ${num(plan.users)} personas`} ask={{ title: "Regalar a todos", text: "Se suma a sus saldos en este momento." }} run={async () => { const r = await api("/admin/gift-all?confirm=SEND", { body }); say(r.ok ? `Listo: ${num(r.data.credited)} personas.` : sayError(r), !r.ok); setPlan(null); }}>Regalar</Act></div></div>}</div></section>
  );
}
