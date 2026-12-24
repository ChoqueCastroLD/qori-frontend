import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Countdown from "../Countdown";
import Icon from "../Icon";
import { useServerNow } from "../ui/hooks";
import { api, type Raffle } from "../../lib/api";
import { askAgain, enterShow, justTried } from "../../lib/enter";
import { live } from "../../lib/live";
import { localDate, syncClock } from "../../lib/time";

interface Props { slug: string; kind: string; closesAt: string; status: string; round: string | null; roundAt: string | null; root: string | null; }

const player = () => import("../ShowPlayer");
const ShowPlayer = lazy(player);

/**
 * From the countdown to the first frame of the show. The half minute between
 * closing the list and drawing is the most important one for trust, so instead
 * of a spinner it tells what is happening and why nobody can cheat.
 */
export default function DrawStage(p: Props) {
  const now = useServerNow(500);
  const [r, setR] = useState(p);
  const title = useRef("");
  const left = now ? new Date(p.closesAt).getTime() - now : Infinity;
  const over = left <= 0 || r.status !== "OPEN";
  const [here, setHere] = useState(false); // the show opened on top of this page
  const [again, setAgain] = useState(false);
  useEffect(() => setAgain(justTried()), []);
  // Have the show downloaded by the time it's needed.
  const soon = left <= 60_000;
  useEffect(() => { if (soon) void (p.kind === "BINGO" ? import("../bingo/BingoPage") : player()).catch(() => {}); }, [soon, p.kind]);

  useEffect(() => { if (here) document.documentElement.style.overflow = "hidden"; }, [here]);

  // Follow the raffle until something happens: closely from the last seconds on,
  // and now and then before that. An early draw has no countdown to warn about
  // it, and the live channel that does may be blocked on this network.
  const watching = again || left < 5000 || r.status !== "OPEN";
  useEffect(() => {
    if (here) return;
    let stop = false, timer = 0;
    const next = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(check, ms); };
    const calm = () => (live().up ? 30_000 : 10_000) * (0.8 + Math.random() * 0.4);
    const check = async () => {
      const sent = Date.now();
      const res = await api<Raffle & { serverNow: number }>(`/raffles/${p.slug}`);
      if (stop) return;
      if (res.ok) {
        syncClock(res.data.serverNow, sent);
        const d = res.data;
        // The rest of the wait for a bingo is in its hall, with everybody.
        if (d.status === "DRAWING" || (d.status === "CLOSED" && d.kind === "BINGO" && !d.blocked)) { if (!enterShow(p.slug, d.kind)) setHere(true); return; }
        if (d.status === "CANCELLED" || d.status === "DRAWN" || d.blocked || (d.status === "OPEN" && d.closesAt && Date.parse(d.closesAt) > Date.parse(p.closesAt) + 1000)) { askAgain(); return; }
        setR({ ...p, status: d.status, round: d.fairness.drandRound, roundAt: d.fairness.drandRoundAt ?? null, root: d.fairness.ticketsRoot });
      }
      next(watching ? 1500 : calm());
    };
    next(watching ? 0 : calm());
    const off = live().on((e) => { if ("t" in e && e.t === "raffles") next(watching ? 0 : Math.random() * 1500); });
    return () => { stop = true; window.clearTimeout(timer); off(); };
  }, [watching, here, p]);

  // Someone in another tab should notice it's about to start.
  const calling = !here && (over || soon);
  useEffect(() => {
    if (!calling) return;
    title.current ||= document.title;
    let on = false;
    const id = window.setInterval(() => { on = !on; document.title = on ? "Empieza ahora | qori" : title.current; }, 1000);
    return () => { window.clearInterval(id); document.title = title.current; };
  }, [calling]);

  if (here) return createPortal(<div className="fixed inset-0 z-[60] overflow-y-auto bg-white"><Suspense fallback={null}><ShowPlayer slug={p.slug} /></Suspense></div>, document.body);

  if (over) {
    const sealed = r.status === "CLOSED" || r.status === "DRAWING";
    const wait = r.roundAt && now ? Math.max(0, Math.ceil((new Date(r.roundAt).getTime() - now) / 1000)) : null;
    const steps: [boolean, string, string][] = [
      [sealed, sealed ? "Lista de participantes cerrada" : "Cerrando la lista de participantes", sealed && r.root ? `Su huella ya es pública: ${r.root.slice(0, 16)}…` : "Nadie más puede entrar."],
      [sealed && wait === 0, wait ? `drand emite el azar en ${wait} s` : "Leyendo el azar de drand", r.round ? `Ronda ${r.round}. Ese valor todavía no existía al cerrar la lista.` : "Una fuente pública que nadie controla."],
      [false, "Empieza el show", "Entras solo, no cierres esta página."],
    ];
    const current = steps.findIndex(([done]) => !done);
    return (
      <div className="qori-glow rounded-3xl bg-slate-900 p-6 text-white" role="status">
        <p className="flex items-center gap-2 text-sm font-bold text-gold-300"><span className="live-dot" /> Está por empezar</p>
        <ol className="mt-5 space-y-4">
          {steps.map(([done, t, d], i) => (
            <li key={i} className={`flex gap-3 transition-opacity ${i > current ? "opacity-45" : ""}`}>
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? "bg-emerald-400 text-slate-900" : i === current ? "border-2 border-gold-300 border-t-transparent animate-spin" : "border-2 border-white/25"}`}>{done && <Icon name="check" className="h-3.5 w-3.5" />}</span>
              <span><strong className="block">{t}</strong><span className="text-sm text-white/65">{d}</span></span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (soon) return (
    <div className="qori-glow rounded-3xl bg-slate-900 p-6 text-center text-white">
      <p className="text-sm font-bold text-gold-300">Empieza en</p>
      <div key={Math.ceil(left / 1000)} className="nums qori-pop font-display text-8xl font-extrabold leading-none">{Math.ceil(left / 1000)}</div>
      <p className="mt-2 text-sm text-white/70">No cierres esta página: el show arranca solo.</p>
      {p.kind === "BINGO" && <a href={`/bingo/${p.slug}`} className="btn btn-gold mt-4 w-full">Entrar a la sala</a>}
    </div>
  );

  return (
    <div className="card p-5 sm:p-6">
      <p className="mb-3 text-sm font-semibold text-slate-500">Se sortea en vivo en</p>
      <Countdown to={p.closesAt} />
      <p className="mt-4 text-sm text-slate-600 first-letter:uppercase">{now ? localDate(p.closesAt) : "\u00a0"}</p>
      {left <= 300_000 && <p className="mt-3 rounded-xl bg-gold-50 px-3.5 py-2.5 text-sm font-semibold text-gold-800">Falta muy poco. Deja esta página abierta.</p>}
      {p.kind === "BINGO" && <a href={`/bingo/${p.slug}`} className={`btn mt-4 w-full ${left <= 900_000 ? "btn-dark" : "btn-line"}`}><Icon name="users" className="h-4.5 w-4.5" /> {left <= 900_000 ? "Entrar a la sala" : "Ver la sala"}</a>}
    </div>
  );
}
