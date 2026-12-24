import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Avatar from "./ui/Avatar";
import Lingotes from "./ui/Lingotes";
import { useMe } from "./ui/hooks";
import { api, refreshMe } from "../lib/api";
import { loginHref } from "../lib/links";

/** Right side of the header: balance and account, or the way in. */
export default function Nav({ guest }: { guest: boolean }) {
  const me = useMe(guest);
  const [open, setOpen] = useState(false);
  // Links carry the current page, so signing in brings people back to it.
  const [here, setHere] = useState("");
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onLoad = () => { setOpen(false); setHere(location.pathname + location.search); };
    onLoad();
    document.addEventListener("astro:page-load", onLoad);
    return () => document.removeEventListener("astro:page-load", onLoad);
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    refreshMe();
    location.href = "/";
  }

  if (me === undefined) return <div className="h-10 w-36 animate-pulse rounded-xl bg-slate-100" aria-hidden="true" />;
  if (me === null) {
    const auth = /^\/(entrar|registro|recuperar)/.test(here);
    const next = auth ? undefined : here;
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <a href={auth ? "/entrar" : loginHref("/entrar", next)} className="rounded-lg px-3 py-2 text-[0.9375rem] font-semibold text-slate-700 hover:bg-slate-50">Entrar</a>
        <a href={auth ? "/registro" : loginHref("/registro", next)} className="btn btn-dark btn-sm min-h-10 px-4 text-[0.9375rem]">Crear cuenta</a>
      </div>
    );
  }

  const item = "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[0.9375rem] font-medium text-slate-700 hover:bg-slate-50";
  return (
    <div className="flex items-center gap-2">
      <a href="/recargar" title="Recargar lingotes" className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-50 pl-3 pr-1.5 font-bold text-emerald-800 transition hover:bg-emerald-100">
        <Lingotes n={me.balance} />
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-white"><Icon name="plus" className="h-4 w-4" /></span>
      </a>
      <div className="relative hidden md:block" ref={menu}>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label="Mi cuenta" className="relative flex items-center gap-1 rounded-full p-0.5 transition hover:bg-slate-100">
          <Avatar src={me.avatarUrl} name={me.nickname ?? me.email} size={36} />
          {me.unclaimedPrizes > 0 && <span className="absolute left-7 top-0 h-3 w-3 rounded-full border-2 border-white bg-gold-400" />}
          <Icon name="chevron-down" className={`h-4 w-4 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <div role="menu" className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-lift">
            <div className="border-b border-slate-100 px-4 pb-3 pt-2">
              <div className="truncate font-bold text-slate-900">{me.nickname || "Mi cuenta"}</div>
              <div className="truncate text-xs text-slate-500">{me.email}</div>
            </div>
            {me.unclaimedPrizes > 0 && <a role="menuitem" href="/cuenta?tab=premios" className={`${item} bg-gold-50 font-bold text-gold-800`}><Icon name="trophy" className="h-4.5 w-4.5" /> Tienes un premio por cobrar</a>}
            <a role="menuitem" href="/cuenta" className={item}><Icon name="ticket" className="h-4.5 w-4.5 text-slate-400" /> Mis tickets</a>
            <a role="menuitem" href="/cuenta?tab=ajustes" className={item}><Icon name="settings" className="h-4.5 w-4.5 text-slate-400" /> Perfil y ajustes</a>
            <a role="menuitem" href="/referidos" className={item}><Icon name="gift" className="h-4.5 w-4.5 text-slate-400" /> Invita y gana</a>
            {me.role === "ADMIN" && <a role="menuitem" href="/admin" className={item}><Icon name="chart" className="h-4.5 w-4.5 text-slate-400" /> Administración</a>}
            <button role="menuitem" type="button" onClick={logout} className={`${item} mt-1.5 border-t border-slate-100 pt-3 text-red-700`}><Icon name="logout" className="h-4.5 w-4.5" /> Cerrar sesión</button>
          </div>
        )}
      </div>
    </div>
  );
}
