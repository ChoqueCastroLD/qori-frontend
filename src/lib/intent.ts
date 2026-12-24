// What someone was about to buy when they had to stop to sign in or recharge,
// so they come back to it already filled in.
export interface Intent { slug: string; qty: number; comment: string; ts: number; }
const KEY = "qori_intent", TTL = 60 * 60 * 1000;

export function saveIntent(i: Omit<Intent, "ts">): void {
  try { localStorage.setItem(KEY, JSON.stringify({ ...i, ts: Date.now() })); } catch { /* private mode */ }
}
export function readIntent(slug?: string): Intent | null {
  try {
    const i = JSON.parse(localStorage.getItem(KEY) ?? "null") as Intent | null;
    return i && Date.now() - i.ts < TTL && (!slug || i.slug === slug) ? i : null;
  } catch { return null; }
}
export function clearIntent(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
/** Where they come back from: signing in, a payment that is about to land, or
 * one PayPal is still looking at. The purchase panel says something different. */
export type From = "cuenta" | "pago" | "revision";
export const intentHref = (slug: string, from: From = "cuenta"): string => `/sorteos/${slug}?continuar=${from}#participar`;
