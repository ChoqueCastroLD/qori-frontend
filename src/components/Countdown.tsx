import { partsUntil } from "../lib/time";
import { useServerNow } from "./ui/hooks";

const pad = (n: number) => String(n).padStart(2, "0");

/** Big flip-clock countdown. `tone` follows the surface it sits on. */
export default function Countdown({ to, tone = "light", size = "md" }: { to: string; tone?: "light" | "dark"; size?: "md" | "lg" }) {
  const now = useServerNow(1000);
  const t = partsUntil(to, now || new Date(to).getTime());
  const cells: [number, string][] = t.d > 0 ? [[t.d, t.d === 1 ? "día" : "días"], [t.h, "horas"], [t.m, "min"], [t.s, "seg"]] : [[t.h, "horas"], [t.m, "min"], [t.s, "seg"]];
  const box = tone === "dark" ? "bg-white/10 text-white" : "bg-slate-900 text-white";
  const digits = size === "lg" ? "h-16 min-w-16 text-4xl sm:h-20 sm:min-w-20 sm:text-5xl" : "h-13 min-w-13 text-3xl max-[359px]:h-11 max-[359px]:min-w-11 max-[359px]:text-2xl";
  return (
    <div role="timer" aria-label={now ? `Faltan ${cells.map(([v, l]) => `${v} ${l}`).join(", ")}` : undefined} className="flex items-start gap-2 max-[359px]:gap-1">
      {cells.map(([v, l], i) => (
        <div key={l} className="flex items-start gap-2 max-[359px]:gap-1">
          {i > 0 && <span aria-hidden="true" className={`font-display font-bold ${size === "lg" ? "pt-3 text-2xl sm:pt-4 sm:text-3xl" : "pt-2 text-xl"} ${tone === "dark" ? "text-white/40" : "text-slate-300"}`}>:</span>}
          <div className="text-center">
            <div className={`nums flex items-center justify-center overflow-hidden rounded-xl px-2 font-display font-extrabold ${box} ${digits}`}><span key={now ? v : "x"} className={now ? "qori-flip" : "opacity-40"}>{now ? pad(v) : "--"}</span></div>
            <div className={`mt-1.5 text-xs font-semibold ${tone === "dark" ? "text-white/60" : "text-slate-500"}`}>{l}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
