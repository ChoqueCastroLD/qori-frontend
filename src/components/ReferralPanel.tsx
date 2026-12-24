import { useEffect, useState } from "react";
import Icon from "./Icon";
import Lingotes from "./ui/Lingotes";
import Share from "./ui/Share";
import { useMe } from "./ui/hooks";
import { api } from "../lib/api";
import { loginHref, shareUrl } from "../lib/links";
import { num } from "../lib/format";
import { ago } from "../lib/time";

interface Mine { code: string; count: number; visits: number; lingotesEarned: number; referred: { nickname: string | null; createdAt: string; referralRewarded: boolean }[]; }

/** Your invitation link and how it is doing. */
export default function ReferralPanel() {
  const me = useMe();
  const [mine, setMine] = useState<Mine | null>(null);
  useEffect(() => { if (me) void api<Mine>("/me/referrals").then((r) => { if (r.ok) setMine(r.data); }); }, [me?.id]);

  if (me === null) return (
    <div className="card p-5 sm:p-8">
      <h2 className="t-heading text-2xl text-slate-900">Tu enlace te espera</h2>
      <p className="mt-2 max-w-md text-slate-600">Entra a tu cuenta y te damos un enlace propio para compartir donde quieras.</p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row"><a href={loginHref("/registro", "/referidos")} className="btn btn-lg btn-primary">Crear cuenta</a><a href={loginHref("/entrar", "/referidos")} className="btn btn-lg btn-line">Ya tengo cuenta</a></div>
    </div>
  );
  if (!me || !mine) return <div className="skeleton h-72" aria-busy="true" />;

  const link = shareUrl("/", me.referralCode).replace(/^https?:\/\//, "");
  const funnel: [string, number][] = [["Abrieron tu enlace", mine.visits], ["Crearon cuenta", mine.count], ["Ya compraron", mine.referred.filter((r) => r.referralRewarded).length]];
  return (
    <div className="space-y-8">
      <div className="card p-5 sm:p-8">
        <h2 className="t-label text-slate-500">Tu enlace</h2>
        <p className="mt-2 select-all break-all font-display text-xl font-bold leading-snug text-slate-900 sm:text-2xl">{link}</p>
        <div className="mt-4"><Share path="/" text="Estoy participando en los sorteos en vivo de qori. Entra con mi enlace:" hint={false} /></div>
        <p className="mt-5 text-sm leading-relaxed text-slate-600">Cuando compartes un sorteo desde su página, el enlace también lleva tu código.</p>
      </div>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-[1fr_auto]">
        <dl className="grid grid-cols-3 gap-4">{funnel.map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end"><dt className="mt-1 text-sm leading-snug text-slate-600">{k}</dt><dd className="nums font-display text-4xl font-extrabold leading-none text-slate-900">{num(v)}</dd></div>)}</dl>
        <div className="rounded-2xl bg-gold-400 px-5 py-4 text-slate-950"><p className="t-label">Ganaste invitando</p><Lingotes n={mine.lingotesEarned} className="mt-1 font-display text-4xl font-extrabold leading-none" /></div>
      </div>
      {mine.referred.length > 0 && (
        <section><h3 className="t-heading mb-2 text-slate-900">Llegaron por ti</h3>
          <ul className="rows">{mine.referred.slice(0, 30).map((r, i) => <li key={i} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0 truncate font-semibold text-slate-800">{r.nickname ?? "Usuario nuevo"} <span className="font-normal text-slate-500">{ago(r.createdAt)}</span></span>{r.referralRewarded ? <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-emerald-800"><Icon name="check" className="h-4 w-4" /> Compró</span> : <span className="shrink-0 text-sm text-slate-500">Aún no compra</span>}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
