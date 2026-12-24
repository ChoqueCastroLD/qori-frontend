import { useState } from "react";
import Icon from "../Icon";
import Lingotes from "../ui/Lingotes";
import { num, usd } from "../../lib/format";
import { timeLeft } from "../../lib/time";
import { Stat, useGet, Wait } from "./kit";
import type { Tab } from "./Admin";

/** First what needs a person, then how things are going. */
export default function Overview({ go }: { go: (t: Tab) => void }) {
  const { data: m } = useGet("/admin/metrics"), { data: g } = useGet("/admin/growth"), { data: raffles } = useGet<any[]>("/admin/raffles"), { data: manual } = useGet<any[]>("/admin/topups?status=PENDING");
  if (!m || !g || !raffles || !manual) return <Wait />;
  const toReview = manual.filter((t) => ["CRYPTO", "YAPE", "PLIN", "TRANSFER"].includes(t.method) && t.proofUrl);
  const soon = raffles.filter((r) => r.status === "OPEN" && !r.blocked && r.closesAt).sort((a, b) => a.closesAt.localeCompare(b.closesAt));
  const sold = (r: any) => (r.kind === "BINGO" ? r._count.bingoCards : r._count.tickets);
  const short = soon.filter((r) => sold(r) < r.minTickets && new Date(r.closesAt).getTime() - Date.now() < 24 * 3600_000);
  const todo: [string, string, Tab][] = [
    ...(m.winners.pending ? [["trophy", `${m.winners.pending} ${m.winners.pending === 1 ? "premio por entregar" : "premios por entregar"}`, "premios"] as [string, string, Tab]] : []),
    ...(toReview.length ? [["wallet", `${toReview.length} ${toReview.length === 1 ? "pago por revisar" : "pagos por revisar"}`, "recargas"] as [string, string, Tab]] : []),
    ...short.map((r) => ["clock", `A ${r.title} le faltan ${r.minTickets - sold(r)} para el mínimo y cierra en ${timeLeft(r.closesAt)}`, "sorteos"] as [string, string, Tab]),
    ...(!soon.length ? [["ticket", "No hay ningún sorteo abierto", "sorteos"] as [string, string, Tab]] : []),
  ];
  const money = m.money, pct = (a: number, b: number) => `${b ? ((a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0) : 0} %`;
  const funnel: [string, number][] = [["Crearon cuenta", g.totalUsers], ["Participaron al menos una vez", g.buyers], ["Recargaron con dinero", g.rechargers], ["Recargaron dos veces o más", g.repeatRechargers]];
  return (
    <div className="space-y-12">
      <section><h2 className="text-2xl font-extrabold text-slate-900">{todo.length ? "Por hacer" : "Todo al día"}</h2>
        {todo.length ? <ul className="mt-4 space-y-2.5">{todo.map(([icon, text, tab]) => <li key={text}><button type="button" onClick={() => go(tab)} className="flex w-full items-center gap-4 rounded-2xl bg-gold-50 px-5 py-4 text-left font-bold text-slate-900 hover:bg-gold-100"><Icon name={icon} className="h-5.5 w-5.5 text-gold-700" /><span className="flex-1">{text}</span><Icon name="chevron-right" className="h-5 w-5 text-slate-500" /></button></li>)}</ul> : <p className="mt-2 text-slate-600">No hay premios ni pagos esperando.</p>}
      </section>
      <section><h2 className="mb-5 text-2xl font-extrabold text-slate-900">Dinero</h2>
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4"><Stat label="Entró en recargas" value={usd(money.revenueUsdCents)} note={`${num(money.topups)} pagos`} /><Stat label="Salió en premios" value={usd(money.prizeAwardedUsdCents)} note={`${num(m.raffles.drawn)} sorteos`} /><Stat label="Diferencia" value={`${money.grossMarginUsdCents < 0 ? "−" : ""}${usd(Math.abs(money.grossMarginUsdCents))}`} note="sin contar comisiones" /><Stat label="Lingotes en saldos" value={<Lingotes n={money.lingotesCirculating} />} note={`equivalen a ${usd(money.lingotesCirculating * 10)}`} /></div>
      </section>
      <section><h2 className="mb-5 text-2xl font-extrabold text-slate-900">Gente</h2>
        <div className="grid grid-cols-2 gap-6 lg:grid-cols-4"><Stat label="Cuentas" value={num(m.users.total)} note={`${num(m.users.new7d)} nuevas esta semana`} /><Stat label="Activas esta semana" value={num(m.users.active7d)} note={pct(m.users.active7d, m.users.total)} /><Stat label="Reciben correos" value={num(m.users.total - m.users.optedOut)} note={`${num(m.users.optedOut)} se dieron de baja`} /><Stat label="Dispositivos con avisos" value={num(m.users.devices)} /></div>
        <div className="mt-10 grid gap-12 lg:grid-cols-2">
          <NewUsers days={g.newUsersByDay} total={g.newLast30} />
          <figure><figcaption className="font-bold text-slate-900">Hasta dónde llegan</figcaption><ul className="mt-4 space-y-4">{funnel.map(([label, n], i) => <li key={label}><div className="flex justify-between gap-4 text-[0.9375rem]"><span className="text-slate-600">{label}</span><span className="nums font-bold text-slate-900">{num(n)}{i > 0 && <span className="ml-2 font-normal text-slate-500">{pct(n, g.totalUsers)}</span>}</span></div><div className="mt-1.5 h-3 bg-slate-100"><div className="h-full rounded-r bg-emerald-600" style={{ width: `${g.totalUsers ? Math.max(0.5, (n / g.totalUsers) * 100) : 0}%` }} /></div></li>)}</ul></figure>
        </div>
      </section>
    </div>
  );
}

function NewUsers({ days, total }: { days: { date: string; count: number }[]; total: number }) {
  const [on, setOn] = useState<number | null>(null), [table, setTable] = useState(false);
  const max = Math.max(1, ...days.map((d) => d.count)), peak = days.findIndex((d) => d.count === max), day = (s: string) => new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(s));
  const label = (i: number) => on === i || (on === null && (i === peak || i === days.length - 1));
  return (
    <figure><figcaption className="flex items-baseline justify-between gap-4"><span className="font-bold text-slate-900">Cuentas nuevas por día <span className="font-normal text-slate-500">({num(total)} en 30 días)</span></span><button type="button" onClick={() => setTable(!table)} className="text-sm font-bold text-emerald-800 hover:underline">{table ? "Ver gráfico" : "Ver tabla"}</button></figcaption>
      {table ? <div className="scrollbar-thin mt-4 max-h-48 overflow-y-auto"><table className="w-full text-[0.9375rem]"><tbody>{days.slice().reverse().map((d) => <tr key={d.date} className="border-b border-slate-100"><td className="py-1.5 text-slate-600">{day(d.date)}</td><td className="nums py-1.5 text-right font-bold text-slate-900">{d.count}</td></tr>)}</tbody></table></div> : (
        <><div className="relative mt-4 flex h-44 items-end border-b border-slate-300 pt-6" onMouseLeave={() => setOn(null)}>{days.map((d, i) => <button key={d.date} type="button" onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} aria-label={`${day(d.date)}: ${d.count}`} className="relative flex h-full flex-1 cursor-default items-end justify-center px-px">{label(i) && <span className="nums absolute z-10 whitespace-nowrap rounded bg-white px-1 text-xs font-bold text-slate-900" style={{ bottom: `calc(${(d.count / max) * 100}% + 3px)` }}>{on === i ? `${day(d.date)}: ${d.count}` : d.count}</span>}<span className={`w-full max-w-6 rounded-t ${on === i ? "bg-emerald-800" : "bg-emerald-600"}`} style={{ height: `${(d.count / max) * 100}%` }} /></button>)}</div>
          <div className="mt-1.5 flex justify-between text-xs text-slate-500"><span>{day(days[0].date)}</span><span>hoy</span></div></>
      )}
    </figure>
  );
}
