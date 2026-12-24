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
    <div className="card p-6 sm:p-8">
      <h2 className="text-2xl font-extrabold text-slate-900">Tu enlace te espera</h2>
      <p className="mt-2 max-w-md text-slate-600">Entra a tu cuenta y te damos un enlace propio para compartir donde quieras.</p>
      <div className="mt-5 flex flex-wrap gap-3"><a href={loginHref("/registro", "/referidos")} className="btn btn-primary">Crear cuenta</a><a href={loginHref("/entrar", "/referidos")} className="btn btn-line">Ya tengo cuenta</a></div>
    </div>
  );
  if (!me || !mine) return <div className="h-72 animate-pulse rounded-2xl bg-slate-100" aria-busy="true" />;

  const link = shareUrl("/", me.referralCode).replace(/^https?:\/\//, "");
  const funnel: [string, number][] = [["Abrieron tu enlace", mine.visits], ["Crearon cuenta", mine.count], ["Ya compraron", mine.referred.filter((r) => r.referralRewarded).length]];
  return (
    <div className="space-y-8">
      <div className="card p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold text-slate-900">Tu enlace</h2>
        <p className="mt-3 select-all break-all rounded-xl bg-slate-50 px-4 py-3.5 font-semibold text-slate-900">{link}</p>
        <div className="mt-4"><Share path="/" text="Estoy participando en los sorteos en vivo de qori. Entra con mi enlace:" hint={false} /></div>
        <p className="mt-5 text-sm leading-relaxed text-slate-600">Cuando compartes un sorteo desde su página, el enlace también lleva tu código.</p>
      </div>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-[1fr_auto]">
        <dl className="grid grid-cols-3 gap-4">{funnel.map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end border-l-2 border-slate-200 pl-4"><dt className="text-sm leading-snug text-slate-500">{k}</dt><dd className="font-display text-3xl font-extrabold text-slate-900">{num(v)}</dd></div>)}</dl>
        <div className="rounded-2xl bg-gold-50 px-6 py-4"><p className="text-sm font-semibold text-gold-800">Ganaste invitando</p><Lingotes n={mine.lingotesEarned} className="font-display text-3xl font-extrabold text-slate-900" /></div>
      </div>
      {mine.referred.length > 0 && (
        <section><h3 className="mb-3 font-sans text-lg font-bold tracking-normal text-slate-900">Llegaron por ti</h3>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">{mine.referred.slice(0, 30).map((r, i) => <li key={i} className="flex items-center justify-between gap-4 py-3"><span className="min-w-0 truncate font-semibold text-slate-800">{r.nickname ?? "Usuario nuevo"} <span className="font-normal text-slate-500">{ago(r.createdAt)}</span></span>{r.referralRewarded ? <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-emerald-800"><Icon name="check" className="h-4 w-4" /> Compró</span> : <span className="shrink-0 text-sm text-slate-500">Aún no compra</span>}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
