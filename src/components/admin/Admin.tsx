import { useEffect, useState } from "react";
import { useMe } from "../ui/hooks";
import Tabs from "../ui/Tabs";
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
const TABS: { id: Tab; label: string }[] = [{ id: "inicio", label: "Inicio" }, { id: "sorteos", label: "Sorteos" }, { id: "premios", label: "Premios" }, { id: "recargas", label: "Pagos" }, { id: "usuarios", label: "Usuarios" }, { id: "invitaciones", label: "Invitaciones" }, { id: "mensajes", label: "Mensajes" }, { id: "registro", label: "Registro" }];

export default function Admin() {
  const me = useMe(), [tab, setTab] = useState<Tab>("inicio");
  useEffect(() => { const read = () => setTab(TABS.find((t) => `#${t.id}` === location.hash)?.id ?? "inicio"); read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read); }, []);
  useEffect(() => { if (me === null) location.replace(loginHref("/entrar", "/admin")); }, [me]);
  const go = (t: Tab) => { history.replaceState(history.state, "", `#${t}`); setTab(t); scrollTo({ top: 0 }); };
  if (me && me.role !== "ADMIN") return <p className="mx-auto max-w-md px-4 py-24 text-center text-lg text-slate-600">Esta página es solo para administradores.</p>;
  return (
    <ToastArea>
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <h1 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">Administración</h1>
        <div className="mt-5"><Tabs tabs={TABS} value={tab} onChange={go} label="Secciones" panel="admin-seccion" /></div>
        <div id="admin-seccion" role="tabpanel" aria-labelledby={`t-${tab}`} className="pt-9">{!me ? <Wait /> : tab === "inicio" ? <Overview go={go} /> : tab === "sorteos" ? <Raffles me={me.email} /> : tab === "premios" ? <Prizes /> : tab === "recargas" ? <Money /> : tab === "usuarios" ? <Users /> : tab === "invitaciones" ? <Affiliates /> : tab === "mensajes" ? <Messages me={me.email} /> : <Log />}</div>
      </div>
    </ToastArea>
  );
}
