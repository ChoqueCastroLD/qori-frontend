import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import Avatar from "./ui/Avatar";
import { NotVerifiable, verifyRaffle, type AuditCard, type Check, type Outcome, type Participant } from "../lib/fair/verify";
import { colsToCard, completionIndex, letterOf, type BingoCols } from "../lib/fair/bingo";
import { GAME_LABEL, num } from "../lib/format";
import { useMe } from "./ui/hooks";
import { celebrate } from "../lib/toast";

export interface Option { slug: string; title: string; kind: string; when: string; }
type State = { s: "idle" } | { s: "running"; checks: Check[] } | { s: "done"; out: Outcome } | { s: "error"; text: string };

/** Pick a finished raffle and repeat its draw, step by step, in this browser. */
export default function Verifier({ options, initial }: { options: Option[]; initial: string | null }) {
  const [slug, setSlug] = useState(initial ?? options[0]?.slug ?? "");
  const [state, setState] = useState<State>({ s: "idle" });
  const run = useRef(0);

  async function verify(target: string) {
    const mine = ++run.current;
    setSlug(target);
    setState({ s: "running", checks: [] });
    history.replaceState(history.state, "", `/verificar?slug=${encodeURIComponent(target)}`);
    try {
      const out = await verifyRaffle(target, (c) => { if (mine === run.current) setState((p) => (p.s === "running" ? { s: "running", checks: [...p.checks, c] } : p)); });
      if (mine === run.current) { setState({ s: "done", out }); if (out.ok) requestAnimationFrame(() => celebrate(document.querySelector("[data-verdict]"))); }
    } catch (e) {
      if (mine === run.current) setState({ s: "error", text: e instanceof NotVerifiable ? e.message : "No se pudieron cargar los datos de este sorteo. Revisa el enlace o tu conexión." });
    }
  }
  const picker = useRef<HTMLSelectElement>(null);
  // Also if they picked one before this script arrived.
  useEffect(() => { const early = picker.current?.value; if (initial || (early && early !== slug)) void verify(early || initial!); }, []);

  const checks = state.s === "running" ? state.checks : state.s === "done" ? state.out.checks : [];
  const chosen = options.find((o) => o.slug === slug);
  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="sorteo" className="sr-only">Sorteo</label>
        <select ref={picker} id="sorteo" value={slug} onChange={(e) => verify(e.target.value)} className="field sm:flex-1">
          {!chosen && slug && <option value={slug}>{slug}</option>}
          {options.map((o) => <option key={o.slug} value={o.slug}>{o.title} ({o.when})</option>)}
        </select>
        <button type="button" onClick={() => verify(slug)} disabled={!slug || state.s === "running"} aria-busy={state.s === "running"} className="btn btn-primary min-h-[2.875rem] sm:min-w-32">{state.s === "done" ? "Repetir" : "Comprobar"}</button>
      </div>

      {state.s === "error" && <p role="alert" className="note note-wait mt-6">{state.text}</p>}
      {state.s === "done" && (
        <div role="status" data-verdict className={`animate-rise mt-8 flex items-center gap-4 rounded-2xl px-5 py-5 sm:px-6 ${state.out.ok ? "bg-emerald-700 text-white" : "bg-red-700 text-white"}`}>
          <span className="pop-in flex"><Icon name={state.out.ok ? "check-circle" : "x"} className="h-9 w-9 shrink-0" /></span>
          <div><p className="font-display text-xl font-extrabold">{state.out.ok ? "El sorteo es correcto" : "Algo no coincide"}</p><p className="text-white/90">{state.out.ok ? "Tu navegador lo repitió completo y llegó al mismo resultado." : "Escríbenos a support@qori.cc con una captura de esta página."}</p></div>
        </div>
      )}
      {checks.length > 0 && (
        <ol className="mt-8 space-y-6" aria-live="polite">
          {checks.map((c) => (
            <li key={c.id} className="flex animate-rise gap-4">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${c.ok === false ? "bg-red-600 text-white" : c.ok === null ? "bg-gold-400 text-slate-900" : "bg-emerald-700 text-white"}`}><Icon name={c.ok === false ? "x" : c.ok === null ? "info" : "check"} className="h-4 w-4" /></span>
              <div><h2 className="font-sans text-lg font-bold tracking-normal text-slate-900">{c.title}</h2><p className="mt-1 leading-relaxed text-slate-600">{c.detail}</p></div>
            </li>
          ))}
        </ol>
      )}
      {state.s === "done" && state.out.show && <ShowDetail slug={slug} {...state.out.show} />}
      {state.s === "done" && state.out.bingo && <BingoDetail slug={slug} {...state.out.bingo} />}
    </div>
  );
}

function ShowDetail({ slug, result, participants }: { slug: string } & NonNullable<Outcome["show"]>) {
  const me = useMe();
  const [q, setQ] = useState("");
  // Where each ticket fell: which round, and in which place overall.
  const fate = useMemo(() => {
    const m = new Map<number, { stage: number; order: number }>();
    let order = 0;
    result.stages.forEach((s, stage) => s.eliminated.forEach((i) => m.set(i, { stage, order: ++order })));
    return m;
  }, [result]);
  const mine = me ? participants.map((p, i) => [p, i] as const).filter(([p]) => p.ownerId === me.id) : [];
  const term = q.trim().toLowerCase().replace(/^#/, "");
  const shown = term ? participants.map((p, i) => [p, i] as const).filter(([p]) => String(p.number) === term || p.nickname?.toLowerCase().includes(term)) : mine;
  const line = (p: Participant, i: number) => {
    const f = fate.get(i), place = result.winners.indexOf(i);
    return <li key={i} className="flex items-center gap-3 py-3"><Avatar src={p.avatarUrl} name={p.nickname} size={34} /><span className="min-w-0 flex-1 truncate"><strong className="nums text-slate-900">#{p.number}</strong> <span className="text-slate-600">{p.nickname ?? "Usuario"}</span></span><span className={`shrink-0 text-right text-sm ${place >= 0 ? "font-bold text-gold-800" : "text-slate-600"}`}>{place >= 0 ? (result.winners.length > 1 ? `Ganó el puesto ${place + 1}` : "Ganó") : f ? `Cayó ${num(f.order)}.º, en ${GAME_LABEL[result.stages[f.stage].game] ?? "la ronda"}` : ""}</span></li>;
  };
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-extrabold text-slate-900">¿Qué pasó con cada ticket?</h2>
      <p className="mt-2 text-slate-600">{result.stages.map((s) => `${GAME_LABEL[s.game] ?? s.game}: ${num(s.eliminated.length)} fuera`).join(". ")}.</p>
      <label htmlFor="buscar" className="sr-only">Número de ticket o apodo</label>
      <input id="buscar" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un número o un apodo" className="field mt-4" />
      {term && !shown.length
        ? <p className="mt-4 text-slate-600">No hay nadie con ese número o apodo.</p>
        : <ul className="mt-3 divide-y divide-slate-200">{(shown.length ? shown.slice(0, 60) : result.winners.map((i) => [participants[i], i] as const)).map(([p, i]) => line(p, i))}</ul>}
      <a href={`/sorteos/${slug}/show`} className="btn btn-line mt-6 max-w-full"><Icon name="play" className="h-4 w-4" /> Ver la repetición del show</a>
    </section>
  );
}

const COLS = ["B", "I", "N", "G", "O"] as const;
export function MiniCard({ cols, drawn, title }: { cols: BingoCols; drawn: Set<number>; title: string }) {
  const card = colsToCard(cols);
  return (
    <figure className="card p-4"><figcaption className="mb-3 truncate font-bold text-slate-900">{title}</figcaption>
      <div className="grid grid-cols-5 gap-1 text-center">{COLS.map((l) => <span key={l} className="font-display font-extrabold text-emerald-800">{l}</span>)}
        {Array.from({ length: 5 }, (_, row) => COLS.map((l) => { const n = card[l][row]; const hit = n === null || drawn.has(n); return <span key={l + row} className={`nums flex aspect-square items-center justify-center rounded-md text-sm font-bold ${n === null ? "bg-gold-400 text-slate-900" : hit ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-500"}`}>{n ?? <Icon name="star" className="h-4 w-4" />}</span>; }))}
      </div>
    </figure>
  );
}
function BingoDetail({ slug, balls, lastBall, cards, players, winningSeqs }: { slug: string } & NonNullable<Outcome["bingo"]>) {
  const me = useMe();
  const [q, setQ] = useState("");
  const drawn = useMemo(() => new Set(balls.slice(0, lastBall + 1)), [balls, lastBall]);
  const name = (c: AuditCard) => players.get(c.ownerId)?.nickname ?? "Jugador";
  const term = q.trim().toLowerCase();
  const found = term ? cards.filter((c) => String(c.seq) === term || name(c).toLowerCase().includes(term)) : [];
  const mine = me ? cards.filter((c) => c.ownerId === me.id && !winningSeqs.includes(c.seq)) : [];
  const title = (c: AuditCard) => `Tarjeta ${c.seq}, ${name(c)}`;
  return (
    <section className="mt-12 space-y-10">
      <div><h2 className="text-2xl font-extrabold text-slate-900">Las {lastBall + 1} bolas que salieron</h2>
        <ol className="mt-4 flex flex-wrap gap-1.5">{balls.slice(0, lastBall + 1).map((b, i) => <li key={b} title={`Bola ${i + 1}: ${letterOf(b)}${b}`} className={`nums flex h-9 min-w-9 items-center justify-center rounded-full px-1.5 text-sm font-bold ${i === lastBall ? "bg-gold-400 text-slate-900" : "bg-slate-100 text-slate-700"}`}>{b}</li>)}</ol></div>
      <div><h2 className="text-2xl font-extrabold text-slate-900">{winningSeqs.length > 1 ? "Tarjetas ganadoras" : "Tarjeta ganadora"}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{cards.filter((c) => winningSeqs.includes(c.seq)).map((c) => <MiniCard key={c.seq} cols={c.cols} drawn={drawn} title={title(c)} />)}</div></div>
      {mine.length > 0 && <div><h2 className="text-2xl font-extrabold text-slate-900">Tus tarjetas</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{mine.slice(0, 10).map((c) => <MiniCard key={c.seq} cols={c.cols} drawn={drawn} title={`Tarjeta ${c.seq}, completa en la bola ${completionIndex(colsToCard(c.cols), balls) + 1}`} />)}</div></div>}
      <div><h2 className="text-2xl font-extrabold text-slate-900">Busca otra tarjeta</h2><label htmlFor="tarjeta" className="sr-only">Número de tarjeta o apodo</label><input id="tarjeta" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número de tarjeta o apodo" className="field mt-4" />
        {term && (found.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{found.slice(0, 12).map((c) => <MiniCard key={c.seq} cols={c.cols} drawn={drawn} title={title(c)} />)}</div> : <p className="mt-4 text-slate-600">No hay ninguna tarjeta con ese número o apodo.</p>)}</div>
      <a href={`/bingo/${slug}`} className="btn btn-line"><Icon name="play" className="h-4 w-4" /> Ver la repetición del bingo</a>
    </section>
  );
}
