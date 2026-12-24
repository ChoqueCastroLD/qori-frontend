import { useEffect, useState } from "react";
import Icon from "./Icon";
import Dialog from "./ui/Dialog";
import { useMe } from "./ui/hooks";
import { api, refreshMe } from "../lib/api";
import { loginHref } from "../lib/links";
import { liveRaffles, subscribeRaffles } from "../lib/rafflesStore";

/** Phone navigation: the five places people go, thumb-height. */
export default function BottomNav({ guest }: { guest: boolean }) {
  const me = useMe(guest);
  const [path, setPath] = useState("");
  const [more, setMore] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const onLoad = () => { setPath(location.pathname); setMore(false); };
    onLoad();
    document.addEventListener("astro:page-load", onLoad);
    const unsub = subscribeRaffles((rs) => setOn(liveRaffles(rs).length > 0));
    return () => { document.removeEventListener("astro:page-load", onLoad); unsub(); };
  }, []);

  const tabs = [
    { href: "/sorteos", label: "Sorteos", icon: "ticket", dot: on },
    { href: "/ganadores", label: "Ganadores", icon: "trophy" },
    { href: "/recargar", label: "Recargar", icon: "wallet" },
    me ? { href: "/cuenta", label: "Cuenta", icon: "user", dot: me.unclaimedPrizes > 0 } : { href: loginHref("/entrar", path), label: "Entrar", icon: "user" },
  ] as { href: string; label: string; icon: string; dot?: boolean }[];
  const active = (href: string) => { const p = href.split("?")[0]; return path === p || path.startsWith(`${p}/`) || (p === "/cuenta" && path.startsWith("/u/")); };
  const link = (href: string, icon: string, label: string) => (
    <a key={href} href={href} className="flex min-h-12 items-center gap-3.5 rounded-xl px-3 font-semibold text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-100"><Icon name={icon} className="h-5.5 w-5.5 text-slate-500" /> {label}</a>
  );
  const at = tabs.findIndex((t) => active(t.href));
  const tab = "relative flex flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-[color,transform] duration-200 active:scale-90";

  return (
    <>
      <nav aria-label="Accesos" className="tabbar fixed inset-x-0 bottom-0 z-40 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_var(--line)] md:hidden">
        <div className="relative mx-auto grid h-16 max-w-md grid-cols-5">
          {/* The mark of where you are: it slides from tab to tab. */}
          <span aria-hidden="true" className={`pointer-events-none absolute left-0 top-1.5 flex w-1/5 justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(.6,0,.2,1)] ${at < 0 ? "opacity-0" : ""}`} style={{ transform: `translateX(${Math.max(0, at) * 100}%)` }}><i className="h-8 w-14 rounded-xl bg-emerald-100" /></span>
          {tabs.map((t) => (
            <a key={t.label} href={t.href} aria-current={active(t.href) ? "page" : undefined} className={`${tab} ${active(t.href) ? "text-emerald-800" : "text-slate-500"}`}>
              <Icon name={t.icon} className="h-6 w-6" />
              {t.dot && <span className="absolute left-[calc(50%+0.5rem)] top-2.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-600" />}
              {t.label}
            </a>
          ))}
          <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={`${tab} text-slate-500`}><Icon name="menu" className="h-6 w-6" /> Más</button>
        </div>
      </nav>
      <Dialog open={more} onClose={() => setMore(false)} title="Más opciones">
        <div className="grid gap-0.5">
          {link("/", "home", "Inicio")}
          {link("/como-funciona", "info", "Cómo funciona")}
          {link("/referidos", "gift", "Invita y gana")}
          {link("/verificar", "shield", "Verificar un sorteo")}
          {link("mailto:support@qori.cc", "mail", "Escribir a soporte")}
          {me?.role === "ADMIN" && link("/admin", "chart", "Administración")}
          {me && (
            <button type="button" onClick={async () => { await api("/auth/logout", { method: "POST" }); refreshMe(); location.href = "/"; }} className="mt-2 flex min-h-12 items-center gap-3.5 border-t border-slate-200 px-3 pt-2 text-left font-semibold text-red-700"><Icon name="logout" className="h-5.5 w-5.5" /> Cerrar sesión</button>
          )}
        </div>
      </Dialog>
    </>
  );
}
