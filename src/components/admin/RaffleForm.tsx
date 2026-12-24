import { useMemo, useState } from "react";
import Icon from "../Icon";
import Field from "../ui/Field";
import ImageUpload from "../ImageUpload";
import { api } from "../../lib/api";
import { img } from "../../lib/img";
import { GAME_LABEL, lingotesToUsd, num, usd } from "../../lib/format";
import { localDate } from "../../lib/time";
import { amount, sayError, toLocalInput, UNCLEAR, useSay } from "./kit";

const GAMES = ["ROCKETS", "BOMBS", "ROULETTE"];
const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const n = (s: string) => amount(s) ?? 0;

/** Create, duplicate or edit a raffle. Shows the sums while you type. */
export default function RaffleForm({ from, onDone, onCancel }: { from: { edit?: any; copy?: any }; onDone: () => void; onCancel: () => void }) {
  const src = from.edit ?? from.copy, editing = !!from.edit, say = useSay();
  const [f, setF] = useState(() => ({
    kind: (src?.kind ?? "SHOW") as string, title: src?.title ?? "", slug: editing ? src.slug : "", description: src?.description ?? "", images: (src?.images ?? []) as string[],
    prize: src ? String(src.prizeValue / 100) : "", price: src ? String(src.ticketPrice) : "", total: src ? String(src.totalTickets) : "100", min: src ? String(src.minTickets) : "20", max: src?.maxTicketsPerUser ? String(src.maxTicketsPerUser) : "",
    winners: src ? String(src.winnersCount) : "1", paidOnly: !!src?.paidOnly, games: (src?.games?.length ? src.games.filter((g: string) => GAMES.includes(g)) : GAMES) as string[], finale: GAMES.includes(src?.finale) ? src.finale : "ROULETTE", interval: String(src?.bingoIntervalSec ?? 18),
    closesAt: toLocalInput(editing ? src.closesAt : new Date(Math.ceil((Date.now() + 72 * 3600_000) / 3600_000) * 3600_000).toISOString()),
  }));
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [slugged, setSlugged] = useState(editing);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch })), text = (k: keyof typeof f) => (e: { target: { value: string } }) => set({ [k]: e.target.value } as any);
  const bingo = f.kind === "BINGO", unit = bingo ? "tarjeta" : "ticket", slug = slugged ? f.slug : slugify(f.title);
  const sealed = editing && !["DRAFT", "OPEN"].includes(src.status), sold = editing ? (bingo ? src._count.bingoCards : src._count.tickets) : 0;

  // Will it pay for itself? Every paid ticket gives one lingote back.
  const sums = useMemo(() => { const net = Math.max(0, n(f.price) - (n(f.price) > 0 ? 1 : 0)), prize = Math.round(n(f.prize) * 100); return { prize, atMin: net * n(f.min) * 10 - prize, atFull: net * n(f.total) * 10 - prize, even: net ? Math.ceil(prize / (net * 10)) : null }; }, [f.price, f.prize, f.min, f.total]);
  const money = (c: number) => `${c < 0 ? "−" : ""}${usd(Math.abs(c))}`;

  async function save(status?: "DRAFT" | "OPEN") {
    if (!f.title.trim()) return setErr("Falta el título.");
    if (!f.images.length) return setErr("Sube al menos una foto.");
    if (!sealed && status === "OPEN" && !f.closesAt) return setErr("Elige la fecha del sorteo.");
    if (!sealed && !bingo && !f.games.length) return setErr("Elige al menos un juego.");
    const typed: [string, string][] = [["Valor del premio", f.prize], ["Precio", f.price], ["Total", f.total], ["Mínimo", f.min], ["Máximo por persona", f.max], ...(bingo ? [["Segundos por bola", f.interval]] : [["Ganadores", f.winners]]) as [string, string][]];
    const unclear = !sealed && typed.find(([, v]) => v.trim() && amount(v) === null);
    if (unclear) return setErr(`${unclear[0]}: no queda claro cuánto es “${unclear[1]}”. ${UNCLEAR}`);
    setBusy(true); setErr("");
    const base = { title: f.title.trim(), description: f.description.trim(), images: f.images };
    const rules = { prizeValue: Math.round(n(f.prize) * 100), ticketPrice: Math.round(n(f.price)), totalTickets: Math.round(n(f.total)), minTickets: Math.max(1, Math.round(n(f.min))), maxTicketsPerUser: n(f.max) > 0 ? Math.round(n(f.max)) : null, paidOnly: f.paidOnly, closesAt: f.closesAt ? new Date(f.closesAt).toISOString() : null, ...(bingo ? { intervalSec: Math.min(60, Math.max(6, Math.round(n(f.interval)))) } : { winnersCount: Math.max(1, Math.round(n(f.winners))), games: f.games, finale: f.finale }) };
    const r = editing ? await api(`/admin/raffles/${src.id}`, { method: "PATCH", body: sealed ? base : { ...base, ...rules, ...(status && status !== src.status ? { status } : {}) } }) : await api(bingo ? "/admin/bingo" : "/admin/raffles", { body: { ...base, ...rules, slug, status: status ?? "DRAFT" } });
    setBusy(false);
    if (!r.ok) { setErr(sayError(r)); return; }
    say(editing ? "Guardado." : status === "OPEN" ? "Publicado." : "Guardado como borrador."); onDone();
  }
  const move = (i: number) => set({ images: [f.images[i], ...f.images.filter((_, j) => j !== i)] });
  return (
    <div className="mx-auto max-w-3xl">
      <button type="button" onClick={onCancel} className="flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900"><Icon name="chevron-left" className="h-4 w-4" /> Sorteos</button>
      <h2 className="mt-3 text-3xl font-extrabold text-slate-900">{editing ? `Editar ${src.title}` : from.copy ? "Duplicar sorteo" : "Crear sorteo"}</h2>
      {sealed && <p className="mt-4 rounded-2xl bg-slate-50 px-5 py-4 text-slate-700">Este sorteo ya cerró su lista. Puedes corregir el título, la descripción y las fotos; las reglas quedan como se jugaron.</p>}
      {sold > 0 && !sealed && <p className="mt-4 rounded-2xl bg-gold-50 px-5 py-4 text-slate-800">Ya hay {num(sold)} {unit}s dentro. El precio no se puede cambiar, y cualquier otro cambio en las reglas queda publicado en la página del sorteo.</p>}

      <div className="mt-8 space-y-10">
        {!editing && <div role="radiogroup" aria-label="Tipo" className="grid gap-3 sm:grid-cols-2">{[["SHOW", "Sorteo", "Tickets numerados y un show de eliminación."], ["BINGO", "Bingo", "Tarjetas y bolas cantadas en la sala 3D."]].map(([k, t, d]) => <button key={k} type="button" role="radio" aria-checked={f.kind === k} onClick={() => set({ kind: k })} className={`rounded-2xl border-2 p-5 text-left ${f.kind === k ? "border-emerald-600 bg-emerald-50" : "border-slate-200 hover:border-slate-300"}`}><strong className="block text-lg text-slate-900">{t}</strong><span className="text-slate-600">{d}</span></button>)}</div>}
        <div className="space-y-5"><Field label="Título" value={f.title} maxLength={140} placeholder="PlayStation 5 con dos mandos" onChange={text("title")} />{!editing && <Field label="Dirección" value={slug} onChange={(e) => { setSlugged(true); set({ slug: e.target.value.toLowerCase() }); }} hint={`qori.cc/sorteos/${slug || "titulo-del-sorteo"}`} />}
          <div><label htmlFor="desc" className="mb-1.5 block text-sm font-semibold text-slate-800">Descripción</label><textarea id="desc" rows={5} value={f.description} maxLength={5000} onChange={text("description")} className="field" placeholder="Qué es el premio, en qué estado está, cómo se entrega." /></div>
          <div><p className="mb-1.5 text-sm font-semibold text-slate-800">Fotos</p><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{f.images.map((src2, i) => <div key={src2} className="relative"><img src={img(src2, 480)} alt="" className="aspect-3/2 w-full rounded-2xl object-cover" />{i === 0 ? <span className="absolute left-2 top-2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-xs font-bold text-white">Principal</span> : <button type="button" onClick={() => move(i)} className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-bold text-slate-900">Hacer principal</button>}<button type="button" onClick={() => set({ images: f.images.filter((_, j) => j !== i) })} aria-label="Quitar foto" className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-slate-700"><Icon name="x" className="h-3.5 w-3.5" /></button></div>)}{f.images.length < 12 && <ImageUpload onChange={(url) => url && setF((x) => ({ ...x, images: [...x.images, url] }))} hint="Mejor en horizontal." />}</div></div></div>

        {!sealed && <>
          <div className="grid gap-5 sm:grid-cols-3"><Field label="Valor del premio, en dólares" inputMode="decimal" value={f.prize} onChange={text("prize")} /><Field label={`Precio por ${unit}, en lingotes`} inputMode="numeric" value={f.price} disabled={sold > 0} onChange={text("price")} hint={n(f.price) > 0 ? lingotesToUsd(n(f.price)) : "0 es gratis"} />{!bingo && <Field label="Ganadores" inputMode="numeric" value={f.winners} onChange={text("winners")} />}{bingo && <Field label="Segundos por bola" inputMode="numeric" value={f.interval} onChange={text("interval")} hint="De 6 a 60. Lo normal es 18." />}
            <Field label={`Total de ${unit}s`} inputMode="numeric" value={f.total} onChange={text("total")} /><Field label="Mínimo para sortear" inputMode="numeric" value={f.min} onChange={text("min")} hint="Si no llega, se cancela y se devuelve." /><Field label="Máximo por persona" inputMode="numeric" value={f.max} placeholder="Sin límite" onChange={text("max")} /></div>
          {n(f.price) > 0 && sums.prize > 0 && <p className="rounded-2xl bg-slate-50 px-5 py-4 leading-relaxed text-slate-700">Con el mínimo {sums.atMin >= 0 ? "ganas" : "pierdes"} <strong className={sums.atMin >= 0 ? "text-emerald-800" : "text-red-700"}>{money(Math.abs(sums.atMin))}</strong>; lleno, {sums.atFull >= 0 ? "ganas" : "pierdes"} <strong className={sums.atFull >= 0 ? "text-emerald-800" : "text-red-700"}>{money(Math.abs(sums.atFull))}</strong>. {sums.even !== null && `Se paga solo con ${num(sums.even)} ${unit}s.`} Ya descuenta el lingote de regalo por {unit}, no las comisiones de pago.</p>}
          <div><Field label="Fecha y hora del sorteo" type="datetime-local" value={f.closesAt} onChange={text("closesAt")} hint={f.closesAt ? `${localDate(f.closesAt)}, en tu hora (${Intl.DateTimeFormat().resolvedOptions().timeZone}).` : undefined} /></div>
          <label className="flex cursor-pointer items-start gap-3.5"><input type="checkbox" checked={f.paidOnly} onChange={(e) => set({ paidOnly: e.target.checked })} className="mt-0.5 h-5.5 w-5.5 shrink-0 accent-emerald-700" /><span><strong className="block text-slate-900">Solo para Suertudos</strong><span className="text-slate-600">Entran únicamente quienes recargaron con dinero alguna vez.</span></span></label>
          {!bingo && <div><p className="mb-2 text-sm font-semibold text-slate-800">Rondas del show</p><div className="flex flex-wrap gap-2.5">{GAMES.map((g) => { const on = f.games.includes(g); return <button key={g} type="button" aria-pressed={on} onClick={() => { const games = on ? f.games.filter((x) => x !== g) : GAMES.filter((x) => f.games.includes(x) || x === g); set({ games, finale: games.includes(f.finale) ? f.finale : (games.at(-1) ?? "") }); }} className={`rounded-full border-2 px-4 py-2 font-semibold ${on ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-500"}`}>{GAME_LABEL[g]}</button>; })}</div>{f.games.length > 1 && <label className="mt-4 block max-w-xs text-sm font-semibold text-slate-800">La final<select value={f.finale} onChange={text("finale")} className="field mt-1.5">{f.games.map((g) => <option key={g} value={g}>{GAME_LABEL[g]}</option>)}</select></label>}</div>}
        </>}
      </div>

      {err && <p role="alert" className="mt-8 rounded-2xl bg-red-50 px-5 py-4 font-semibold text-red-800">{err}</p>}
      <div className="sticky bottom-0 mt-8 flex flex-wrap gap-3 border-t border-slate-200 bg-white/95 py-4">
        {editing ? <button type="button" disabled={busy} onClick={() => save()} className="btn btn-primary">{busy ? "Guardando" : "Guardar cambios"}</button> : <><button type="button" disabled={busy} onClick={() => save("OPEN")} className="btn btn-primary">{busy ? "Un momento" : "Publicar ahora"}</button><button type="button" disabled={busy} onClick={() => save("DRAFT")} className="btn btn-line">Guardar borrador</button></>}
        <button type="button" onClick={onCancel} className="btn text-slate-600 hover:text-slate-900">Descartar</button>
      </div>
    </div>
  );
}
