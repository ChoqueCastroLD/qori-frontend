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
      <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-3">
        {shown.map((p, i) => {
          const name = p.nickname || (p.username ? `@${p.username}` : "Anónimo");
          const inner = <><Avatar src={p.avatarUrl} name={name} size={32} gold={p.suertudo} /><span className="min-w-0 flex-1 truncate">{name}</span>{p.tickets != null && <span className="nums shrink-0 text-sm font-bold text-slate-500">{p.tickets}</span>}</>;
          const cls = "flex min-h-11 items-center gap-2.5 text-[0.9375rem] font-semibold text-slate-800";
          return <li key={`${p.username ?? name}-${i}`} className="min-w-0">{p.username ? <a href={`/u/${p.username}`} className={`${cls} transition-colors hover:text-emerald-800`}>{inner}</a> : <span className={cls}>{inner}</span>}</li>;
        })}
      </ul>
      {!all && d.participants.length > FIRST && <button type="button" onClick={() => setAll(true)} className="btn btn-line mt-4">Ver los {num(d.participants.length)}</button>}
    </>
  );
}
