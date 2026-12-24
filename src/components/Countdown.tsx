import { partsUntil } from "../lib/time";
import { useServerNow } from "./ui/hooks";

const pad = (n: number) => String(n).padStart(2, "0");

/** Flip-clock countdown: only the pair that changed flips. Its colours follow
 * the surface it sits on (`.flip` in global.css); `tone` is for the words. */
export default function Countdown({ to, tone = "light", size = "md" }: { to: string; tone?: "light" | "dark"; size?: "md" | "lg" }) {
  const now = useServerNow(1000);
  const t = partsUntil(to, now || new Date(to).getTime());
  const cells: [number, string][] = t.d > 0 ? [[t.d, t.d === 1 ? "día" : "días"], [t.h, "horas"], [t.m, "min"], [t.s, "seg"]] : [[t.h, "horas"], [t.m, "min"], [t.s, "seg"]];
  const digits = size === "lg" ? "h-16 min-w-16 text-4xl max-[359px]:h-14 max-[359px]:min-w-14 max-[359px]:text-3xl sm:h-20 sm:min-w-20 sm:text-5xl" : "h-12 min-w-12 text-[1.625rem]";
  const colon = size === "lg" ? "h-16 text-2xl max-[359px]:h-14 sm:h-20 sm:text-3xl" : "h-12 text-xl";
  return (
    <div role="timer" aria-label={now ? `Faltan ${cells.map(([v, l]) => `${v} ${l}`).join(", ")}` : undefined} className="flex items-start gap-1.5">
      {cells.map(([v, l], i) => (
        <div key={l} className="flex items-start gap-1.5">
          {i > 0 && <span aria-hidden="true" className={`flex items-center font-display font-bold ${colon} ${tone === "dark" ? "text-white/40" : "text-slate-300"}`}>:</span>}
          <div className="text-center">
            <div className={`flip px-1.5 ${digits}`}><span key={now ? v : "x"} className={now ? "qori-flip" : "opacity-40"}>{now ? pad(v) : "--"}</span></div>
            <div className={`mt-1.5 text-xs font-semibold ${tone === "dark" ? "text-white/70" : "text-slate-500"}`}>{l}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
