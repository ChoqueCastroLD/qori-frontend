import { useState } from "react";
import Field from "../ui/Field";
import { api } from "../../lib/api";
import { copyText, shareUrl } from "../../lib/links";
import { num, usd } from "../../lib/format";
import { Act, None, sayError, Stat, Table, useGet, useSay, Wait, when, amount, UNCLEAR } from "./kit";

/** Brands that bring people, paid per person who recharges. */
export default function Affiliates() {
  const { data, reload } = useGet<any[]>("/admin/affiliates"), { data: s } = useGet("/admin/referral-stats"), say = useSay();
  const [code, setCode] = useState(""), [name, setName] = useState(""), [note, setNote] = useState("");
  if (!data || !s) return <Wait />;
  const owed = data.reduce((t, a) => t + a.owedUsdCents, 0);
  return (
    <div className="space-y-12">
      <div className="grid grid-cols-2 gap-6 lg:grid-cols-4"><Stat label="Visitas por invitación" value={num(s.totalVisits)} /><Stat label="Registros con código" value={num(s.withCode)} note={`de ${num(s.totalUsers)} cuentas`} /><Stat label="De marcas / de usuarios" value={`${num(s.viaAffiliate)} / ${num(s.viaUser)}`} /><Stat label="Debes a marcas" value={usd(owed)} /></div>
      <section><h2 className="text-2xl font-extrabold text-slate-900">Marcas aliadas</h2><p className="mb-4 mt-1 text-slate-600">Cobran 0.50 dólares por cada persona que traen y recarga con dinero.</p>
        {data.length === 0 ? <None>Todavía no hay marcas.</None> : <ul className="space-y-3">{data.map((a) => <Brand key={a.id} a={a} reload={reload} />)}</ul>}
        <details className="card mt-4 p-5"><summary className="font-bold text-slate-900">Agregar una marca</summary><div className="mt-5 grid gap-4 sm:grid-cols-3"><Field label="Nombre" value={name} onChange={(e) => setName(e.target.value)} /><Field label="Código" value={code} hint="Minúsculas, números y guiones" onChange={(e) => setCode(e.target.value.toLowerCase())} /><Field label="Nota interna" value={note} onChange={(e) => setNote(e.target.value)} /></div><div className="mt-4"><Act className="btn btn-dark" disabled={!code || !name} run={async () => { const r = await api("/admin/affiliates", { body: { code, name, ...(note ? { note } : {}) } }); say(r.ok ? "Marca agregada." : sayError(r), !r.ok); if (r.ok) { setCode(""); setName(""); setNote(""); reload(); } }}>Agregar</Act></div></details></section>
      <section><h2 className="mb-3 text-2xl font-extrabold text-slate-900">Todos los códigos</h2>
        {s.unknown.length > 0 && <p className="mb-4 rounded-2xl bg-gold-50 px-5 py-4 text-slate-800"><strong>{num(s.unknownTotal)} registros llegaron con un código que no existe.</strong> Suele ser un enlace mal escrito: {s.unknown.map((x: any) => `${x.code} (${x.count})`).join(", ")}.</p>}
        <Table head={["Código", "De quién", "Visitas", "Registros", "Recargaron"]}>{s.topVisits.slice(0, 60).map((x: any) => <tr key={x.code}><td className="font-bold text-slate-900">{x.code}</td><td>{x.type === "affiliate" ? "Marca" : x.type === "user" ? "Usuario" : <span className="text-red-700">No existe</span>}</td><td className="nums">{num(x.visits)}</td><td className="nums">{num(x.registrations)}</td><td className="nums">{num(x.referidos)}</td></tr>)}</Table></section>
    </div>
  );
}

function Brand({ a, reload }: { a: any; reload: () => void }) {
  const [open, setOpen] = useState(false), [pay, setPay] = useState((a.owedUsdCents / 100).toFixed(2)), [copied, setCopied] = useState(false), say = useSay();
  const { data } = useGet(open ? `/admin/affiliates/${a.id}` : null), link = shareUrl("/", a.code);
  return (
    <li className="card p-5"><div className="flex flex-wrap items-center gap-x-8 gap-y-3"><div className="min-w-0 flex-1"><p className="font-bold text-slate-900">{a.name}{!a.active && <span className="ml-2 text-sm font-semibold text-slate-500">Inactiva</span>}</p><button type="button" onClick={async () => { if (await copyText(link)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } }} className="break-all text-left text-sm font-semibold text-emerald-800 hover:underline">{copied ? "Enlace copiado" : link}</button>{a.note && <p className="text-sm text-slate-500">{a.note}</p>}</div>
      <dl className="flex gap-6 text-right">{([["Visitas", num(a.visits)], ["Registros", num(a.signups)], ["Recargaron", num(a.validRefs)], ["Le debes", usd(a.owedUsdCents)]] as [string, string][]).map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt className="text-sm text-slate-500">{k}</dt><dd className="nums font-display text-xl font-extrabold text-slate-900">{v}</dd></div>)}</dl></div>
      <div className="mt-4 flex flex-wrap gap-2.5"><Act go={`Anotar ${pay} dólares`} ask={{ title: `Pago a ${a.name}`, text: <><p>Anota lo que ya le pagaste. Se resta de lo que le debes ({usd(a.owedUsdCents)}).</p><label className="mt-4 block font-semibold text-slate-900">Dólares<input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} className="field mt-1.5" /></label></> }} run={async () => { const paid = amount(pay); if (!paid) return say(UNCLEAR, true); const r = await api(`/admin/affiliates/${a.id}/payout`, { body: { usd: paid } }); say(r.ok ? "Pago anotado." : sayError(r), !r.ok); reload(); }}>Anotar un pago</Act>
        <Act run={async () => { const r = await api(`/admin/affiliates/${a.id}`, { method: "PATCH", body: { active: !a.active } }); say(r.ok ? "Guardado." : sayError(r), !r.ok); reload(); }}>{a.active ? "Desactivar" : "Activar"}</Act><button type="button" onClick={() => setOpen(!open)} className="btn btn-sm btn-line">{open ? "Ocultar personas" : "Ver personas"}</button></div>
      {open && (!data ? <p className="mt-4 text-slate-500">Cargando</p> : data.users.length === 0 ? <p className="mt-4 text-slate-600">Todavía nadie se registró con su enlace.</p> : <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-200">{data.users.map((u: any) => <li key={u.email} className="flex justify-between gap-4 py-2.5 text-[0.9375rem]"><span className="min-w-0 truncate">{u.nickname ?? "Sin apodo"} <span className="text-slate-500">{u.email}, {when(u.createdAt)}</span></span><span className={`shrink-0 font-semibold ${u.valid ? "text-emerald-800" : "text-slate-500"}`}>{u.valid ? `Recargó ${usd(u.spentUsdCents)}` : "Sin recargar"}</span></li>)}</ul>)}
    </li>
  );
}
