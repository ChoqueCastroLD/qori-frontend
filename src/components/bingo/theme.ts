import type { Theme } from "./types";

/** What the hall wears: what the raffle's title says or, if nothing, the time of
 * year it is played (in Peru). */
export function themeOf(title: string, date: string | number | Date | null): Theme {
  if (/navid|noel|nochebuena/i.test(title)) return "navidad";
  if (/a(ñ|n)o nuevo|fin de a(ñ|n)o|nochevieja/i.test(title)) return "ano-nuevo";
  if (/hall?oween/i.test(title)) return "halloween";
  const d = new Date(new Date(date ?? Date.now()).getTime() - 5 * 3600_000), md = (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  return md >= 1215 && md <= 1226 ? "navidad" : md >= 1227 || md <= 102 ? "ano-nuevo" : md >= 1025 && md <= 1101 ? "halloween" : "clasico";
}

/** The year a New Year's hall celebrates: the one in the title or, if it doesn't
 * say, the one about to begin (a replay may be watched much later). */
export function yearOf(title: string, date: string | number | Date | null): number {
  const said = /\b(20\d\d)\b/.exec(title);
  if (said) return Number(said[1]);
  const d = new Date(new Date(date ?? Date.now()).getTime() - 5 * 3600_000);
  return d.getUTCFullYear() + (d.getUTCMonth() >= 6 ? 1 : 0);
}
