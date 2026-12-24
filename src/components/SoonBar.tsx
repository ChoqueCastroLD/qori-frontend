import { useEffect, useState } from "react";
import Icon from "./Icon";
import { liveRaffles, openByClosing, raffleHref, subscribeRaffles, type RaffleLite } from "../lib/rafflesStore";
import { partsUntil } from "../lib/time";
import { useServerNow } from "./ui/hooks";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The strip above the header. If something is live it says so, on every page:
 * a draw lasts minutes and nobody should miss it for being one click away.
 * Otherwise it counts down to the next one.
 */
export default function SoonBar({ initial, at, page }: { /** What the server knew when it made the page, so the bar doesn't push it down later. */ initial: RaffleLite[]; at: number; page: string }) {
  const [raffles, setRaffles] = useState(initial);
  const [path, setPath] = useState(page.replace(/\/$/, ""));
  const now = useServerNow(1000, raffles.length > 0) || at;
  useEffect(() => {
    const onLoad = () => setPath(location.pathname.replace(/\/$/, ""));
    onLoad();
    document.addEventListener("astro:page-load", onLoad);
    const unsub = subscribeRaffles(setRaffles);
    return () => { document.removeEventListener("astro:page-load", onLoad); unsub(); };
  }, []);

  const on = liveRaffles(raffles)[0];
  if (on) {
    if (path === raffleHref(on) || path === `/sorteos/${on.slug}`) return null;
    return (
      <aside aria-label="En vivo ahora"><a href={raffleHref(on)} className="flex items-center justify-center gap-2.5 bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700">
        <span className="live-dot" />
        <span className="truncate"><strong>En vivo:</strong> {on.title}</span>
        <span className="shrink-0 rounded-full bg-white px-3 py-0.5 text-xs font-bold text-red-700">Entrar</span>
      </a></aside>
    );
  }
  const next = openByClosing(raffles)[0];
  if (!next || path === `/sorteos/${next.slug}`) return null;
  const t = partsUntil(next.closesAt, now);
  if (t.total > 7 * 86400) return null; // a week away isn't news
  const urgent = t.total <= 600;
  return (
    <aside aria-label="Próximo sorteo"><a href={`/sorteos/${next.slug}`} className={`flex items-center justify-center gap-2 px-4 py-2 text-sm transition ${urgent ? "bg-gold-400 text-slate-900 hover:bg-gold-300" : "bg-slate-900 text-white hover:bg-slate-800"}`}>
      <Icon name="clock" className={`h-4 w-4 ${urgent ? "" : "text-emerald-300"}`} />
      <span className="truncate font-semibold">{next.title}</span>
      <span className={`nums shrink-0 font-bold ${urgent ? "" : "text-emerald-300"}`}>{t.d > 0 ? `${t.d} d ${pad(t.h)}:${pad(t.m)}` : `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`}</span>
    </a></aside>
  );
}
