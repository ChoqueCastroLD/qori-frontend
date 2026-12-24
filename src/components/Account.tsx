import { useCallback, useEffect, useState, type ReactNode } from "react";
import Icon from "./Icon";
import Avatar from "./ui/Avatar";
import Lingotes from "./ui/Lingotes";
import Field from "./ui/Field";
import NotifyMe from "./ui/NotifyMe";
import ImageUpload from "./ImageUpload";
import ReferralPanel from "./ReferralPanel";
import { useMe } from "./ui/hooks";
import { api, refreshMe, type Me } from "../lib/api";
import { copyText } from "../lib/links";
import { img } from "../lib/img";
import { num, units, usd } from "../lib/format";
import { localDate, timeLeft } from "../lib/time";

type Tab = "tickets" | "premios" | "saldo" | "invitar" | "ajustes";
const TABS: [Tab, string][] = [["tickets", "Mis tickets"], ["premios", "Mis premios"], ["saldo", "Saldo"], ["invitar", "Invitar"], ["ajustes", "Ajustes"]];
const day = (d: string) => localDate(d, { day: "numeric", month: "short", year: "numeric" });

export default function Account() {
  const me = useMe();
  const [tab, setTab] = useState<Tab>("tickets");
  useEffect(() => {
    const read = () => { const t = new URLSearchParams(location.search).get("tab") as Tab; setTab(TABS.some(([k]) => k === t) ? t : "tickets"); };
    read();
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, []);
  useEffect(() => { if (me === null) location.replace(`/entrar?next=${encodeURIComponent(location.pathname + location.search)}`); }, [me]);
  // On a phone the tabs scroll: keep the current one in view.
  useEffect(() => { document.getElementById(`t-${tab}`)?.scrollIntoView({ block: "nearest", inline: "center" }); }, [tab, !!me]);
  const go = (t: Tab) => { setTab(t); history.replaceState(history.state, "", t === "tickets" ? "/cuenta" : `/cuenta?tab=${t}`); };

  if (!me) return <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6"><div className="flex items-center gap-4"><div className="h-16 w-16 animate-pulse rounded-full bg-slate-100" /><div className="h-8 w-48 animate-pulse rounded-lg bg-slate-100" /></div><div className="mt-10 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />)}</div></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 pt-9 sm:px-6 sm:pt-12">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <Avatar src={me.avatarUrl} name={me.nickname ?? me.email} size={68} />
        <div className="min-w-0 flex-1"><h1 className="truncate text-3xl font-extrabold text-slate-900">{me.nickname || "Mi cuenta"}</h1><p className="truncate text-slate-500">{me.username ? <a href={`/u/${me.username}`} className="font-semibold text-emerald-800 hover:underline">@{me.username}</a> : me.email}</p></div>
        <a href="/recargar" className="card flex w-full items-center justify-between gap-4 py-2.5 pl-5 pr-2.5 transition hover:border-slate-300 sm:w-auto"><span><span className="block text-xs font-semibold text-slate-500">Saldo</span><Lingotes n={me.balance} className="font-display text-2xl font-extrabold text-slate-900" /></span><span className="btn btn-sm btn-primary">Recargar</span></a>
      </header>
      {me.unclaimedPrizes > 0 && tab !== "premios" && <button type="button" onClick={() => go("premios")} className="mt-6 flex w-full items-center gap-4 rounded-2xl bg-gold-400 px-5 py-4 text-left font-bold text-slate-900 transition hover:bg-gold-300"><Icon name="trophy" className="h-7 w-7 shrink-0" /><span className="flex-1">{me.unclaimedPrizes === 1 ? "Tienes un premio esperándote" : `Tienes ${me.unclaimedPrizes} premios esperándote`}</span><Icon name="arrow-right" className="h-5 w-5" /></button>}
      {!me.emailVerified && <VerifyEmail />}

      <div role="tablist" aria-label="Mi cuenta" className="scroll-x mt-8 gap-1 border-b border-slate-200">
        {TABS.map(([k, label]) => <button key={k} type="button" role="tab" id={`t-${k}`} aria-selected={tab === k} aria-controls="panel" onClick={() => go(k)} className={`relative px-4 pb-3 pt-2 font-semibold transition ${tab === k ? "text-slate-900 after:absolute after:inset-x-3 after:-bottom-px after:h-[3px] after:rounded-full after:bg-emerald-600" : "text-slate-500 hover:text-slate-800"}`}>{label}{k === "premios" && me.unclaimedPrizes > 0 && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-gold-500 align-middle" />}</button>)}
      </div>
      <div role="tabpanel" id="panel" aria-labelledby={`t-${tab}`} className="pt-7">
        {tab === "tickets" && <Tickets />}
        {tab === "premios" && <Prizes />}
        {tab === "saldo" && <Wallet me={me} />}
        {tab === "invitar" && <ReferralPanel />}
        {tab === "ajustes" && <Settings me={me} />}
      </div>
    </div>
  );
}

/** Load once, with loading and error states every tab shares. */
function useLoad<T>(path: string): { data: T | null; state: "loading" | "ok" | "error"; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const reload = useCallback(() => { setState("loading"); void api<T>(path).then((r) => { setData(r.data); setState(r.ok ? "ok" : "error"); }); }, [path]);
  useEffect(reload, [reload]);
  return { data, state, reload };
}
const Wait = () => <div className="space-y-4" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100" />)}</div>;
const Failed = ({ retry }: { retry: () => void }) => <div className="rounded-2xl bg-slate-50 px-6 py-12 text-center"><p className="text-slate-600">No se pudo cargar. Revisa tu conexión.</p><button type="button" onClick={retry} className="btn btn-line mt-4">Reintentar</button></div>;
const Empty = ({ text, href, cta }: { text: string; href: string; cta: string }) => <div className="rounded-2xl bg-slate-50 px-6 py-14 text-center"><p className="mx-auto max-w-sm text-lg text-slate-600">{text}</p><a href={href} className="btn btn-primary mt-5">{cta}</a></div>;

interface Entry { id: string; number: number; createdAt: string; kind: string; win: { position: number } | null; raffle: { slug: string; title: string; status: string; images: string[]; kind: string; closesAt: string | null }; }
const STATUS: Record<string, [string, string]> = { OPEN: ["Abierto", "bg-emerald-50 text-emerald-800"], CLOSED: ["Por empezar", "bg-gold-100 text-gold-800"], DRAWING: ["En vivo", "bg-red-600 text-white"], DRAWN: ["Finalizado", "bg-slate-100 text-slate-600"], CANCELLED: ["Cancelado", "bg-slate-100 text-slate-600"] };

function Tickets() {
  const { data, state, reload } = useLoad<{ tickets: Entry[] }>("/me/tickets");
  const [all, setAll] = useState(false);
  if (state === "loading") return <Wait />;
  if (state === "error" || !data) return <Failed retry={reload} />;
  if (!data.tickets.length) return <Empty text="Todavía no participas en ningún sorteo. Hay algunos gratis para empezar." href="/sorteos" cta="Ver sorteos" />;
  const bySlug = new Map<string, Entry[]>(); // (Map.groupBy isn't in iOS 16)
  for (const t of data.tickets) bySlug.set(t.raffle.slug, [...(bySlug.get(t.raffle.slug) ?? []), t]);
  const groups = [...bySlug.values()].map((ts) => ({ r: ts[0].raffle, ts: ts.sort((a, b) => a.number - b.number), won: ts.some((t) => t.win) }));
  const active = groups.filter((g) => ["OPEN", "CLOSED", "DRAWING"].includes(g.r.status)), past = groups.filter((g) => !active.includes(g));
  const card = ({ r, ts, won }: (typeof groups)[number]) => {
    const [label, tone] = STATUS[r.status] ?? [r.status, "bg-slate-100 text-slate-600"];
    return (
      <li key={r.slug}><a href={r.kind === "BINGO" && r.status === "DRAWING" ? `/bingo/${r.slug}` : `/sorteos/${r.slug}`} className="card flex gap-4 p-4 transition hover:border-slate-300 hover:shadow-card sm:gap-5">
        <img src={img(r.images[0], 320)} alt="" loading="lazy" className="h-20 w-24 shrink-0 rounded-xl object-cover sm:w-30" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3"><h3 className="font-sans font-bold leading-snug text-slate-900">{r.title}</h3><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${won ? "bg-gold-400 text-slate-900" : tone}`}>{won ? "Ganaste" : label}</span></div>
          <p className="mt-0.5 text-sm text-slate-500">{units(ts.length, r.kind)}{r.status === "OPEN" && r.closesAt ? `, se sortea en ${timeLeft(r.closesAt) || "breve"}` : r.status === "CANCELLED" ? ", te devolvimos todo" : ""}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">{ts.slice(0, 12).map((t) => <span key={t.id} className={`nums rounded-md px-2 py-0.5 text-sm font-bold ${t.win ? "bg-gold-400 text-slate-900" : "bg-slate-100 text-slate-700"}`}>#{t.number}</span>)}{ts.length > 12 && <span className="text-sm text-slate-500">y {ts.length - 12} más</span>}</div>
        </div>
      </a></li>
    );
  };
  return (
    <div className="space-y-10">
      {active.length > 0 ? <section><h2 className="mb-4 text-xl font-bold text-slate-900">En juego</h2><ul className="space-y-3">{active.map(card)}</ul></section> : <Empty text="No tienes tickets en juego ahora mismo." href="/sorteos" cta="Ver sorteos abiertos" />}
      {past.length > 0 && <section><h2 className="mb-4 text-xl font-bold text-slate-900">Anteriores</h2><ul className="space-y-3">{(all ? past : past.slice(0, 6)).map(card)}</ul>{!all && past.length > 6 && <button type="button" onClick={() => setAll(true)} className="btn btn-line mt-5 w-full">Ver los {past.length}</button>}</section>}
    </div>
  );
}

interface Win { id: string; kind: string; prizeStatus: string; claimCode: string | null; number: number; valueCents: number | null; drawnAt: string | null; raffle: { slug: string; title: string; image: string | null }; }
function Prizes() {
  const { data, state, reload } = useLoad<{ wins: Win[] }>("/me/wins");
  if (state === "loading") return <Wait />;
  if (state === "error" || !data) return <Failed retry={reload} />;
  if (!data.wins.length) return <Empty text="Cuando ganes, aquí verás tu premio y el código para cobrarlo." href="/sorteos" cta="Ver sorteos" />;
  const pending = data.wins.some((w) => w.prizeStatus !== "DELIVERED");
  return (
    <div className="space-y-5">
      {pending && <div className="rounded-2xl bg-slate-50 p-5 text-slate-700"><h2 className="font-sans text-lg font-bold tracking-normal text-slate-900">Cómo cobrar</h2><p className="mt-1.5 leading-relaxed">Escribe por Discord a <strong className="text-slate-900">@shoko_cc</strong> y entrégale el código de tu premio. No se lo des a nadie más: quien lo tenga podría cobrarlo por ti.</p></div>}
      <ul className="space-y-4">{data.wins.map((w) => <li key={w.id} className={`card overflow-hidden ${w.prizeStatus === "DELIVERED" ? "" : "border-gold-400"}`}>
        <div className="flex items-center gap-4 p-5">{w.raffle.image && <img src={img(w.raffle.image, 160)} alt="" className="h-16 w-20 rounded-xl object-cover" />}
          <div className="min-w-0 flex-1"><a href={`/sorteos/${w.raffle.slug}`} className="font-bold text-slate-900 hover:underline">{w.raffle.title}</a><p className="text-sm text-slate-500">{w.kind === "BINGO" ? "Tarjeta" : "Ticket"} {w.kind === "BINGO" ? w.number : `#${w.number}`}{w.drawnAt ? `, ${day(w.drawnAt)}` : ""}</p></div>
          {w.valueCents ? <span className="font-display text-2xl font-extrabold text-emerald-800">{usd(w.valueCents)}</span> : null}
        </div>
        {w.prizeStatus === "DELIVERED" ? <p className="flex items-center gap-2 border-t border-slate-100 px-5 py-3 text-sm font-semibold text-emerald-800"><Icon name="check-circle" className="h-4.5 w-4.5" /> Entregado</p> : <ClaimCode code={w.claimCode} />}
      </li>)}</ul>
    </div>
  );
}
function ClaimCode({ code }: { code: string | null }) {
  const [show, setShow] = useState(false), [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gold-200 bg-gold-50 px-5 py-4">
      <div><p className="text-sm font-semibold text-gold-800">Código de canje</p><code className="font-display text-2xl font-extrabold tracking-wide text-slate-900">{!code ? "Pídelo a soporte" : show ? code : "QORI-••••-••••"}</code></div>
      {code && <div className="flex gap-2"><button type="button" onClick={() => setShow(!show)} className="btn btn-sm btn-line">{show ? "Ocultar" : "Mostrar"}</button><button type="button" onClick={async () => { if (await copyText(code)) { setCopied(true); setTimeout(() => setCopied(false), 1500); } }} className="btn btn-sm btn-dark">{copied ? "Copiado" : "Copiar"}</button></div>}
    </div>
  );
}

const MOVE: Record<string, string> = { TOPUP: "Recarga", TICKET_BONUS: "Regalo", REFERRAL: "Invitación", TICKET_SPEND: "Participación", REFUND: "Devolución", ADJUSTMENT: "Ajuste" };
const METHOD: Record<string, string> = { MERCADOPAGO: "MercadoPago", PAYPAL: "PayPal", YAPE: "Yape", PLIN: "Plin", TRANSFER: "Transferencia", CRYPTO: "Cripto", FLOW: "Flow", DIRECTO: "Pago directo" };
const PAID: Record<string, [string, string]> = { PAID: ["Acreditada", "text-emerald-800"], PENDING: ["En proceso", "text-gold-700"], FAILED: ["No completada", "text-slate-500"], REFUNDED: ["Devuelta", "text-slate-500"] };
function Wallet({ me }: { me: Me }) {
  const wallet = useLoad<{ entries: { id: string; amount: number; type: string; memo: string | null; createdAt: string }[] }>("/me/wallet");
  const topups = useLoad<{ topups: any[] }>("/topups/mine");
  const [allTops, setAllTops] = useState(false);
  if (wallet.state === "loading" || topups.state === "loading") return <Wait />;
  if (wallet.state === "error" || topups.state === "error" || !wallet.data || !topups.data) return <Failed retry={() => { wallet.reload(); topups.reload(); }} />;
  // Checkouts that never finished are noise unless they are recent.
  const tops = topups.data.topups.filter((t) => t.status !== "FAILED" || Date.now() - new Date(t.createdAt).getTime() < 7 * 86_400_000);
  return (
    <div className="space-y-11">
      <section><h2 className="mb-3 text-xl font-bold text-slate-900">Movimientos</h2>
        {wallet.data.entries.length === 0 ? <p className="text-slate-600">Aquí verás cada lingote que entra y sale.</p> : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">{wallet.data.entries.map((e) => <li key={e.id} className="flex items-center justify-between gap-4 py-3.5"><span className="min-w-0"><span className="block truncate font-semibold text-slate-800">{e.memo || MOVE[e.type]}</span><span className="text-sm text-slate-500">{MOVE[e.type] ?? e.type}, {day(e.createdAt)}</span></span><span className={`nums shrink-0 font-display text-lg font-bold ${e.amount > 0 ? "text-emerald-800" : "text-slate-700"}`}>{e.amount > 0 ? "+" : "−"}{num(Math.abs(e.amount))}</span></li>)}</ul>
        )}
      </section>
      <section><h2 className="mb-3 text-xl font-bold text-slate-900">Recargas</h2>
        {tops.length === 0 ? <p className="text-slate-600">Todavía no has recargado. <a href="/recargar" className="font-bold text-emerald-800 hover:underline">Recargar lingotes</a></p> : (
          <ul className="divide-y divide-slate-200 border-y border-slate-200">{(allTops ? tops : tops.slice(0, 8)).map((t) => { const [label, tone] = PAID[t.status] ?? [t.status, ""]; return <li key={t.id} className="flex items-center justify-between gap-4 py-3.5"><span><span className="block font-semibold text-slate-800">{usd(t.amountUsd)} con {METHOD[t.method] ?? t.method}</span><span className="text-sm text-slate-500"><span className={`font-semibold ${tone}`}>{label}</span>, {day(t.confirmedAt ?? t.createdAt)}</span></span>{t.status === "PAID" ? <button type="button" onClick={async () => { const { downloadReceipt } = await import("../lib/receipt"); downloadReceipt(t, { email: me.email, nickname: me.nickname }); }} className="btn btn-sm btn-line"><Icon name="document" className="h-4 w-4" /> Recibo</button> : <Lingotes n={t.lingotes} className="text-slate-500" />}</li>; })}</ul>
        )}
        {!allTops && tops.length > 8 && <button type="button" onClick={() => setAllTops(true)} className="btn btn-line mt-4 w-full">Ver todas</button>}
      </section>
    </div>
  );
}

function VerifyEmail() {
  const [sent, setSent] = useState(false);
  return <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gold-50 px-5 py-4 text-gold-800"><span className="font-medium">Confirma tu correo para poder cobrar si ganas.</span>{sent ? <strong>Correo enviado</strong> : <button type="button" onClick={async () => { await api("/auth/resend-verification", { method: "POST" }); setSent(true); }} className="btn btn-sm btn-dark">Enviar correo</button>}</div>;
}

const PROFILE_ERROR: Record<string, string> = {
  username_invalid: "Usa de 3 a 20 letras minúsculas, números o guion bajo.", username_reserved: "Ese nombre no está disponible.", username_taken: "Ese nombre ya lo tiene otra persona.",
  nickname_offensive: "Elige un apodo sin insultos.", avatar_invalid: "Sube la foto desde aquí.", network: "No hay conexión. Intenta de nuevo.",
};
const COUNTRIES = [["", "Sin indicar"], ["PE", "Perú"], ["AR", "Argentina"], ["BO", "Bolivia"], ["CL", "Chile"], ["CO", "Colombia"], ["CR", "Costa Rica"], ["DO", "República Dominicana"], ["EC", "Ecuador"], ["SV", "El Salvador"], ["ES", "España"], ["US", "Estados Unidos"], ["GT", "Guatemala"], ["HN", "Honduras"], ["MX", "México"], ["NI", "Nicaragua"], ["PA", "Panamá"], ["PY", "Paraguay"], ["UY", "Uruguay"], ["VE", "Venezuela"]];
function Settings({ me }: { me: Me }) {
  const [nickname, setNickname] = useState(me.nickname ?? ""), [username, setUsername] = useState(me.username ?? ""), [country, setCountry] = useState(me.country ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (body: object, done = "Guardado.") => {
    setBusy(true); setMsg(null);
    const r = await api("/me/profile", { method: "PATCH", body });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: done } : { ok: false, text: r.error === "username_cooldown" ? `Podrás cambiar tu nombre de usuario en ${r.data.daysLeft} días.` : PROFILE_ERROR[r.error!] ?? "No se pudo guardar." });
    if (r.ok) refreshMe();
  };
  const Block = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => <section className="grid gap-x-10 gap-y-4 py-9 first:pt-0 md:grid-cols-[15rem_1fr]"><div><h2 className="text-xl font-bold text-slate-900">{title}</h2>{text && <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{text}</p>}</div><div className="space-y-5">{children}</div></section>;
  return (
    <div className="divide-y divide-slate-200">
      {Block({ title: "Perfil", text: "Así te ven los demás en los sorteos. No tienes que usar tu nombre real ni tu foto.", children: <>
        <ImageUpload circle value={me.avatarUrl} endpoint="/me/avatar" onChange={(url) => { if (url) refreshMe(); else void save({ avatarUrl: "" }, "Foto quitada."); }} />
        <Field label="Apodo" value={nickname} maxLength={40} onChange={(e) => setNickname(e.target.value)} />
        <Field label="Nombre de usuario" value={username} maxLength={20} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} hint={username ? `Tu página pública: qori.cc/u/${username}. Se puede cambiar cada 15 días.` : "Opcional. Crea tu página pública con los sorteos en los que participas."} />
        <div><label htmlFor="pais" className="mb-1.5 block text-sm font-semibold text-slate-800">País</label><select id="pais" value={country} onChange={(e) => setCountry(e.target.value)} className="field">{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>
        {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</p>}
        <button type="button" disabled={busy} onClick={() => save({ nickname, ...(username !== (me.username ?? "") && username ? { username } : {}), ...(country ? { country } : {}) })} className="btn btn-primary">{busy ? "Guardando" : "Guardar cambios"}</button>
      </> })}
      {Block({ title: "Avisos", text: "Lo importante de tus sorteos (que empiezan, que ganaste, una devolución) siempre te llega por correo.", children: <>
        <label className="flex cursor-pointer items-start justify-between gap-6"><span><strong className="block text-slate-900">Sorteos nuevos por correo</strong><span className="text-sm text-slate-500">Un correo cuando se abre algo que vale la pena.</span></span><input type="checkbox" role="switch" checked={me.emailAlerts} disabled={busy} onChange={(e) => save({ emailAlerts: e.target.checked })} className="mt-1 h-6 w-6 shrink-0 accent-emerald-700" /></label>
        <NotifyMe label="Activar avisos en este dispositivo" done="Avisos activos en este dispositivo" />
      </> })}
      {Block({ title: "Seguridad", text: `Tu correo es ${me.email}.`, children: <PasswordForm hasPassword={me.hasPassword} /> })}
    </div>
  );
}
function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [current, setCurrent] = useState(""), [password, setPassword] = useState(""), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [busy, setBusy] = useState(false);
  return (
    <form className="space-y-5" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setMsg(null);
      const r = await api("/auth/change-password", { body: { ...(hasPassword ? { current } : {}), password } });
      setBusy(false);
      setMsg(r.ok ? { ok: true, text: "Contraseña guardada. Cerramos tu sesión en los demás dispositivos." } : { ok: false, text: r.error === "wrong_password" ? "La contraseña actual no es correcta." : "No se pudo guardar. Intenta de nuevo." });
      if (r.ok) { setCurrent(""); setPassword(""); refreshMe(); }
    }}>
      {hasPassword ? <Field label="Contraseña actual" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" /> : <p className="text-slate-600">Entras con Google. Si quieres, crea también una contraseña para entrar con tu correo.</p>}
      <Field label="Nueva contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" hint="Mínimo 8 caracteres." />
      {msg && <p role="status" className={`text-sm font-semibold ${msg.ok ? "text-emerald-800" : "text-red-700"}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-3"><button disabled={busy} className="btn btn-dark">{hasPassword ? "Cambiar contraseña" : "Crear contraseña"}</button><button type="button" onClick={async () => { const r = await api("/auth/logout-others", { method: "POST" }); setMsg(r.ok ? { ok: true, text: r.data.closed ? `Cerramos ${r.data.closed} ${r.data.closed === 1 ? "sesión" : "sesiones"}.` : "No había otras sesiones abiertas." } : { ok: false, text: "No se pudo completar." }); }} className="btn btn-line">Cerrar sesión en otros dispositivos</button></div>
    </form>
  );
}
