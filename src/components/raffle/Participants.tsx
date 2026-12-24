import { useEffect, useRef, useState } from "react";
import Avatar from "../ui/Avatar";
import { api } from "../../lib/api";
import { live } from "../../lib/live";
import { num, units } from "../../lib/format";

interface Person { username: string | null; nickname: string | null; avatarUrl: string | null; tickets: number | null; suertudo: boolean; }
export interface PeopleData { count: number; totalTickets: number; hideCounts: boolean; participants: Person[]; }

const FIRST = 24;

/** Who is in. Server-rendered, then kept current as people join. */
export default function Participants({ slug, kind, initial }: { slug: string; kind: string; initial: PeopleData }) {
  const [d, setD] = useState(initial);
  const [all, setAll] = useState(false);
  const queued = useRef(0);
  useEffect(() => live().on((e) => {
    if (!("sold" in e) || e.slug !== slug) return;
    window.clearTimeout(queued.current); // a burst of sales is one refresh
    queued.current = window.setTimeout(async () => { const r = await api<PeopleData>(`/raffles/${slug}/participants`); if (r.ok) setD(r.data); }, 1200);
  }), [slug]);

  if (!d.count) return <p className="text-slate-600">Todavía no hay nadie. Puedes ser la primera persona en entrar.</p>;
  const shown = all ? d.participants : d.participants.slice(0, FIRST);
  return (
    <>
      <p className="text-slate-600"><strong className="nums text-slate-900">{num(d.count)}</strong> {d.count === 1 ? "persona" : "personas"} con <strong className="nums text-slate-900">{units(d.totalTickets, kind)}</strong>.{d.hideCounts && " Cuántos tiene cada quien se muestra al sortear."}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {shown.map((p, i) => {
          const name = p.nickname || (p.username ? `@${p.username}` : "Anónimo");
          const inner = <><Avatar src={p.avatarUrl} name={name} size={28} gold={p.suertudo} /><span className="max-w-36 truncate">{name}</span>{p.tickets != null && <span className="nums rounded-full bg-white px-1.5 text-xs font-bold text-slate-600">{p.tickets}</span>}</>;
          const cls = "flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-3 text-sm font-medium text-slate-800";
          return <li key={`${p.username ?? name}-${i}`}>{p.username ? <a href={`/u/${p.username}`} className={`${cls} transition hover:bg-slate-200`}>{inner}</a> : <span className={cls}>{inner}</span>}</li>;
        })}
        {!all && d.participants.length > FIRST && <li><button type="button" onClick={() => setAll(true)} className="rounded-full px-3 py-1.5 text-sm font-bold text-emerald-800 hover:bg-emerald-50">Ver los {num(d.participants.length)}</button></li>}
      </ul>
    </>
  );
}
