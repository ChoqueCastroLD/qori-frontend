import { useEffect, useMemo, useState } from "react";
import Icon from "../Icon";
import Lingotes from "../ui/Lingotes";
import { useRestored } from "../ui/hooks";
import { api, need as ask } from "../../lib/api";
import { saveIntent } from "../../lib/intent";
import { num, unitName, usd } from "../../lib/format";

interface Pack { amountUsd: number; base: number; bonus: number; total: number; }
export const METHODS: Record<string, { label: string; hint: string; img: string }> = {
  PAYPAL: { label: "PayPal o tarjeta", hint: "Se acredita al instante", img: "/pay/paypal.svg" },
  CRYPTO: { label: "Cripto (USDT y más)", hint: "Se acredita al confirmarse en la red", img: "/pay/binance.svg" },
};
export const PAY_ERROR: Record<string, string> = {
  method_unavailable: "Ese medio de pago no está disponible ahora. Prueba con el otro.",
  paypal_not_configured: "PayPal no está disponible ahora. Prueba con cripto.",
  crypto_not_configured: "Cripto no está disponible ahora. Prueba con PayPal.",
  provider_error: "El medio de pago no respondió. No se cobró nada; intenta de nuevo.",
  too_many_requests: "Hiciste muchos intentos seguidos. Espera unos minutos.",
  network: "No hay conexión. Revisa tu internet e intenta de nuevo.",
};

/** Recharge without leaving the raffle: only what's needed to finish the
 * purchase, which resumes by itself when they come back from paying. */
export default function QuickTopup({ slug, kind, qty, comment, need }: { slug: string; kind: string; qty: number; comment: string; need: number }) {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [methods, setMethods] = useState<string[]>(["PAYPAL"]);
  const [sel, setSel] = useState<number | null>(null);
  const [method, setMethod] = useState("PAYPAL");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    let on = true;
    void ask<{ packages: Pack[]; methods: string[] }>("/topups/packages", () => on).then((r) => { if (on && r?.ok) { setPacks(r.data.packages); setMethods(r.data.methods); setMethod(r.data.methods[0] ?? "PAYPAL"); } });
    return () => { on = false; };
  }, []);
  useRestored(() => setBusy(false));

  const options = useMemo(() => {
    const enough = packs.filter((p) => p.total >= need);
    return enough.length ? enough.slice(0, 3) : packs.slice(-2);
  }, [packs, need]);
  const chosen = options.find((p) => p.amountUsd === sel) ?? options[0];

  async function pay() {
    if (!chosen) return;
    setBusy(true); setErr("");
    saveIntent({ slug, qty, comment });
    const r = await api("/topups", { body: { amountUsd: chosen.amountUsd, method } });
    if (r.ok && r.data.checkoutUrl) { location.href = r.data.checkoutUrl; return; }
    // No gateway: the deposit details are on the recharge page.
    if (r.ok) { sessionStorage.setItem("qori_deposit", JSON.stringify({ topupId: r.data.topup.id, usd: chosen.amountUsd, ...r.data.crypto })); location.href = "/recargar?manual=1"; return; }
    setErr(PAY_ERROR[r.error!] ?? "No se pudo iniciar el pago. Intenta de nuevo.");
    setBusy(false);
  }

  return (
    <div className="rounded-xl bg-slate-100 p-4">
      <p className="text-sm font-semibold text-slate-800">Te faltan <Lingotes n={need} className="font-bold" /> para {qty === 1 ? `tu ${unitName(kind, false)}` : `tus ${num(qty)} ${unitName(kind)}`}. Recarga y vuelves aquí mismo.</p>
      <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Monto a recargar">
        {options.length === 0 ? [0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200" />) : options.map((p) => {
          return (
            <button key={p.amountUsd} type="button" role="radio" aria-checked={p === chosen} onClick={() => setSel(p.amountUsd)} className="pick px-2 py-2.5 text-center">
              <span className="block font-display text-lg font-extrabold text-slate-900">{usd(p.amountUsd)}</span>
              <Lingotes n={p.total} className="text-xs font-semibold text-emerald-800" />
            </button>
          );
        })}
      </div>
      {methods.length > 1 && (
        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Medio de pago">
          {methods.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)} className="pick flex min-h-11 items-center justify-center gap-2 px-2 text-xs font-semibold text-slate-800">
              <img src={METHODS[m]?.img} alt="" className="h-4.5 w-auto" /> {m === "PAYPAL" ? "o tarjeta" : "Cripto"}
            </button>
          ))}
        </div>
      )}
      {err && <p role="alert" className="note note-bad shake mt-3 bg-white">{err}</p>}
      <button type="button" onClick={pay} disabled={busy || !chosen} aria-busy={busy} className="btn btn-lg btn-primary mt-3 w-full px-3">Recargar {chosen ? usd(chosen.amountUsd) : ""} y participar <Icon name="arrow-right" className="h-4 w-4" />{busy && <span className="sr-only">Abriendo el pago</span>}</button>
    </div>
  );
}
