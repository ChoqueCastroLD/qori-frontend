import { useEffect, useLayoutEffect, useState } from "react";
import Icon from "../Icon";
import { disablePush, enablePush, pushRefusal, pushState, type PushState } from "../../lib/push";

/** "Avísame": browser notifications in one tap, no account needed. */
export default function NotifyMe({ label = "Avísame cuando empiece", done = "Te avisaremos en este dispositivo", className = "btn btn-line w-full", tone = "light" }: { label?: string; done?: string; className?: string; tone?: "light" | "dark" }) {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  // Before the first paint: on a phone that can't receive them, don't show a
  // button that turns into something else.
  useLayoutEffect(() => setState(pushRefusal()), []);
  useEffect(() => { pushState().then(setState).catch(() => setState("unsupported")); }, []);
  const run = async (fn: () => Promise<PushState>) => { setBusy(true); setState(await fn().catch(() => "off" as const)); setBusy(false); };
  const note = `text-xs leading-relaxed ${tone === "dark" ? "text-white/65" : "text-slate-500"}`;

  if (state === "unsupported") return null;
  if (state === "needs-install") return <p className={note}>Para recibir avisos en iPhone, abre el menú Compartir de Safari y elige “Agregar a inicio”.</p>;
  if (state === "blocked") return <p className={note}>Tienes las notificaciones de qori bloqueadas. Actívalas en los permisos del sitio para recibir avisos.</p>;
  if (state === "on") return (
    <p className={`flex items-center justify-center gap-2 text-sm font-semibold ${tone === "dark" ? "text-emerald-300" : "text-emerald-700"}`}>
      <Icon name="check" className="h-4 w-4" /> {done}
      <button type="button" disabled={busy} onClick={() => run(disablePush)} className="font-normal underline opacity-70 hover:opacity-100">Quitar</button>
    </p>
  );
  return <button type="button" disabled={busy || state === null} onClick={() => run(enablePush)} className={className}><Icon name="bell" className="h-4.5 w-4.5" /> {busy ? "Un momento" : label}</button>;
}
