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
  const strip = "flex h-10 items-center justify-center gap-2.5 px-4 text-sm transition-colors";
  if (on) {
    if (path === raffleHref(on) || path === `/sorteos/${on.slug}`) return null;
    return (
      <aside aria-label="En vivo ahora"><a href={raffleHref(on)} className={`${strip} bg-red-600 font-semibold text-white hover:bg-red-700`}>
        <span className="live-dot" />
        <span className="truncate"><strong>En vivo:</strong> {on.title}</span>
        <span className="tag shrink-0 bg-white text-red-700">Entrar</span>
      </a></aside>
    );
  }
  const next = openByClosing(raffles)[0];
  // The home page already opens with it.
  if (!next || path === "" || path === `/sorteos/${next.slug}`) return null;
  const t = partsUntil(next.closesAt, now);
  if (t.total > 7 * 86400) return null; // a week away isn't news
  const urgent = t.total <= 600;
  return (
    <aside aria-label="Próximo sorteo"><a href={`/sorteos/${next.slug}`} className={`${strip} ${urgent ? "bg-gold-400 text-slate-950 hover:bg-gold-300" : "bg-night-900 text-white hover:bg-night-800"}`}>
      <Icon name="clock" className={`h-4 w-4 ${urgent ? "" : "text-gold-300"}`} />
      <span className="truncate font-semibold">{next.title}</span>
      <span className={`nums shrink-0 font-display font-bold ${urgent ? "" : "text-gold-300"}`}>{t.d > 0 ? `${t.d} d ${pad(t.h)}:${pad(t.m)}` : `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`}</span>
      <Icon name="chevron-right" className="h-4 w-4 shrink-0 opacity-70" />
    </a></aside>
  );
}
