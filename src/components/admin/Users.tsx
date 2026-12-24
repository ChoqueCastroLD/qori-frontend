import { useEffect, useState } from "react";
import Avatar from "../ui/Avatar";
import Lingotes from "../ui/Lingotes";
import { api } from "../../lib/api";
import { num, usd } from "../../lib/format";
import { ago } from "../../lib/time";
import { Act, None, sayError, useGet, useSay, Wait, when } from "./kit";

export default function Users() {
  const [q, setQ] = useState(""), [term, setTerm] = useState(""), [shared, setShared] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setTerm(q.trim()), 300); return () => window.clearTimeout(id); }, [q]);
  const { data, reload } = useGet<any[]>(`/admin/users?q=${encodeURIComponent(term)}${shared ? "&shared=1" : ""}`);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Correo, apodo, @usuario o código" aria-label="Buscar usuarios" className="field min-w-60 max-w-md flex-1" /><label className="flex items-center gap-2 font-semibold text-slate-700"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} className="h-5 w-5 accent-emerald-700" /> Solo las que comparten conexión</label></div>
      {shared && <p className="mt-3 max-w-2xl text-sm text-slate-600">Dos cuentas con la misma conexión no siempre son la misma persona: puede ser una familia o una oficina. Se registra desde que se estrenó esta versión.</p>}
      <div className="mt-6">{!data ? <Wait /> : data.length === 0 ? <None>Nadie coincide con esa búsqueda.</None> : <><p className="mb-2 text-sm text-slate-500">{data.length === 500 ? "Las 500 cuentas más recientes" : `${num(data.length)} cuentas`}</p><ul className="divide-y divide-slate-200 border-y border-slate-200">{data.map((u) => <Row key={u.id} u={u} reload={reload} />)}</ul></>}</div>
    </div>
  );
}

function Row({ u, reload }: { u: any; reload: () => void }) {
  const [open, setOpen] = useState(false), say = useSay();
  const flag = async (body: object, text: string) => { const r = await api(`/admin/users/${u.id}/flags`, { body }); say(r.ok ? text : sayError(r), !r.ok); reload(); };
  const facts: [string, string][] = [["Participaciones", num(u.ticketsOwned)], ["Premios", num(u.wins)], ["Gastó", `${num(u.lingotesSpent)} lingotes`], ["Recargó", u.spentUsd ? `${usd(u.spentUsd)} en ${u.topupCount} ${u.topupCount === 1 ? "pago" : "pagos"}` : "Nunca"], ["Invitó a", num(u.referralsCount)], ["Entra con", u.viaGoogle ? "Google" : "Contraseña"], ["Creó la cuenta", when(u.createdAt)], ["Última visita", u.lastSeenAt ? ago(u.lastSeenAt) : "Sin registro"], ["Recibe correos", u.emailAlerts ? "Sí" : "Se dio de baja"], ["País", u.country ?? "Sin indicar"]];
  return (
    <li>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3.5 py-3.5 text-left"><Avatar src={u.avatarUrl} name={u.nickname ?? u.email} size={40} gold={u.spentUsd > 0} />
        <span className="min-w-0 flex-1"><span className="block truncate font-bold text-slate-900">{u.nickname ?? "Sin apodo"}{u.role === "ADMIN" && <span className="ml-2 text-sm font-semibold text-emerald-800">Administrador</span>}{(!u.canChat || !u.canBuy) && <span className="ml-2 text-sm font-semibold text-red-700">{!u.canBuy ? "Sin compras" : "Sin chat"}</span>}</span><span className="block truncate text-sm text-slate-500">{u.email}</span></span>
        {u.sharedIp > 0 && <span className="hidden rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-gold-800 sm:inline">comparte con {u.sharedIp}</span>}<Lingotes n={u.balance} className="font-bold text-slate-900" /></button>
      {open && (
        <div className="space-y-5 pb-6 sm:pl-13.5"><dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-slate-500">{k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>)}</dl>
          {u.sharedIp > 0 && <Related id={u.id} />}
          <div className="flex flex-wrap gap-2.5">{u.username && <a href={`/u/${u.username}`} className="btn btn-sm btn-line">Ver perfil</a>}<Balance u={u} done={reload} /><Rename u={u} save={(nickname) => flag({ nickname }, "Apodo cambiado.")} />
            <Act run={() => flag({ canChat: !u.canChat }, u.canChat ? "Ya no puede escribir." : "Puede escribir de nuevo.")}>{u.canChat ? "Quitar el chat" : "Devolver el chat"}</Act>
            <Act ask={u.canBuy ? { title: "Bloquear las compras", text: `${u.nickname ?? u.email} no podrá participar en ningún sorteo hasta que lo desbloquees. Conserva su saldo y sus tickets.` } : undefined} run={() => flag({ canBuy: !u.canBuy }, u.canBuy ? "Compras bloqueadas." : "Puede participar de nuevo.")}>{u.canBuy ? "Bloquear compras" : "Desbloquear compras"}</Act></div></div>
      )}
    </li>
  );
}
function Related({ id }: { id: string }) {
  const { data } = useGet<{ related: any[] }>(`/admin/users/${id}/related`);
  return <div className="rounded-2xl bg-gold-50 px-5 py-4"><p className="font-bold text-slate-900">Usaron la misma conexión</p><ul className="mt-1.5 space-y-1 text-[0.9375rem] text-slate-700">{(data?.related ?? []).map((r) => <li key={r.id}>{r.nickname ?? "Sin apodo"}, {r.email}, creada {ago(r.createdAt)}</li>)}</ul></div>;
}
function Balance({ u, done }: { u: any; done: () => void }) {
  const [n, setN] = useState(String(u.balance));
  useEffect(() => setN(String(u.balance)), [u.balance]);
  const [note, setNote] = useState(""), say = useSay(), diff = Number(n) - u.balance;
  return <Act go={diff >= 0 ? `Sumar ${num(diff)}` : `Quitar ${num(-diff)}`} ask={{ title: "Cambiar el saldo", text: <><p>Queda anotado en sus movimientos y en el registro.</p><label className="mt-4 block font-semibold text-slate-900">Saldo final, en lingotes<input inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} className="field mt-1.5" /></label><label className="mt-4 block font-semibold text-slate-900">Motivo (lo ve la persona)<input value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} className="field mt-1.5" /></label></> }} run={async () => { const r = await api("/admin/set-balance", { body: { email: u.email, lingotes: Number(n), expected: u.balance, ...(note.trim() ? { note: note.trim() } : {}) } }); say(r.ok ? `Saldo: ${num(r.data.before)} a ${num(r.data.after)}.` : sayError(r), !r.ok); done(); }}>Cambiar saldo</Act>;
}
function Rename({ u, save }: { u: any; save: (n: string) => Promise<void> }) {
  const [n, setN] = useState(u.nickname ?? "");
  return <Act go="Guardar" ask={{ title: "Cambiar el apodo", text: <><p>Para apodos ofensivos. Se cambia en todo el sitio.</p><label className="mt-4 block font-semibold text-slate-900">Apodo<input value={n} maxLength={40} onChange={(e) => setN(e.target.value)} className="field mt-1.5" /></label></> }} run={() => save(n)}>Cambiar apodo</Act>;
}
