import { useState } from "react";
import Icon from "../Icon";
import Lingotes from "../ui/Lingotes";
import Field from "../ui/Field";
import { api } from "../../lib/api";
import { img } from "../../lib/img";
import { lingotesToUsd, num, pct, unitName, units, usd } from "../../lib/format";
import { ago, timeLeft } from "../../lib/time";
import { Act, None, sayError, Stat, Table, Tag, useGet, useSay, Wait, when } from "./kit";
import { Broadcast } from "./Messages";
import RaffleForm from "./RaffleForm";

export default function Raffles({ me }: { me: string }) {
  const { data, reload } = useGet<any[]>("/admin/raffles"), [show, setShow] = useState<"now" | "past">("now"), [form, setForm] = useState<any>(null);
  if (!data) return <Wait />;
  if (form) return <RaffleForm from={form} onDone={() => { setForm(null); reload(); }} onCancel={() => setForm(null)} />;
  const now = ["DRAFT", "OPEN", "CLOSED", "DRAWING"], list = data.filter((r) => now.includes(r.status) === (show === "now"));
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div role="group" className="flex rounded-full bg-slate-100 p-1">{([["now", "Activos y borradores"], ["past", "Terminados"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className="rounded-full px-4 py-2 text-sm font-bold text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-900 aria-pressed:shadow-sm">{l}</button>)}</div><button type="button" onClick={() => setForm({})} className="btn btn-primary"><Icon name="plus" className="h-5 w-5" /> Crear sorteo</button></div>
      {list.length === 0 ? <None>{show === "now" ? "No hay ningún sorteo activo. Crea uno para empezar." : "Todavía no terminó ninguno."}</None> : <ul className="space-y-3">{list.map((r) => <Row key={r.id} r={r} me={me} reload={reload} onEdit={() => setForm({ edit: r })} onCopy={() => setForm({ copy: r })} />)}</ul>}
    </div>
  );
}

function Row({ r, me, reload, onEdit, onCopy }: { r: any; me: string; reload: () => void; onEdit: () => void; onCopy: () => void }) {
  const [open, setOpen] = useState(false), bingo = r.kind === "BINGO", sold = bingo ? r._count.bingoCards : r._count.tickets, unit = unitName(r.kind), live = (bingo ? r.bingoGame : r.show)?.endsAt && new Date((bingo ? r.bingoGame : r.show).endsAt).getTime() > Date.now();
  return (
    <li className="card overflow-hidden"><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-4 p-4 text-left hover:bg-slate-50"><img src={img(r.images[0], 160)} alt="" className="h-14 w-20 shrink-0 rounded-xl object-cover" />
      <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><strong className="max-w-full truncate text-slate-900">{r.title}</strong><Tag s={live ? "DRAWING" : r.status} />{r.blocked && <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">En pausa</span>}</span><span className="mt-0.5 block text-sm text-slate-500 sm:truncate">{bingo ? "Bingo" : "Sorteo"}, {num(sold)} de {num(r.totalTickets)} {unit}{r.minTickets > 1 && `, mínimo ${num(r.minTickets)}`}{r.status === "OPEN" && r.closesAt && `, cierra en ${timeLeft(r.closesAt) || "breve"}`}{r.status === "DRAWN" && r.drawnAt && `, ${when(r.drawnAt)}`}</span></span>
      <Icon name="chevron-down" className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} /></button>
      {open && <Detail r={r} me={me} sold={sold} live={live} reload={reload} onEdit={onEdit} onCopy={onCopy} />}</li>
  );
}

function Detail({ r, me, sold, live, reload, onEdit, onCopy }: { r: any; me: string; sold: number; live: boolean; reload: () => void; onEdit: () => void; onCopy: () => void }) {
  const { data: d } = useGet(`/admin/raffles/${r.id}/detail`), say = useSay(), [announce, setAnnounce] = useState(false), [reason, setReason] = useState("");
  const bingo = r.kind === "BINGO", unit = unitName(r.kind), open = r.status === "OPEN", draft = r.status === "DRAFT", free = r.ticketPrice === 0;
  const send = async (path: string, ok: string | ((x: any) => string), init: Parameters<typeof api>[1] = { method: "POST" }) => { const x = await api(`/admin/raffles/${r.id}${path}`, init); say(x.ok ? (typeof ok === "string" ? ok : ok(x.data)) : x.error === "below_min_tickets" ? `Tiene ${x.data.ticketCount} de ${x.data.minTickets}: no llega al mínimo.` : sayError(x), !x.ok); if (x.ok) reload(); };
  return (
    <div className="space-y-7 border-t border-slate-200 p-5">
      <div className="flex flex-wrap gap-2.5">
        {draft && <Act className="btn btn-sm btn-primary" ask={{ title: `Publicar ${r.title}`, text: <>Aparece en el sitio y la gente puede entrar desde ahora. {r.closesAt && <>Se sortea el <strong>{when(r.closesAt)}</strong></>}</> }} go="Publicar" run={() => send("", "Publicado.", { method: "PATCH", body: { status: "OPEN" } })}>Publicar</Act>}
        <a href={`/sorteos/${r.slug}`} className="btn btn-sm btn-line">{draft ? "Vista previa" : "Ver en el sitio"}</a><button type="button" onClick={onEdit} className="btn btn-sm btn-line">Editar</button><button type="button" onClick={onCopy} className="btn btn-sm btn-line">Duplicar</button>
        {open && !r.blocked && <button type="button" onClick={() => setAnnounce(!announce)} className="btn btn-sm btn-line">Anunciar</button>}
        {open && <Act disabled={sold < Math.max(1, r.minTickets)} ask={{ title: "Sortear ahora", text: <>Se cierra la lista con {units(sold, r.kind)} y el sorteo empieza en menos de un minuto, sin esperar a la fecha publicada. Los que estén en la página entran solos. <strong>No se puede deshacer.</strong></> }} go="Cerrar y sortear" run={() => send("/draw", (x) => `Lista cerrada. Empieza en ${Math.max(1, Math.round((new Date(x.drawsAt).getTime() - Date.now()) / 1000))} segundos.`)}>Sortear ahora</Act>}
        {(open || r.blocked) && (r.blocked ? <Act go="Reanudar" ask={{ title: `Reanudar ${r.title}`, text: !r.closesAt || new Date(r.closesAt).getTime() > Date.now() ? <>Vuelve a recibir participantes.{r.closesAt && <> Se sortea el <strong>{when(r.closesAt)}</strong></>}</> : sold >= Math.max(1, r.minTickets) ? <>Su fecha ya pasó ({when(r.closesAt)}): <strong>se sortea en cuanto lo reanudes</strong>. Si prefieres otra fecha, edítalo antes.</> : <>Su fecha ya pasó ({when(r.closesAt)}) y no llega al mínimo: <strong>se cancela en cuanto lo reanudes</strong>, se devuelven los lingotes y se avisa por correo. Si prefieres otra fecha, edítalo antes.</> }} run={() => send("/block", "Reanudado.", { body: { blocked: false } })}>Reanudar</Act> : <Act go="Poner en pausa" ask={{ title: "Poner en pausa", text: <><p>Sigue visible, pero nadie puede entrar y no se sortea hasta que lo reanudes.</p><label className="mt-4 block font-semibold text-slate-900">Motivo (lo ve la gente)<input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className="field mt-1.5" /></label></> }} run={() => send("/block", "En pausa.", { body: { blocked: true, reason } })}>Pausar</Act>)}
        {(open || draft) && <Act ask={{ title: `Cancelar ${r.title}`, text: <>{sold > 0 ? (free ? `Era gratis: las ${num(sold)} participaciones se anulan y se avisa por correo.` : `Se devuelven los lingotes a quienes compraron ${units(sold, r.kind)} y se les avisa por correo.`) : "No tiene participantes."} <strong>No se puede deshacer.</strong></> }} go="Cancelar el sorteo" run={() => send("/cancel", (x) => `Cancelado. Se devolvieron ${num(x.refundedLingotes)} lingotes en ${x.refundedOrders} compras.`)}>Cancelar</Act>}
        {(draft || r.status === "CANCELLED" || free) && r.status !== "DRAWN" && <Act ask={{ title: `Borrar ${r.title}`, text: "Desaparece del todo, con sus participantes y su chat. Es para borradores y pruebas." }} go="Borrar para siempre" className="btn btn-sm btn-line text-red-700" run={() => send("", "Borrado.", { method: "DELETE" })}>Borrar</Act>}
        {r.status === "DRAWN" && !r.legacy && <><a href={bingo ? `/bingo/${r.slug}` : `/sorteos/${r.slug}/show`} className="btn btn-sm btn-line">Repetición</a><a href={`/verificar?slug=${r.slug}`} className="btn btn-sm btn-line">Verificar</a></>}
        {bingo && live && <Act run={() => send("/bingo-finish", "Final adelantado.")} ask={{ title: "Adelantar el final", text: "El ganador ya está decidido: esto solo salta las bolas que faltan para todos los que están mirando." }} go="Saltar al final">Adelantar el final</Act>}
      </div>
      {r.blocked && r.blockReason && <p className="rounded-xl bg-red-50 px-4 py-3 text-red-900">En pausa: {r.blockReason}</p>}
      {announce && <div className="rounded-2xl border border-slate-200 p-5"><h3 className="mb-3 font-bold text-slate-900">Anunciar por correo y notificación</h3><Broadcast path={`/admin/raffles/${r.id}/promo-email`} me={me} what="raffle" /></div>}
      {bingo && open && <BingoTools r={r} done={reload} />}
      {!d ? <Wait /> : <>
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4"><Stat label="Llenado" value={`${pct(sold, r.totalTickets)} %`} note={d.metrics.reachedMin ? "ya llega al mínimo" : `faltan ${num(r.minTickets - sold)} para el mínimo`} /><Stat label="Personas" value={num(d.metrics.uniqueBuyers)} note={`${num(d.metrics.orders)} compras`} /><Stat label="Entra" value={usd(d.metrics.revenueUsdCents)} note="en lingotes, sin los de regalo" /><Stat label="Queda" value={`${d.metrics.profitUsdCents < 0 ? "−" : ""}${usd(Math.abs(d.metrics.profitUsdCents))}`} note={`premio de ${usd(d.metrics.prizeCostUsdCents)}`} /></div>
        {d.participants.length > 0 && <Table head={["Persona", bingo ? "Tarjetas" : "Tickets", "Gastó", "Cuenta", "Mensaje"]}>{d.participants.slice(0, 300).map((p: any) => <tr key={p.userId}><td><strong className="text-slate-900">{p.nickname ?? "Sin apodo"}</strong>{p.sameIp > 0 && <span className="ml-2 rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-gold-800">misma conexión que {p.sameIp} más</span>}<span className="block text-sm text-slate-500">{p.email}{p.country && `, ${p.country}`}</span></td><td className="nums font-bold text-slate-900" title={p.numbers.join(", ")}>{num(p.tickets)}</td><td>{p.lingotesSpent ? <Lingotes n={p.lingotesSpent} /> : "Gratis"}</td><td className="whitespace-nowrap text-sm">{ago(p.accountCreatedAt)}</td><td className="max-w-64 text-sm text-slate-600">{p.comments.join(". ")}</td></tr>)}</Table>}
        {d.participants.length > 300 && <p className="text-sm text-slate-500">Se muestran 300 de {num(d.participants.length)}.</p>}
        {(r.blockHistory?.length > 0 || d.raffle.changeLog.length > 0) && <details><summary className="font-semibold text-slate-700">Historial de cambios</summary><ul className="mt-3 space-y-1.5 text-sm text-slate-600">{[...(r.blockHistory ?? []).map((h: any) => ({ at: h.at, text: h.action === "block" ? `En pausa: ${h.reason}` : "Reanudado" })), ...d.raffle.changeLog.map((c: any) => ({ at: c.at, text: `${c.field}: de ${c.from ?? "nada"} a ${c.to ?? "nada"}` }))].sort((a, b) => b.at.localeCompare(a.at)).map((h, i) => <li key={i}>{when(h.at)}. {h.text}</li>)}</ul></details>}
      </>}
      {!free && <p className="text-sm text-slate-500">Cada {unit.slice(0, -1)} cuesta {num(r.ticketPrice)} lingotes ({lingotesToUsd(r.ticketPrice)}).</p>}
    </div>
  );
}

function BingoTools({ r, done }: { r: any; done: () => void }) {
  const [who, setWho] = useState(""), [n, setN] = useState("1"), say = useSay();
  const post = async (path: string, body: object | undefined, ok: (x: any) => string) => { const x = await api(`/admin/raffles/${r.id}/${path}`, { method: "POST", ...(body ? { body } : {}) }); say(x.ok ? ok(x.data) : sayError(x), !x.ok); if (x.ok) done(); };
  return (
    <details className="rounded-2xl border border-slate-200 p-5"><summary className="font-bold text-slate-900">Regalar tarjetas y ensayar</summary>
      <div className="mt-5 flex flex-wrap items-end gap-4"><Field label="Correo o @usuario" value={who} onChange={(e) => setWho(e.target.value)} /><div className="w-28"><Field label="Tarjetas" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, ""))} /></div><Act className="btn btn-line" disabled={!who.trim() || !Number(n)} run={() => { const w = who.trim(); return post("bingo-grant", { ...(w.includes("@") && !w.startsWith("@") ? { email: w } : { username: w.replace(/^@/, "") }), count: Number(n) }, (x) => `Regaladas ${x.granted} tarjetas.`); }}>Regalar</Act></div>
      <p className="mt-6 text-slate-600">Ensayo: llena el bingo con jugadores inventados para probar la sala. Solo funciona si no hay jugadores reales y, mientras estén, nadie más puede entrar.</p>
      <div className="mt-3 flex flex-wrap gap-2.5"><Act run={() => post("bingo-testfill", { count: Math.min(60, r.totalTickets), players: 12 }, (x) => `Creadas ${x.created} tarjetas de prueba.`)}>Llenar con pruebas</Act><Act run={() => post("bingo-testclean", undefined, (x) => `Quitados ${x.users} jugadores de prueba.`)}>Quitar las pruebas</Act></div>
    </details>
  );
}
