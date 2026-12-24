// Prizes are in dollars. Next to them we show what that is, more or less, in
// the visitor's own currency, decided on the server from the country Cloudflare
// reports, so the text doesn't change under their eyes while the page loads.
import { background } from "./api";

export interface Currency { rate: number; symbol: string; }
const BY_COUNTRY: Record<string, [string, string]> = {
  PE: ["PEN", "S/"], MX: ["MXN", "MX$"], CO: ["COP", "COL$"], CL: ["CLP", "CLP$"], AR: ["ARS", "AR$"], BO: ["BOB", "Bs"], UY: ["UYU", "$U"], PY: ["PYG", "Gs"],
  CR: ["CRC", "₡"], GT: ["GTQ", "Q"], DO: ["DOP", "RD$"], HN: ["HNL", "L"], NI: ["NIO", "C$"], ES: ["EUR", "€"],
};

const rates = background<{ rates: Record<string, number> }>("/fx", 30 * 60_000);
rates(); // have it ready for the first visitor

/** Never waits. Without a rate, prices are shown in dollars only. */
export function currencyOf(country: string | null): Currency | null {
  const c = BY_COUNTRY[country ?? "PE"], rate = c && rates()?.rates[c[0]];
  return rate ? { rate, symbol: c[1] } : null;
}
/** " (aprox. S/ 87)", or nothing. */
export function approx(cents: number, c: Currency | null): string {
  const v = c ? (cents / 100) * c.rate : 0;
  return v > 0 ? ` (aprox. ${c!.symbol}\u00a0${new Intl.NumberFormat("es-PE", { maximumFractionDigits: v < 20 ? 1 : 0 }).format(v)})` : "";
}
