import { useEffect, useState } from "react";
import Icon from "./Icon";
import Lingotes from "./ui/Lingotes";
import Field from "./ui/Field";
import { useMe, useRestored } from "./ui/hooks";
import { METHODS, PAY_ERROR } from "./raffle/QuickTopup";
import { api, getMe, need, refreshMe, type Raffle } from "../lib/api";
import { copyText } from "../lib/links";
import { clearIntent, intentHref, readIntent } from "../lib/intent";
import { lingotesToUsd, num, usd } from "../lib/format";
import { openByClosing, subscribeRaffles, type RaffleLite } from "../lib/rafflesStore";
import { serverNow } from "../lib/time";
import { celebrate, toast } from "../lib/toast";

interface Pack { amountUsd: number; base: number; bonus: number; total: number; }
interface Manual { topupId: string; asset: string; network: string; address: string | null; payId: string | null; amountUsdt: number; }
const START = 500;

type Notice = { tone: "ok" | "wait" | "warn"; text: string };
function noticeFrom(q: URLSearchParams): Notice | null {
  const pp = q.get("pp"), cr = q.get("crypto"), other = q.get("mp") ?? q.get("flow");
  if (pp === "success" || other === "success") return { tone: "ok", text: "Recarga lista. Tus lingotes ya están en tu saldo." };
  if (cr === "success") return { tone: "wait", text: "Recibimos tu pago. Los lingotes se acreditan solos cuando la red lo confirme, normalmente en unos minutos. Te avisaremos por correo." };
  if (pp === "pending" || other === "pending") return { tone: "wait", text: "PayPal está revisando tu pago. En cuanto lo libere se acreditan tus lingotes y te avisamos por correo." };
  if (pp === "cancel" || cr === "cancel") return { tone: "warn", text: "Cancelaste el pago. No se cobró nada." };
  if (pp === "failure" || other === "failure") return { tone: "warn", text: "El pago no se completó y no se cobró nada. Puedes intentar otra vez." };
  return null;
}

/** Buy lingotes: choose how much, choose how, pay. */
export default function Recharge() {
  const me = useMe();
  const [packs, setPacks] = useState<Pack[]>([]);
  const [methods, setMethods] = useState<string[]>([]);
  const [promo, setPromo] = useState(false);
  const [sel, setSel] = useState(START);
  const [method, setMethod] = useState("PAYPAL");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [manual, setManual] = useState<Manual | null>(null);
  const [raffles, setRaffles] = useState<RaffleLite[]>([]);

  useRestored(() => { setBusy(false); refreshMe(); });

  useEffect(() => {
    let on = true;
    const q = new URLSearchParams(location.search), n = noticeFrom(q);
    setNotice(n);
    if (q.has("manual")) { try { const m = JSON.parse(sessionStorage.getItem("qori_deposit")!); setSel(m.usd); setManual(m); } catch { /* nothing pending */ } }
    if (q.size) history.replaceState(history.state, "", location.pathname);
    if (n?.tone === "ok") window.setTimeout(() => celebrate(document.querySelector("[data-notice]")), 400);
    if (n?.tone === "ok" || n?.tone === "wait") {
      refreshMe();
      // They were in the middle of entering a raffle: take them back to it, if
      // there is still something to go back to.
      const intent = readIntent();
      if (intent) void need<Raffle>(`/raffles/${intent.slug}`, () => on).then((r) => {
        const x = r?.ok ? r.data : null;
        if (!on) return;
        if (x?.status === "OPEN" && !x.blocked && (!x.closesAt || Date.parse(x.closesAt) > serverNow())) return location.replace(intentHref(intent.slug, q.get("pp") === "pending" ? "revision" : n.tone === "ok" ? "cuenta" : "pago")); // ok: it's already in the balance
        clearIntent();
        if (x) setNotice({ ...n, text: `${n.text} ${x.title} ya no recibe participantes, pero te sirven para cualquier otro sorteo.` });
      });
    }
    void need<{ packages: Pack[]; methods: string[]; promo: boolean }>("/topups/packages", () => on).then((r) => {
      if (!on || !r?.ok) return;
      setPacks(r.data.packages); setMethods(r.data.methods); setPromo(r.data.promo); setMethod(q.has("manual") ? "CRYPTO" : (r.data.methods[0] ?? "PAYPAL"));
    });
    const off = subscribeRaffles((rs) => setRaffles(openByClosing(rs)));
    return () => { on = false; off(); };
  }, []);
  useEffect(() => { if (me === null) location.replace(`/entrar?next=${encodeURIComponent("/recargar")}`); }, [me]);

  const pack = packs.find((p) => p.amountUsd === sel);

  async function pay() {
    setBusy(true); setErr("");
    const r = await api("/topups", { body: { amountUsd: sel, method } });
    if (r.ok && r.data.checkoutUrl) { location.href = r.data.checkoutUrl; return; }
    if (r.ok && r.data.crypto) setManual({ topupId: r.data.topup.id, ...r.data.crypto });
    else setErr(PAY_ERROR[r.error!] ?? "No se pudo iniciar el pago. Intenta de nuevo.");
    setBusy(false);
  }

  if (!me) return <div className="wrap max-w-5xl py-10"><div className="skeleton h-12 w-64" /><div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 7 }, (_, i) => <div key={i} className="skeleton h-24" />)}</div></div>;

  return (
    <div className="wrap max-w-5xl pt-7 sm:pt-12">
      <h1 className="t-display animate-rise text-slate-900">Recargar lingotes</h1>
      <p className="animate-rise mt-3 text-lg text-slate-600">Tienes <Lingotes n={me.balance} className="font-bold text-slate-900" />. Cada dólar son 10 lingotes.</p>
      {notice && <p role="status" data-notice className={`note animate-rise mt-6 ${notice.tone === "ok" ? "note-ok" : "note-wait"}`}><Icon name={notice.tone === "ok" ? "check-circle" : notice.tone === "wait" ? "clock" : "info"} className="h-5 w-5" />{notice.text}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_21rem] lg:gap-10">
        <div>
          <h2 id="cuanto" className="t-heading text-slate-900">¿Cuánto?</h2>
          <div role="radiogroup" aria-labelledby="cuanto" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {packs.length === 0 ? Array.from({ length: 7 }, (_, i) => <div key={i} className="skeleton h-24" />) : packs.map((p) => {
              const on = sel === p.amountUsd;
              return (
                <button key={p.amountUsd} type="button" role="radio" aria-checked={on} onClick={() => { setSel(p.amountUsd); setManual(null); }} className="pick px-4 py-3.5 max-sm:last:odd:col-span-2">
                  {promo && p.bonus > 0 && <span className="tag absolute -top-2.5 right-3 bg-emerald-700 text-white">El doble</span>}
                  <span className="block font-display text-2xl font-extrabold text-slate-900">{usd(p.amountUsd)}</span>
                  <Lingotes n={p.total} className="mt-1 font-semibold text-emerald-800" />
                  {p.bonus > 0 && !promo && <span className="mt-0.5 block text-xs font-semibold text-emerald-800">{num(p.bonus)} de regalo</span>}
                </button>
              );
            })}
          </div>

          <h2 id="como" className="t-heading mt-10 text-slate-900">¿Cómo pagas?</h2>
          <div role="radiogroup" aria-labelledby="como" className="mt-4 grid gap-3 sm:grid-cols-2">
            {methods.map((m) => (
              <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => { setMethod(m); setManual(null); }} className="pick flex items-center gap-4 px-4 py-4">
                <img src={METHODS[m]?.img} alt="" className="h-7 w-14 object-contain" />
                <span><strong className="block text-slate-900">{METHODS[m]?.label ?? m}</strong><span className="text-sm text-slate-600">{METHODS[m]?.hint}</span></span>
              </button>
            ))}
          </div>
          {manual && <ManualDeposit info={manual} />}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card overflow-hidden">
            <div className="p-5 sm:p-6">
              <p className="t-label text-slate-500">Recibes</p>
              <p key={pack?.total} className="pop-in mt-1.5 origin-left font-display text-5xl font-extrabold leading-none text-slate-900"><Lingotes n={pack?.total ?? 0} /></p>
              {raffles.length > 0 && pack && (
                <div className="mt-5"><p className="t-label text-slate-500">Te alcanza para</p>
                  <ul className="mt-2 space-y-1.5 text-[0.9375rem]">{raffles.filter((r) => r.ticketPrice > 0).slice(0, 4).map((r) => <li key={r.slug} className="flex justify-between gap-3"><span className="truncate text-slate-600">{r.title}</span><strong className="nums shrink-0 text-slate-900">{num(Math.floor(pack.total / r.ticketPrice))} {r.kind === "BINGO" ? "tarjetas" : "tickets"}</strong></li>)}</ul>
                </div>
              )}
            </div>
            <div className="border-t border-dashed border-slate-200 p-5 sm:p-6">
              {err && <p role="alert" className="note note-bad shake mb-3">{err}</p>}
              <button type="button" onClick={pay} disabled={busy || !pack || !!manual} aria-busy={busy} className="btn btn-lg btn-primary w-full">{`Pagar ${usd(sel)}`}{busy && <span className="sr-only">Abriendo el pago</span>}</button>
              <p className="mt-3 text-center text-xs text-balance text-slate-500"><Icon name="lock" className="mr-1 inline h-3.5 w-3.5 align-[-0.15em]" />{method === "PAYPAL" ? "Pagas en PayPal. No vemos los datos de tu tarjeta." : "Pagas en la pasarela cripto, desde tu billetera."}</p>
            </div>
          </div>
          <p className="mt-5 px-1 text-sm leading-relaxed text-slate-500">Los lingotes sirven para participar y no se retiran en efectivo. Si un sorteo se cancela, vuelven a tu saldo. {num(100)} lingotes equivalen a {lingotesToUsd(100)}.</p>
        </aside>
      </div>
    </div>
  );
}

/** Direct crypto deposit, reviewed by a person (only when no gateway is set). */
function ManualDeposit({ info }: { info: Manual }) {
  const [proof, setProof] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  if (sent) return <p className="note note-ok animate-rise mt-6">Recibimos tu comprobante. Lo revisamos y te avisamos por correo en cuanto se acrediten tus lingotes.</p>;
  const rows = ([["Monto exacto", `${info.amountUsdt} USDT`], ["Binance Pay ID", info.payId], ["Red", info.address ? info.network : null], ["Dirección", info.address]] as [string, string | null][]).filter((r) => r[1]) as [string, string][];
  return (
    <div className="card mt-6 p-5">
      <h3 className="t-heading text-slate-900">Envía el pago y pega el comprobante</h3>
      <dl className="mt-3 divide-y divide-slate-200">{rows.map(([k, v]) => <div key={k} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><dt className="text-sm text-slate-500">{k}</dt><dd className="break-all font-semibold text-slate-900">{v}</dd></div><button type="button" onClick={async () => { if (await copyText(v)) { setCopied(k); toast(`${k}: copiado`); setTimeout(() => setCopied(""), 1500); } }} className="btn btn-sm btn-line"><Icon name={copied === k ? "check" : "copy"} className="h-4 w-4" /> Copiar</button></div>)}</dl>
      {info.address && <p className="note note-bad mt-2">Envía solo USDT por la red {info.network}. Otra moneda u otra red se pierde sin remedio.</p>}
      <div className="mt-4"><Field label="ID de la transacción" value={proof} onChange={(e) => setProof(e.target.value)} error={err} placeholder="Pega aquí el ID o el enlace" /></div>
      <button type="button" disabled={proof.trim().length < 4} onClick={async () => { const r = await api(`/topups/${info.topupId}/proof`, { body: { proofUrl: proof.trim() } }); if (r.ok) { setSent(true); void getMe(true); } else setErr("No se pudo enviar. Intenta de nuevo."); }} className="btn btn-primary mt-4 w-full">Ya pagué</button>
    </div>
  );
}
