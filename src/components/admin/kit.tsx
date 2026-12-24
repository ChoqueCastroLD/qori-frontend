// Shared pieces of the admin panel.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Dialog from "../ui/Dialog";
import { need, type Reply } from "../../lib/api";
import { localDate } from "../../lib/time";

const ERROR: Record<string, string> = {
  network: "No hay conexión.", balance_changed: "Su saldo cambió mientras tanto. Lo actualizamos: revisa y vuelve a intentar.", forbidden: "Tu cuenta no es de administración.", unauthenticated: "Tu sesión venció. Vuelve a entrar.", not_found: "Ya no existe.",
  invalid_slug: "La dirección solo admite minúsculas, números y guiones, por ejemplo ps5-enero.", slug_taken: "Ya hay un sorteo con esa dirección.",
  finale_not_in_games: "La final tiene que ser uno de los juegos elegidos.", too_many_winners: "Hay más ganadores que tickets.", min_above_total: "El mínimo no puede ser mayor que el total.",
  date_in_past: "La fecha ya pasó o es dentro de menos de un minuto.", date_required: "Falta la fecha del sorteo.", total_below_sold: "Ya se vendieron más que ese total.",
  price_locked: "El precio no cambia después de la primera venta.", already_selling: "Ya tiene participantes: no puede volver a borrador. Puedes ponerlo en pausa.",
  locked: "La lista ya está cerrada: solo se pueden cambiar el título, la descripción y las fotos.", below_min_tickets: "Todavía no llega al mínimo.", not_cancellable: "Ya no se puede cancelar.",
  has_paid_orders: "Tiene compras con lingotes. Cancélalo para devolverlos en vez de borrarlo.", reason_required: "Escribe el motivo: lo verá la gente.", not_open: "Tiene que estar abierto.",
  code_taken: "Ese código ya está en uso.", invalid_code: "Usa minúsculas, números y guiones.", has_real_players: "Ya hay jugadores reales: no se puede llenar con pruebas.", has_test_players: "Primero quita los jugadores de prueba.",
  user_not_found: "No hay ninguna cuenta con ese correo o usuario.", sold_out: "No quedan tantas.", no_user: "Ese ganador no tiene cuenta.", invalid_url: "El enlace tiene que ser de qori.cc.", not_a_manual_method: "Este pago se acredita solo.", invalid_request: "Revisa los datos.",
};
export const sayError = (r: Reply): string => ERROR[r.error ?? ""] ?? `No se pudo completar (${r.error}).`;

type Say = (text: string, bad?: boolean) => void;
const Toast = createContext<Say>(() => {});
export const useSay = (): Say => useContext(Toast);
export function ToastArea({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ text: string; bad: boolean; id: number } | null>(null);
  const say = useCallback<Say>((text, bad = false) => setT({ text, bad, id: Date.now() }), []);
  useEffect(() => { if (!t) return; const id = window.setTimeout(() => setT(null), t.bad ? 9000 : 4500); return () => window.clearTimeout(id); }, [t?.id]);
  return <Toast.Provider value={say}>{children}{t && <button type="button" role="status" onClick={() => setT(null)} className={`fixed bottom-6 left-1/2 z-50 w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 animate-rise rounded-2xl px-5 py-3.5 text-left font-semibold text-white shadow-lift ${t.bad ? "bg-red-700" : "bg-slate-900"}`}>{t.text}</button>}</Toast.Provider>;
}

/** Load a list or an object. `null` while loading; without a connection it
 * keeps trying. */
export function useGet<T = any>(path: string | null): { data: T | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null), say = useSay(), now = useRef(path);
  now.current = path;
  useEffect(() => () => { now.current = null; }, []);
  const reload = useCallback(() => { if (path) void need<T>(path, () => now.current === path).then((r) => { if (r && now.current === path) { if (r.ok) setData(r.data); else say(sayError(r), true); } }); }, [path]);
  useEffect(() => { setData(null); reload(); }, [reload]);
  return { data, reload };
}

/** A button that does something on the server. With `ask` it explains the
 * consequences first and waits for a second click. */
export function Act({ children, run, ask, go, className = "btn btn-sm btn-line", disabled }: { children: ReactNode; run: () => Promise<unknown>; ask?: { title: string; text: ReactNode }; /** Text of the confirm button. */ go?: string; className?: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false), [open, setOpen] = useState(false);
  const fire = async () => { setBusy(true); await run(); setBusy(false); setOpen(false); };
  return (
    <>
      <button type="button" disabled={busy || disabled} aria-busy={busy && !ask} onClick={() => (ask ? setOpen(true) : void fire())} className={className}>{children}</button>
      {ask && <Dialog open={open} onClose={() => setOpen(false)} title={ask.title}><div className="leading-relaxed text-slate-600">{ask.text}</div><div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end"><button type="button" onClick={() => setOpen(false)} className="btn btn-line">Volver</button><button type="button" disabled={busy} aria-busy={busy} onClick={fire} className="btn btn-dark">{go ?? children}</button></div></Dialog>}
    </>
  );
}

/** What someone typed as a number, or null when it could mean two things:
 * "1,000" is a thousand for some and one for others. "12,50" and "12.50" are fine. */
export function amount(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (/^\d+$/.test(t)) return Number(t);
  if (/^\d+[.,]\d{1,2}$/.test(t)) return Number(t.replace(",", "."));
  if (/^\d{1,3}(,\d{3})+\.\d{1,2}$/.test(t)) return Number(t.replace(/,/g, ""));
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) return Number(t.replace(/\./g, "").replace(",", "."));
  return null;
}
export const UNCLEAR = "Escríbelo sin separar los miles, por ejemplo 1000 o 12.50.";

export const Wait = () => <div className="space-y-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16" />)}</div>;
export const None = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-slate-50 px-6 py-12 text-center text-slate-600">{children}</p>;
export const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) => <div className="border-l-2 border-slate-200 pl-4"><p className="text-sm text-slate-500">{label}</p><p className="nums font-display text-2xl font-extrabold text-slate-900">{value}</p>{note && <p className="text-sm text-slate-500">{note}</p>}</div>;
/** On a phone every row becomes a block, each value next to its heading (.rows in
 * the CSS). The first column names the row; a last one without heading holds its buttons. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  const names = Object.fromEntries(head.map((h, i) => [`--h${i + 1}`, JSON.stringify(h)])) as CSSProperties;
  return <div className="sm:overflow-x-auto"><table className="rows w-full text-left text-[0.9375rem] [&_td]:py-3 [&_td]:pr-4 [&_td]:align-top [&_tr]:border-b [&_tr]:border-slate-200" style={names} data-actions={head.at(-1) === "" || undefined}><thead><tr>{head.map((h) => <th key={h} className="whitespace-nowrap py-2.5 pr-4 text-sm font-semibold text-slate-500">{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export const when = (d: string | null | undefined): string => (d ? localDate(d, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
/** For <input type="datetime-local">, in the browser's own time zone. */
export const toLocalInput = (iso: string | null): string => { if (!iso) return ""; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export const STATUS: Record<string, [string, string]> = { DRAFT: ["Borrador", "bg-slate-200 text-slate-700"], OPEN: ["Abierto", "bg-emerald-100 text-emerald-900"], CLOSED: ["Sorteando", "bg-gold-100 text-gold-800"], DRAWING: ["Sorteando", "bg-red-100 text-red-800"], DRAWN: ["Sorteado", "bg-slate-900 text-white"], CANCELLED: ["Cancelado", "bg-slate-100 text-slate-500"] };
export const Tag = ({ s }: { s: string }) => <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[s]?.[1] ?? "bg-slate-100"}`}>{STATUS[s]?.[0] ?? s}</span>;
