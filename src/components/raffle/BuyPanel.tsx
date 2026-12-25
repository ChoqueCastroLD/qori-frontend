import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "../Icon";
import Lingotes from "../ui/Lingotes";
import NotifyMe from "../ui/NotifyMe";
import Share from "../ui/Share";
import QuickTopup from "./QuickTopup";
import MyCards from "./MyCards";
import { useMe } from "../ui/hooks";
import { api, need, newId, refreshMe } from "../../lib/api";
import { live } from "../../lib/live";
import { loginHref, calendarHref } from "../../lib/links";
import { clearIntent, intentHref, readIntent, saveIntent, type From } from "../../lib/intent";
import { watchSelling } from "../../lib/rafflesStore";
import { num, odds, unitName, units } from "../../lib/format";
import { celebrate } from "../../lib/toast";

export interface PanelRaffle {
  slug: string; kind: "SHOW" | "BINGO"; title: string; ticketPrice: number; maxPerUser: number | null;
  total: number; sold: number; paidOnly: boolean; winners: number; closesAt: string | null;
}
interface Mine { numbers: number[]; hasPaid: boolean; balance: number; canBuy: boolean; }

const BUY_ERROR: Record<string, string> = {
  insufficient_funds: "No te alcanzan los lingotes.",
  sold_out: "Ya no quedan suficientes. Baja la cantidad.",
  per_user_limit: "Pasaste el máximo por persona.",
  requires_paid_user: "Este sorteo es solo para Suertudos: recarga una vez para participar.",
  buy_disabled: "Tu cuenta no puede participar por ahora. Escríbenos a support@qori.cc.",
  raffle_blocked: "Este sorteo está en pausa por el momento.",
  raffle_not_open: "La venta de este sorteo ya cerró.",
  too_fast: "Vas muy rápido. Espera unos segundos.",
  unauthenticated: "Tu sesión se cerró. Entra otra vez y sigues donde estabas.",
};
const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));

/** Take part in a raffle: from the first visit to holding the tickets. `guest`
 * comes from the server, so whoever isn't signed in sees it all at once;
 * `draft` is an admin's preview, which isn't on sale. */
export default function BuyPanel({ raffle: r, guest, draft }: { raffle: PanelRaffle; guest: boolean; draft: boolean }) {
  const me = useMe(guest);
  const bingo = r.kind === "BINGO";
  const free = r.ticketPrice === 0;
  const [mine, setMine] = useState<Mine | null>(null);
  const [sold, setSold] = useState(r.sold);
  const [qty, setQty] = useState(1);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [got, setGot] = useState<number[] | null>(null);
  const [from, setFrom] = useState<From | "tarde" | null>(null); // where they come back from
  const [selling, setSelling] = useState<"open" | "paused" | "closed">("open");
  const root = useRef<HTMLDivElement>(null), here = useRef(true), order = useRef("");
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  useEffect(() => (draft ? undefined : watchSelling(r.slug, r.closesAt, setSelling)), [r.slug, r.closesAt, draft]);

  const loadMine = useCallback(async (): Promise<Mine | null> => {
    const m = await need<Mine>(`/raffles/${r.slug}/mine`, () => here.current);
    if (m?.ok && here.current) setMine(m.data);
    return m?.ok ? m.data : null;
  }, [r.slug]);
  useEffect(() => { if (me) void loadMine(); else if (me === null) setMine(null); }, [me, loadMine]);

  useEffect(() => live().on((e) => { if ("sold" in e && e.slug === r.slug) setSold(e.sold); }), [r.slug]);

  // Back from signing in or recharging: pick up where they left off.
  useEffect(() => {
    const back = new URLSearchParams(location.search).get("continuar");
    if (!back) return;
    const i = readIntent(r.slug);
    if (i) { setQty(i.qty); setComment(i.comment); }
    setFrom(back === "pago" || back === "revision" ? back : "cuenta");
    history.replaceState(history.state, "", location.pathname);
    root.current?.scrollIntoView({ block: "center" });
  }, [r.slug]);

  const left = Math.max(0, r.total - sold);
  const held = mine?.numbers.length ?? 0;
  // The bar at the bottom of a phone says it too (StickyBuy).
  useEffect(() => { dispatchEvent(new CustomEvent("qori:held", { detail: { slug: r.slug, held } })); }, [r.slug, held]);
  const allowance = r.maxPerUser != null ? Math.max(0, r.maxPerUser - held) : left;
  const max = Math.max(0, Math.min(left, allowance, bingo ? 200 : 1000));
  const n = Math.max(1, Math.min(qty, Math.max(1, max)));
  const cost = n * r.ticketPrice;
  const balance = mine?.balance ?? me?.balance ?? 0;
  const short = !!me && cost > balance;
  const quick = [...new Set([1, 3, 5, 10, 25, 50].filter((x) => x < max).concat(max > 1 && (r.maxPerUser || max <= 50) ? [max] : []))].slice(0, 6);

  // They paid and the lingotes aren't here yet (crypto takes a while, PayPal
  // sometimes looks twice): watch for them, and stop promising after a while.
  const paid = from === "pago" || from === "revision" || from === "tarde", waiting = paid && (short || (r.paidOnly && !!mine && !mine.hasPaid));
  useEffect(() => {
    if (!waiting) return;
    let on = true, id = 0, looks = 0;
    const look = async () => {
      const m = await loadMine();
      if (!on) return;
      if (m && m.balance !== balance) refreshMe(); // it landed: the header should know too
      if (from === "pago" && ++looks === 45) setFrom("tarde");
      id = window.setTimeout(look, from === "pago" ? 4000 : 20_000);
    };
    id = window.setTimeout(look, 2500);
    return () => { on = false; window.clearTimeout(id); };
  }, [waiting, from, balance, loadMine]);

  const bought = (numbers: number[]) => {
    order.current = ""; clearIntent(); setErr("");
    // Theirs already: say everything at once instead of growing a second later.
    setMine((m) => m && { ...m, numbers: [...new Set([...m.numbers, ...numbers])].sort((a, b) => a - b) });
    setGot(numbers); setComment(""); setQty(1); setFrom(null);
    refreshMe();
    // The good news is at the top of the panel: bring it into sight, then the party.
    requestAnimationFrame(() => {
      const el = root.current;
      if (el && el.getBoundingClientRect().top < 72) el.scrollIntoView({ block: "start" });
      celebrate(el?.querySelector("[data-got]"));
    });
  };
  async function buy() {
    const had = new Set(mine?.numbers);
    setBusy(true); setErr("");
    // One name for this purchase until we know how it went. If a reply gets
    // lost, asking again brings the same tickets instead of buying more.
    order.current ||= newId();
    let res = null, answered = false;
    for (let i = 0; i < 3 && !answered; i++) {
      if (i) await pause(1200 * i);
      res = await api(`/raffles/${r.slug}/${bingo ? "bingo/buy" : "buy"}`, { body: { quantity: n, comment: comment.trim() || undefined, requestId: order.current } });
      answered = res.status > 0 && res.status < 500;
    }
    if (res?.ok) { bought(res.data.numbers); await loadMine(); return setBusy(false); }
    if (answered) {
      // "Too fast" is said before looking at the purchase: it may have gone in.
      if (res!.status !== 429) order.current = "";
      // Signed out in another tab: the panel becomes a visitor's, which signs them in and brings them back.
      if (res!.status === 401) refreshMe();
      setErr(BUY_ERROR[res!.error!] ?? "No se pudo completar. Intenta de nuevo.");
      void loadMine();
      return setBusy(false);
    }
    setErr("Se cortó la conexión. Estamos comprobando si tu compra entró.");
    const now = await loadMine(), fresh = now?.numbers.filter((x) => !had.has(x)) ?? [];
    if (fresh.length) bought(fresh); else setErr("Tu compra no llegó a entrar. Intenta otra vez.");
    setBusy(false);
  }

  const frame = (children: ReactNode, cls = "") => <div ref={root} id="participar" className={`card scroll-mt-24 p-5 sm:p-6 ${cls}`}>{children}</div>;
  if (me === undefined || (me && !mine)) return frame(<div className="space-y-4" aria-busy="true"><div className="skeleton h-6 w-1/2" /><div className="skeleton h-14" /><div className="skeleton h-13" /></div>);

  // ---- just got them
  if (got) return frame(
    <>
      <div className="text-center" data-got>
        <img src="/ticket.png" alt="" width={64} height={64} className="pixel pop-in mx-auto h-16 w-16" />
        <h2 className="t-heading animate-rise mt-3 text-2xl text-slate-900">Ya estás participando</h2>
        <p className="mt-1.5 text-slate-600">{got.length === 1 ? `Tu ${unitName(r.kind, false)}:` : `Tus ${unitName(r.kind)}:`}</p>
        <Numbers list={got} />
        <p className="mt-3 text-sm text-slate-600">{chance(held, sold, r.winners, bingo)}</p>
      </div>
      {bingo && <div className="mt-5"><MyCards slug={r.slug} count={held} openByDefault={false} /></div>}
      <div className="mt-5 space-y-2.5 border-t border-slate-200 pt-5">
        <NotifyMe />
        {r.closesAt && <a href={calendarHref({ title: r.title, slug: r.slug, closesAt: r.closesAt })} target="_blank" rel="noopener" className="btn btn-line w-full"><Icon name="calendar" className="h-4.5 w-4.5" /> Añadir a mi calendario</a>}
        {max > 0 && <button type="button" onClick={() => setGot(null)} className="btn w-full">{free ? "Tomar más" : "Comprar más"}</button>}
      </div>
      <div className="mt-5 border-t border-slate-200 pt-5"><p className="mb-3 text-sm font-bold text-slate-900">Invita a alguien a jugar contigo</p><Share path={`/sorteos/${r.slug}`} text={`Estoy participando en ${r.title}. Se sortea en vivo:`} /></div>
    </>, "shadow-[0_0_0_2px_var(--color-emerald-500),var(--shadow-card)]",
  );

  const holding = held > 0 && (
    <div className="mb-5 rounded-xl bg-emerald-50 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-emerald-900"><Icon name="check-circle" className="h-4.5 w-4.5" /> Ya participas con {units(held, r.kind)}</p>
      {!bingo && <Numbers list={mine!.numbers} small />}
      <p className="mt-2 text-xs text-emerald-900">{chance(held, sold, r.winners, bingo)}</p>
      {bingo && <div className="mt-3"><MyCards slug={r.slug} count={held} openByDefault={false} /></div>}
    </div>
  );

  // It closed, was paused or was cancelled with this page open.
  if (selling === "paused") return frame(<>{holding}<p className="text-center font-semibold text-slate-700">Este sorteo está en pausa por el momento.</p></>);
  if (selling === "closed") return holding ? frame(holding) : null;
  if (me && mine && !mine.canBuy) return frame(<>{holding}<p className="text-center leading-relaxed text-slate-700">Tu cuenta no puede participar por ahora. Escríbenos a <a href="mailto:support@qori.cc" className="font-bold text-emerald-800 underline">support@qori.cc</a>.</p></>);

  if (left <= 0 || (me && allowance <= 0)) return frame(
    <>
      {holding}
      <div className="text-center">
        <h2 className="t-heading text-slate-900">{left <= 0 ? "Se agotaron" : "Tienes el máximo"}</h2>
        <p className="mt-1.5 text-slate-600">{left <= 0 ? `Los ${num(r.total)} ${unitName(r.kind)} ya tienen dueño. Quédate para verlo en vivo.` : `Este sorteo permite ${units(r.maxPerUser!, r.kind)} por persona. Suerte.`}</p>
      </div>
      {/* Only those who take part are told when it starts. */}
      <div className="mt-5">{held > 0 ? <NotifyMe /> : <NotifyMe label="Avísame de sorteos nuevos" done="Te avisaremos de los próximos" />}</div>
    </>,
  );

  if (r.paidOnly && me && !mine!.hasPaid) return waiting ? frame(<Arriving from={from!} />, "shadow-[0_0_0_2px_var(--color-emerald-500),var(--shadow-card)]") : frame(
    <div className="text-center">
      <span className="tag bg-gold-400 text-slate-950"><Icon name="star" className="h-3 w-3" /> Suertudos</span>
      <h2 className="t-heading mt-3 text-slate-900">Exclusivo para Suertudos</h2>
      <p className="mt-2 text-slate-600">Participan quienes han recargado al menos una vez, desde un dólar. Con una sola recarga entras a este y a todos los sorteos exclusivos.</p>
      <a href="/recargar" onClick={() => saveIntent({ slug: r.slug, qty: n, comment })} className="btn btn-lg btn-gold mt-5 w-full">Recargar y ser Suertudo</a>
    </div>, "shadow-[0_0_0_2px_var(--color-gold-400),var(--shadow-card)]",
  );

  return frame(
    <>
      {holding}
      {from && !short && me && <p className="note note-ok mb-4 justify-center font-semibold">Todo listo. Solo falta confirmar.</p>}
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="t-heading text-slate-900">{free ? "Participa gratis" : `¿Cuánt${bingo ? "as tarjetas" : "os tickets"}?`}</h2>
        {!free && <span className="shrink-0 text-sm text-slate-600"><Lingotes n={r.ticketPrice} className="font-bold text-slate-900" /> cada {bingo ? "una" : "uno"}</span>}
      </div>

      {max > 1 && (
        <>
          <div className="stepper mt-4">
            <Step label="Quitar" icon="minus" off={n <= 1} onClick={() => setQty(n - 1)} />
            <input
              type="number" inputMode="numeric" data-big="" min={1} max={max} value={n} aria-label={`Cantidad de ${unitName(r.kind)}`}
              onChange={(e) => setQty(Math.max(1, Math.min(max, Math.floor(Number(e.target.value)) || 1)))} onFocus={(e) => e.target.select()}
            />
            <Step label="Agregar" icon="plus" off={n >= max} onClick={() => setQty(n + 1)} />
          </div>
          {quick.length > 1 && <div className="mt-2.5 flex flex-wrap gap-2">{quick.map((q) => <button key={q} type="button" onClick={() => setQty(q)} aria-pressed={n === q} className="pick nums flex min-h-10 min-w-11 items-center justify-center px-3 text-sm font-bold text-slate-900">{q === max && q > 10 ? `Máx. ${q}` : q}</button>)}</div>}
        </>
      )}

      <p className="mt-4 flex items-start gap-2 text-sm text-slate-600"><Icon name="dice" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-700" /> {chance(held + n, sold + n, r.winners, bingo, true)}</p>

      <details className="group mt-2">
        <summary className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-900"><Icon name="chat" className="h-4 w-4" /> {bingo ? "Dejar un mensaje por si gano" : "Dejar un mensaje para el show"}</summary>
        <input value={comment} onChange={(e) => setComment(e.target.value.slice(0, 140))} maxLength={140} placeholder={bingo ? "Se muestra si tu tarjeta gana" : "Se ve junto a tu ticket"} aria-label="Mensaje" className="field mt-1" />
      </details>

      {!free && (
        <dl className="mt-4 space-y-1.5 border-t border-slate-200 pt-4 text-[0.9375rem]">
          {me && <div className="flex justify-between"><dt className="text-slate-600">Tu saldo</dt><dd><Lingotes n={balance} className="font-semibold text-slate-800" /></dd></div>}
          <div className="flex items-baseline justify-between"><dt className="font-bold text-slate-900">Total</dt><dd className="font-display text-2xl font-extrabold text-slate-900"><Lingotes n={cost} /></dd></div>
        </dl>
      )}

      {err && <p role="alert" className="note note-bad shake mt-4">{err}</p>}
      <div className="mt-5">
        {me === null ? (
          <>
            <a href={loginHref("/entrar", intentHref(r.slug))} onClick={() => saveIntent({ slug: r.slug, qty: n, comment })} className="btn btn-lg btn-primary w-full">{free ? "Participar gratis" : `Participar con ${units(n, r.kind)}`}</a>
            <p className="mt-2.5 text-center text-sm text-slate-600">Te pedimos entrar con Google o tu correo y seguimos aquí.</p>
          </>
        ) : short ? (
          waiting ? <Arriving from={from!} /> : <QuickTopup slug={r.slug} kind={r.kind} qty={n} comment={comment} need={cost - balance} />
        ) : (
          <button type="button" onClick={buy} disabled={busy || max < 1} aria-busy={busy} className="btn btn-lg btn-primary w-full">{free ? `Tomar ${n === 1 ? `mi ${unitName(r.kind, false)}` : units(n, r.kind)} gratis` : `Comprar ${units(n, r.kind)}`}</button>
        )}
      </div>
      {!free && me && !short && <p className="mt-2.5 text-center text-sm text-slate-600">Recibes 1 lingote de regalo por cada {unitName(r.kind, false)}.</p>}
      {r.maxPerUser != null && <p className="mt-2 text-center text-xs text-slate-500">Máximo {units(r.maxPerUser, r.kind)} por persona.</p>}
    </>,
    from ? "shadow-[0_0_0_2px_var(--color-emerald-500),var(--shadow-card)]" : "",
  );
}

/** Between paying and having the lingotes. Never offers to pay again by
 * mistake: the money is on its way. */
function Arriving({ from }: { from: string }) {
  if (from === "pago") return <p role="status" className="note note-wait items-center justify-center py-4 font-semibold"><span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" /> Esperando que se acredite tu recarga</p>;
  return (
    <div role="status" className="note note-wait block py-4 text-sm">
      <p className="font-semibold">{from === "revision" ? "PayPal está revisando tu pago." : "Tu pago todavía no se acredita."}</p>
      <p className="mt-1">{from === "revision" ? "En cuanto lo libere" : "Puede tardar un poco más. En cuanto llegue"} verás los lingotes en tu saldo y te avisamos por correo. ¿Pasó mucho tiempo? Escríbenos a <a href="mailto:support@qori.cc" className="font-bold underline">support@qori.cc</a>.</p>
    </div>
  );
}

/** Honest odds: what share of the entries is yours if it closed right now. */
function chance(mine: number, total: number, winners: number, bingo: boolean, future = false): string {
  if (!mine || total <= 0) return "";
  const p = odds(Math.min(mine, total), total);
  if (bingo) return `${future ? "Tendrías" : "Tienes"} ${units(mine, "BINGO")} de las ${num(total)} en juego (${p}).`;
  return `${future ? "Tendrías" : "Tienes"} ${num(mine)} de ${units(total, "SHOW")}: ${p} de probabilidad${winners > 1 ? ` por cada uno de los ${winners} premios` : ""}, si cerrara ahora.`;
}

function Step({ label, icon, off, onClick }: { label: string; icon: string; off: boolean; onClick: () => void }) {
  return <button type="button" aria-label={label} disabled={off} onClick={onClick}><Icon name={icon} className="h-5 w-5" /></button>;
}

function Numbers({ list, small }: { list: number[]; small?: boolean }) {
  return (
    <div className={`mt-3 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto scrollbar-thin ${small ? "" : "justify-center"}`}>
      {list.map((x, i) => <span key={x} style={small ? undefined : { ["--i" as string]: Math.min(i, 12) + 2 }} className={`nums rounded-md font-display font-bold ${small ? "bg-white px-2 py-0.5 text-sm text-emerald-900" : "pop-in bg-emerald-50 px-3 py-1.5 text-lg text-emerald-900"}`}>#{x}</span>)}
    </div>
  );
}
