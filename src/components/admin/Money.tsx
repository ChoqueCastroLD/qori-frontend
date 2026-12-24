import { useState } from "react";
import Field from "../ui/Field";
import { api } from "../../lib/api";
import { num, usd } from "../../lib/format";
import { Act, None, sayError, Stat, Table, useGet, useSay, Wait, when, amount, UNCLEAR } from "./kit";

const METHOD: Record<string, string> = { MERCADOPAGO: "MercadoPago", PAYPAL: "PayPal", YAPE: "Yape", PLIN: "Plin", TRANSFER: "Transferencia", CRYPTO: "Cripto", FLOW: "Flow", DIRECTO: "Directo" };
const STATE: Record<string, [string, string]> = { PAID: ["Pagado", "text-emerald-800"], PENDING: ["Sin pagar", "text-gold-700"], FAILED: ["No completado", "text-slate-500"], REFUNDED: ["Devuelto", "text-slate-500"] };
const link = (s: string) => /^https?:\/\//i.test(s);

export default function Money() {
  const pend = useGet<any[]>("/admin/topups?status=PENDING"), all = useGet("/admin/purchases"), say = useSay(), [q, setQ] = useState(""), [paidOnly, setPaidOnly] = useState(true);
  if (!pend.data || !all.data) return <Wait />;
  const manual = pend.data.filter((t) => ["CRYPTO", "YAPE", "PLIN", "TRANSFER"].includes(t.method) && t.proofUrl), t = all.data.totals, term = q.trim().toLowerCase();
  const rows = all.data.purchases.filter((p: any) => (!paidOnly || p.status === "PAID") && (!term || [p.user?.email, p.user?.nickname, p.id].some((s: string | null) => s?.toLowerCase().includes(term))));
  const settle = async (id: string, what: "confirm" | "reject") => { const r = await api(`/admin/topups/${id}/${what}`, { method: "POST" }); say(r.ok ? (what === "confirm" ? "Pago confirmado y lingotes acreditados." : "Pago rechazado.") : sayError(r), !r.ok); pend.reload(); all.reload(); };
  return (
    <div className="space-y-12">
      {manual.length > 0 && <section><h2 className="text-2xl font-extrabold text-slate-900">Por revisar</h2><p className="mb-4 mt-1 text-slate-600">Comprueba que el dinero llegó a tu cuenta antes de confirmar.</p>
        <ul className="grid gap-4 lg:grid-cols-2">{manual.map((x) => <li key={x.id} className="card p-5"><p className="font-display text-2xl font-extrabold text-slate-900">{usd(x.amountUsd)} <span className="font-sans text-base font-semibold text-slate-500">con {METHOD[x.method]}, {num(x.lingotes)} lingotes</span></p><p className="mt-1 text-slate-600">{x.user?.nickname}, {x.user?.email}. {when(x.createdAt)}</p><p className="mt-3 break-all rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800">{link(x.proofUrl) ? <a href={x.proofUrl} target="_blank" rel="noreferrer" className="font-bold text-emerald-800 underline">Ver comprobante</a> : x.proofUrl}</p>
          <div className="mt-4 flex gap-2.5"><Act className="btn btn-primary flex-1" ask={{ title: `Acreditar ${num(x.lingotes)} lingotes`, text: `¿Ya viste los ${usd(x.amountUsd)} en tu cuenta? Se suman al saldo de ${x.user?.email} y recibe un correo.` }} go="Sí, acreditar" run={() => settle(x.id, "confirm")}>Confirmar</Act><Act className="btn btn-line" ask={{ title: "Rechazar el pago", text: "Queda como no completado. No se acredita nada." }} go="Rechazar" run={() => settle(x.id, "reject")}>Rechazar</Act></div></li>)}</ul></section>}
      <section><div className="grid grid-cols-2 gap-6 lg:grid-cols-4"><Stat label="Cobrado" value={usd(t.grossUsd)} note={`${num(t.count)} pagos`} /><Stat label="Comisiones" value={usd(t.feeUsd)} note={t.avgFeePct != null ? `${(t.avgFeePct * 100).toFixed(1)} % en promedio` : undefined} /><Stat label="Te queda" value={usd(t.netUsd)} note={t.missingFee ? `faltan ${t.missingFee} comisiones por leer` : undefined} /><Stat label="Lingotes vendidos" value={num(t.lingotes)} /></div></section>
      <Direct done={all.reload} />
      <section><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold text-slate-900">Pagos</h2><label className="flex items-center gap-2 font-semibold text-slate-700"><input type="checkbox" checked={paidOnly} onChange={(e) => setPaidOnly(e.target.checked)} className="h-5 w-5 accent-emerald-700" /> Solo los completados</label></div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por correo o apodo" aria-label="Buscar pagos" className="field mb-3 max-w-md" />
        {rows.length === 0 ? <None>No hay pagos que coincidan.</None> : <Table head={["Quién", "Pagó", "Comisión", "Queda", "Lingotes", "Estado", "Cuándo"]}>{rows.slice(0, 200).map((p: any) => <tr key={p.id}><td>{p.user?.nickname ?? "Usuario"}<span className="block text-sm text-slate-500">{p.user?.email}</span></td><td className="nums whitespace-nowrap font-bold text-slate-900">{usd(p.amountUsd)}<span className="block text-sm font-normal text-slate-500">{METHOD[p.method] ?? p.method}</span></td><td className="nums">{p.feeUsd != null ? usd(p.feeUsd) : ""}</td><td className="nums">{p.netUsd != null ? usd(p.netUsd) : ""}</td><td className="nums">{num(p.lingotes)}</td><td className={`whitespace-nowrap font-semibold ${STATE[p.status]?.[1]}`}>{STATE[p.status]?.[0] ?? p.status}</td><td className="whitespace-nowrap text-sm">{when(p.confirmedAt ?? p.createdAt)}</td></tr>)}</Table>}</section>
    </div>
  );
}

/** Money received outside the site: record it and credit the lingotes. */
function Direct({ done }: { done: () => void }) {
  const [who, setWho] = useState(""), [money, setMoney] = useState(""), [ling, setLing] = useState(""), say = useSay();
  const usdIn = amount(money), cents = Math.round((usdIn ?? 0) * 100), lingotes = Number(ling) || Math.round(cents / 10), ok = who.trim() && cents > 0 && lingotes > 0;
  return (
    <details className="card group p-5"><summary className="flex items-center justify-between font-bold text-slate-900">Registrar un pago recibido fuera del sitio <span className="text-emerald-800 group-open:hidden">Abrir</span></summary>
      <div className="mt-5 grid gap-4 sm:grid-cols-3"><Field label="Correo o @usuario" value={who} onChange={(e) => setWho(e.target.value)} /><Field label="Dólares recibidos" inputMode="decimal" value={money} error={money.trim() && usdIn === null ? UNCLEAR : undefined} onChange={(e) => setMoney(e.target.value)} /><Field label="Lingotes a acreditar" inputMode="numeric" value={ling} placeholder={cents > 0 ? String(Math.round(cents / 10)) : ""} onChange={(e) => setLing(e.target.value.replace(/\D/g, ""))} /></div>
      <div className="mt-4"><Act disabled={!ok} className="btn btn-dark" ask={{ title: "Registrar el pago", text: `Se anota un ingreso de ${usd(cents || 0)} y se suman ${num(lingotes || 0)} lingotes a ${who}.` }} go="Registrar y acreditar" run={async () => { const w = who.trim(), r = await api("/admin/topups/direct", { body: { ...(w.includes("@") && !w.startsWith("@") ? { email: w } : { username: w.replace(/^@/, "") }), amountUsd: cents, lingotes } }); if (r.ok) { say("Pago registrado."); setWho(""); setMoney(""); setLing(""); done(); } else say(r.error === "not_found" ? "No hay ninguna cuenta con ese correo o usuario." : sayError(r), true); }}>Registrar</Act></div>
    </details>
  );
}
