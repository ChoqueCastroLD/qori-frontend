import { useState, type SyntheticEvent } from "react";
import Avatar from "./ui/Avatar";
import { useEarlyInput } from "./ui/hooks";
import { api } from "../lib/api";
import { num } from "../lib/format";

interface Person { username: string | null; nickname: string | null; avatarUrl: string | null; createdAt: string; }
interface Found { found: true; type: "user" | "affiliate"; owner: { name: string | null; code: string; avatarUrl: string | null; username: string | null }; visits: number; count: number; boughtCount: number; bought: Person[]; notBought: Person[]; daily: { date: string; total: number; bought: number }[]; }

const name = (p: Person) => p.nickname ?? (p.username ? `@${p.username}` : "Usuario");
function People({ title, list }: { title: string; list: Person[] }) {
  if (!list.length) return null;
  return (
    <section><h4 className="mb-3 font-bold text-slate-900">{title} <span className="font-normal text-slate-500">({list.length})</span></h4>
      <ul className="flex flex-wrap gap-x-5 gap-y-3">{list.slice(0, 40).map((p, i) => <li key={i} className="flex items-center gap-2 text-[0.9375rem] font-semibold text-slate-800"><Avatar src={p.avatarUrl} name={name(p)} size={30} />{p.username ? <a href={`/u/${p.username}`} className="underline-offset-2 hover:underline">{name(p)}</a> : name(p)}</li>)}{list.length > 40 && <li className="self-center text-sm text-slate-500">y {list.length - 40} más</li>}</ul>
    </section>
  );
}

/** How any invitation code is doing: open to everyone, brands included. */
export default function ReferralLookup() {
  const [code, setCode] = useState("");
  const typed = useEarlyInput(setCode);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Found | null>(null);
  const [msg, setMsg] = useState("");

  async function search(e: SyntheticEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy(true); setMsg("");
    const r = await api(`/referrals/lookup?code=${encodeURIComponent(code.trim())}`);
    setBusy(false);
    setRes(r.ok && r.data.found ? r.data : null);
    if (!r.ok) setMsg(r.status === 429 ? "Hiciste muchas búsquedas seguidas. Espera un minuto." : "No se pudo buscar. Intenta de nuevo.");
    else if (!r.data.found) setMsg("Ese código no existe.");
  }
  const max = Math.max(1, ...(res?.daily ?? []).map((d) => d.total));
  return (
    <div>
      <form onSubmit={search} className="flex gap-2.5"><label htmlFor="codigo" className="sr-only">Código de invitación</label><input ref={typed} id="codigo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Escribe un código" autoCapitalize="off" autoCorrect="off" className="field" /><button disabled={busy || !code.trim()} aria-busy={busy} className="btn btn-dark min-h-[2.875rem]">Buscar</button></form>
      {msg && <p role="status" className="mt-3 text-sm font-medium text-slate-600">{msg}</p>}
      {res && (
        <div className="card animate-rise mt-6 space-y-8 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            <div className="flex min-w-0 flex-1 items-center gap-3.5"><Avatar src={res.owner.avatarUrl} name={res.owner.name ?? res.owner.code} size={48} gold={res.type === "affiliate"} /><div className="min-w-0"><p className="truncate text-lg font-bold text-slate-900">{res.owner.name ?? res.owner.username ?? res.owner.code}</p><p className="text-sm text-slate-500">{res.type === "affiliate" ? "Marca aliada" : "Usuario"}, código {res.owner.code}</p></div></div>
            <dl className="flex gap-7">{([["Visitas", res.visits], ["Registros", res.count], ["Compraron", res.boughtCount]] as [string, number][]).map(([k, v]) => <div key={k} className="flex flex-col-reverse"><dt className="text-sm text-slate-500">{k}</dt><dd className="font-display text-2xl font-extrabold text-slate-900">{num(v)}</dd></div>)}</dl>
          </div>
          {res.daily.some((d) => d.total > 0) && (
            <figure><figcaption className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600"><strong className="text-slate-900">Registros de los últimos 7 días</strong><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> compraron</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> todavía no</span></figcaption>
              <div className="flex h-32 items-end border-b border-slate-300">{res.daily.map((d) => <div key={d.date} title={`${d.total} registros, ${d.bought} compraron`} className="flex h-full flex-1 flex-col items-center justify-end gap-1"><span className="nums text-sm font-bold text-slate-900">{d.total || ""}</span><div className="flex w-6 flex-col justify-end gap-0.5 overflow-hidden rounded-t" style={{ height: `${(d.total / max) * 78}%` }}>{d.total > d.bought && <div className="bg-slate-300" style={{ flexGrow: d.total - d.bought }} />}{d.bought > 0 && <div className="bg-emerald-600" style={{ flexGrow: d.bought }} />}</div></div>)}</div>
              <div className="mt-1.5 flex text-xs text-slate-500">{res.daily.map((d) => <span key={d.date} className="nums flex-1 text-center">{Number(d.date.slice(8))}/{Number(d.date.slice(5, 7))}</span>)}</div>
            </figure>
          )}
          <People title="Se registraron y compraron" list={res.bought} />
          <People title="Se registraron y todavía no compran" list={res.notBought} />
          {res.count === 0 && <p className="text-slate-600">Todavía nadie se registró con este código.</p>}
        </div>
      )}
    </div>
  );
}
