import { useEffect, useState } from "react";
import { useMe } from "../ui/hooks";
import { loginHref } from "../../lib/links";
import { ToastArea, Wait } from "./kit";
import Overview from "./Overview";
import Raffles from "./Raffles";
import Prizes from "./Prizes";
import Money from "./Money";
import Users from "./Users";
import Affiliates from "./Affiliates";
import Messages from "./Messages";
import Log from "./Log";

export type Tab = "inicio" | "sorteos" | "premios" | "recargas" | "usuarios" | "invitaciones" | "mensajes" | "registro";
const TABS: [Tab, string][] = [["inicio", "Inicio"], ["sorteos", "Sorteos"], ["premios", "Premios"], ["recargas", "Pagos"], ["usuarios", "Usuarios"], ["invitaciones", "Invitaciones"], ["mensajes", "Mensajes"], ["registro", "Registro"]];

export default function Admin() {
  const me = useMe(), [tab, setTab] = useState<Tab>("inicio");
  useEffect(() => { const read = () => setTab((TABS.find(([k]) => `#${k}` === location.hash)?.[0]) ?? "inicio"); read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read); }, []);
  useEffect(() => { if (me === null) location.replace(loginHref("/entrar", "/admin")); }, [me]);
  useEffect(() => { document.querySelector("nav [aria-current=page][data-tab]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [tab, !!me]);
  const go = (t: Tab) => { history.replaceState(history.state, "", `#${t}`); setTab(t); scrollTo({ top: 0 }); };
  if (me && me.role !== "ADMIN") return <p className="mx-auto max-w-md px-4 py-24 text-center text-lg text-slate-600">Esta página es solo para administradores.</p>;
  return (
    <ToastArea>
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">Administración</h1>
        <nav aria-label="Secciones" className="scroll-x mt-5 gap-1 border-b border-slate-200">{TABS.map(([k, label]) => <button key={k} type="button" data-tab={k} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)} className="relative px-4 pb-3 pt-2 font-semibold text-slate-500 transition hover:text-slate-800 aria-[current=page]:text-slate-900 aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-3 aria-[current=page]:after:-bottom-px aria-[current=page]:after:h-[3px] aria-[current=page]:after:rounded-full aria-[current=page]:after:bg-emerald-600">{label}</button>)}</nav>
        <div className="pt-9">{!me ? <Wait /> : tab === "inicio" ? <Overview go={go} /> : tab === "sorteos" ? <Raffles me={me.email} /> : tab === "premios" ? <Prizes /> : tab === "recargas" ? <Money /> : tab === "usuarios" ? <Users /> : tab === "invitaciones" ? <Affiliates /> : tab === "mensajes" ? <Messages me={me.email} /> : <Log />}</div>
      </div>
    </ToastArea>
  );
}
