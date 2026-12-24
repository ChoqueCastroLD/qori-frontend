// Time that agrees with the server. A phone with the wrong hour would show
// wrong countdowns and see the live show out of step with everybody else, so
// every countdown uses serverNow() instead of Date.now().

interface Clock { offset: number; rtt: number; at: number; }
const store = (): { clock: Clock | null } => {
  const g = globalThis as any;
  return (g.__qoriClock ??= { clock: null });
};

/** Feed a server timestamp together with when the request left. The sample with
 * the shortest round trip is the most accurate; old ones expire. */
export function syncClock(serverMs: number | undefined, sentAt: number): void {
  if (!serverMs || typeof window === "undefined") return;
  const now = Date.now(), rtt = now - sentAt, s = store();
  if (s.clock && rtt > s.clock.rtt && now - s.clock.at < 10 * 60_000) return;
  s.clock = { offset: serverMs + rtt / 2 - now, rtt, at: now };
}

export const serverNow = (): number => Date.now() + (store().clock?.offset ?? 0);

export interface Parts { d: number; h: number; m: number; s: number; total: number; }
export function partsUntil(iso: string | null, now = serverNow()): Parts {
  const total = iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000)) : 0;
  return { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60, total };
}

const pad = (n: number) => String(n).padStart(2, "0");
/** "3 d 4 h", "2 h 15 min", "04:32" under ten minutes. */
export function timeLeft(iso: string | null, now = serverNow()): string {
  const p = partsUntil(iso, now);
  if (p.total <= 0) return "";
  if (p.d > 0) return `${p.d} d ${p.h} h`;
  if (p.h > 0) return `${p.h} h ${p.m} min`;
  return p.total < 600 ? `${pad(p.m)}:${pad(p.s)}` : `${p.m} min`;
}

type When = string | number | Date;
/** In the visitor's own time zone (client side). Node and each browser put
 * different spaces around "p. m."; ours are the same everywhere and never let
 * a line break inside the hour. */
export const localDate = (d: When, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }): string =>
  new Intl.DateTimeFormat("es-PE", { hour12: true, ...opts }).format(new Date(d)).replace(/\s/g, " ").replace(/ ([ap])\. ?m\./g, "\u00a0$1.\u00a0m.");
/** In Peru time (server side, where the visitor's zone is unknown). */
export const limaDate = (d: When, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }): string =>
  localDate(d, { timeZone: "America/Lima", ...opts });

/** "3 de setiembre de 2026" */
export const limaDay = (d: When): string => limaDate(d, { day: "numeric", month: "long", year: "numeric" });

/** "hace 3 días": how long ago, in words. */
export function ago(d: When, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(d).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  if (s < 60) return "ahora";
  if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
  if (s < 86400 * 30) return rtf.format(-Math.floor(s / 86400), "day");
  if (s < 86400 * 365) return rtf.format(-Math.floor(s / (86400 * 30)), "month");
  return rtf.format(-Math.floor(s / (86400 * 365)), "year");
}
