import { useRef, useState } from "react";
import Icon from "./Icon";
import type { Check, CheckId } from "../lib/fair/verify";
import { celebrate } from "../lib/toast";

const STEPS: [CheckId, string][] = [
  ["seed", "La semilla es la que se comprometió"], ["list", "La lista de participantes no cambió"],
  ["drand", "El azar salió de drand"], ["result", "El resultado es el mismo"],
];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs a real verification of the last draw in the visitor's browser. */
export default function LiveProof({ slug, title, kind }: { slug: string; title: string; kind: string }) {
  const [state, setState] = useState<"idle" | "running" | "done" | "error">("idle");
  const [checks, setChecks] = useState<Partial<Record<CheckId, Check>>>({});
  const [ms, setMs] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  async function run() {
    setState("running"); setChecks({});
    const t0 = performance.now();
    try {
      const { verifyRaffle } = await import("../lib/fair/verify");
      const out = await verifyRaffle(slug);
      setMs(Math.round(performance.now() - t0));
      // The maths takes milliseconds: pace the ticks so they can be followed.
      for (const c of out.checks) { setChecks((p) => ({ ...p, [c.id]: c })); await wait(350); }
      setState("done");
      if (out.checks.every((c) => c.ok !== false)) celebrate(box.current?.querySelector("[data-result]"));
    } catch { setState("error"); }
  }
  const allOk = state === "done" && Object.values(checks).every((c) => c!.ok !== false);

  return (
    <div ref={box} className="stage flex-1 rounded-2xl p-5 sm:p-6">
      <p className="t-label text-gold-300">{kind === "BINGO" ? "Último bingo" : "Último sorteo"}</p>
      <p className="t-heading mt-1.5">{title}</p>
      <ul className="mt-5 space-y-3.5" aria-live="polite">
        {STEPS.map(([id, label]) => {
          const c = checks[id];
          return (
            <li key={id} className="flex gap-3">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${!c ? "bg-white/10 text-white/40" : c.ok === false ? "bg-red-500 text-white" : c.ok === null ? "bg-gold-400 text-slate-900" : "bg-emerald-400 text-slate-900"}`}>
                {c ? <span key="t" className="pop-in flex"><Icon name={c.ok === false ? "x" : c.ok === null ? "info" : "check"} className="h-3.5 w-3.5" /></span> : <span className={`h-1.5 w-1.5 rounded-full bg-current ${state === "running" ? "animate-pulse" : ""}`} />}
              </span>
              <span className="min-w-0"><span className={`font-semibold ${c ? "text-white" : "text-white/75"}`}>{c?.title ?? label}</span>{c && <span className="animate-rise mt-0.5 block text-sm leading-relaxed text-white/70">{c.detail}</span>}</span>
            </li>
          );
        })}
      </ul>
      {state === "done" ? (
        <div data-result className={`animate-rise mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl px-4 py-3.5 ${allOk ? "bg-emerald-400/15 text-emerald-200" : "bg-red-500/20 text-red-100"}`}>
          <strong>{allOk ? `Correcto. Tu navegador lo repitió en ${ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`}.` : "Hay una diferencia en este sorteo."}</strong>
          <a href={`/verificar?slug=${slug}`} className="font-bold underline underline-offset-2">Ver el detalle</a>
        </div>
      ) : (
        <button type="button" onClick={run} disabled={state === "running"} aria-busy={state === "running"} className="btn btn-gold mt-6 w-full">{state === "error" ? "No se pudo, reintentar" : "Comprobarlo ahora"}</button>
      )}
    </div>
  );
}
