import { useState } from "react";
import { api } from "../../lib/api";
import { usd } from "../../lib/format";
import { Act, None, sayError, Table, useGet, useSay, Wait, when } from "./kit";

interface W { id: string; kind: "SHOW" | "BINGO"; position: number; prizeStatus: string; claimCode: string | null; notifiedAt: string | null; email: string | null; username: string | null; name: string | null; number: number; revealing: boolean; raffle: { slug: string; title: string; prizeValue: number; winnersCount: number; drawnAt: string; legacy: boolean }; }

/** Who won what, and whether they already got it. */
export default function Prizes() {
  const { data, reload } = useGet<W[]>("/admin/winners"), say = useSay(), [q, setQ] = useState(""), [all, setAll] = useState(false);
  if (!data) return <Wait />;
  const real = data.filter((w) => !w.raffle.legacy), term = q.trim().toLowerCase();
  const list = term ? real.filter((w) => [w.claimCode, w.raffle.title, w.name, w.email, w.username].some((s) => s?.toLowerCase().includes(term))) : real.filter((w) => all || w.prizeStatus !== "DELIVERED");
  const silent = real.filter((w) => w.prizeStatus !== "DELIVERED" && !w.notifiedAt && w.email && !w.revealing);
  const mark = async (w: W, to: string) => { const r = await api(`/admin/${w.kind === "BINGO" ? "bingo-wins" : "winners"}/${w.id}`, { method: "PATCH", body: { prizeStatus: to } }); if (r.ok) { say(to === "DELIVERED" ? "Marcado como entregado." : "Vuelve a estar pendiente."); reload(); } else say(sayError(r), true); };
  return (
    <div className="space-y-6">
      <div><label htmlFor="canje" className="block font-bold text-slate-900">Código o nombre</label><p className="mb-2 text-slate-600">Pega el código que te mandan por Discord para ver a quién pertenece.</p><input id="canje" value={q} onChange={(e) => setQ(e.target.value)} placeholder="QORI-XXXX-XXXX" className="field max-w-md" /></div>
      {silent.length > 0 && <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gold-50 px-5 py-4"><p className="text-slate-800"><strong>{silent.length === 1 ? "Un ganador no recibió su correo." : `${silent.length} ganadores no recibieron su correo.`}</strong> Sin él no saben cómo cobrar.</p><Act go="Enviar los correos" className="btn btn-sm btn-dark" ask={{ title: "Enviar códigos de canje", text: <><p>Se enviará el correo con su código a:</p><ul className="mt-2 list-disc pl-5">{silent.map((w) => <li key={w.id}>{w.email}, por {w.raffle.title}</li>)}</ul></> }} run={async () => { const r = await api("/admin/winners/notify?confirm=SEND", { method: "POST" }); say(r.ok ? `Enviados ${r.data.sent} de ${r.data.attempted}.` : sayError(r), !r.ok); reload(); }}>Avisarles</Act></div>}
      <div className="flex items-baseline justify-between"><h2 className="text-2xl font-extrabold text-slate-900">{term ? "Resultados" : all ? "Todos los premios" : "Por entregar"}</h2>{!term && <button type="button" onClick={() => setAll(!all)} className="font-bold text-emerald-800 hover:underline">{all ? "Ver solo pendientes" : "Ver todos"}</button>}</div>
      {list.length === 0 ? <None>{term ? "Nadie coincide con esa búsqueda." : "No hay premios pendientes."}</None> : (
        <Table head={["Sorteo", "Quién", "Valor", "Código", "Avisado", ""]}>{list.map((w) => (
          <tr key={w.id}><td><a href={`/sorteos/${w.raffle.slug}`} className="font-bold text-slate-900 hover:underline">{w.raffle.title}</a><span className="block text-sm text-slate-500">{w.kind === "BINGO" ? `Tarjeta ${w.number}` : `Ticket #${w.number}`}, {when(w.raffle.drawnAt)}</span></td>
            <td>{w.name ?? "Sin nombre"}<span className="block text-sm text-slate-500">{w.email}</span></td><td className="nums">{w.raffle.prizeValue ? usd(w.raffle.prizeValue) : ""}{w.raffle.winnersCount > 1 && <span className="block text-sm text-slate-500">entre {w.raffle.winnersCount}</span>}</td><td><Code code={w.claimCode} /></td><td className="whitespace-nowrap text-sm">{w.revealing ? "En vivo" : w.notifiedAt ? when(w.notifiedAt) : <strong className="text-red-700">No</strong>}</td>
            <td className="whitespace-nowrap text-right">{w.prizeStatus === "DELIVERED" ? <Act run={() => mark(w, "PENDING")} className="text-sm font-semibold text-slate-500 hover:underline">Entregado, deshacer</Act> : <span className="flex justify-end gap-2">{w.kind === "SHOW" && <PayLingotes w={w} done={reload} />}<Act className="btn btn-sm btn-primary" run={() => mark(w, "DELIVERED")}>Entregado</Act></span>}</td></tr>
        ))}</Table>
      )}
    </div>
  );
}
function Code({ code }: { code: string | null }) {
  const [on, setOn] = useState(false);
  return code ? <button type="button" onClick={() => setOn(!on)} className="whitespace-nowrap font-mono text-sm font-bold text-slate-900">{on ? code : "Mostrar"}</button> : <span className="text-slate-500">Se crea al avisar</span>;
}
/** Prizes that are lingotes get credited straight to the balance. */
function PayLingotes({ w, done }: { w: W; done: () => void }) {
  // With several winners the value is the whole pot: how much goes to each one is
  // for a person to say.
  const several = w.raffle.winnersCount > 1, [n, setN] = useState(several ? "" : String(Math.round(w.raffle.prizeValue / 10) || "")), say = useSay();
  return <Act go={Number(n) > 0 ? `Acreditar ${n} lingotes` : "Escribe cuántos"} ask={{ title: "Pagar en lingotes", text: <><p>Se suman al saldo de {w.name ?? w.email} y el premio queda entregado. No se puede deshacer desde aquí.{several && <> El sorteo repartía {usd(w.raffle.prizeValue)} entre {w.raffle.winnersCount}: escribe lo que le toca a esta persona.</>}</p><label className="mt-4 block font-semibold text-slate-900">Lingotes<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} className="field mt-1.5" /></label></> }} run={async () => { if (!(Number(n) > 0)) return say("Falta cuántos lingotes acreditar.", true); const r = await api(`/admin/winners/${w.id}/deliver-lingotes`, { body: { lingotes: Number(n) } }); say(r.ok ? (r.data.already ? "Ya estaba entregado." : "Premio acreditado.") : sayError(r), !r.ok); done(); }}>En lingotes</Act>;
}
