// Money, dates and words, in one place so the whole site says things the same way.

/** Fixed rate: 1 USD = 10 lingotes. */
export const LINGOTES_PER_USD = 10;

const nfEs = new Intl.NumberFormat("es-PE");
/** 1234 -> "1,234". */
export const num = (n: number | null | undefined): string => nfEs.format(n ?? 0);

const nfWhole = new Intl.NumberFormat("en-US"), nfCents = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** USD cents -> "$50" or "$2.50": cents only when there are any. */
export const usd = (cents: number): string => `$${(cents % 100 ? nfCents : nfWhole).format(cents / 100)}`;
export const lingotesToUsd = (l: number): string => usd(l * 10);

export const pct = (part: number, total: number): number => (total ? Math.min(100, Math.round((part / total) * 100)) : 0);

/** "3 tickets", "1 tarjeta": the noun that belongs to each kind of raffle. */
export function units(n: number, kind?: string): string {
  const one = kind === "BINGO" ? "tarjeta" : "ticket";
  return `${num(n)} ${one}${n === 1 ? "" : "s"}`;
}
export const unitName = (kind?: string, plural = true): string => (kind === "BINGO" ? "tarjeta" : "ticket") + (plural ? "s" : "");

/** Your chance of winning, said honestly and short. */
export function odds(mine: number, total: number): string {
  if (!mine || !total) return "0 %";
  const p = (mine / total) * 100;
  return `${p >= 10 ? Math.round(p) : p >= 1 ? p.toFixed(1).replace(/\.0$/, "") : p.toFixed(2)} %`;
}

export const initial = (name: string | null | undefined): string => (name?.trim()?.[0] ?? "?").toUpperCase();

export const GAME_LABEL: Record<string, string> = {
  ELIMINATION: "Eliminación",
  DIGIT_REVEAL: "Revelado de dígitos",
  BOMBS: "Campo minado",
  SQUID: "Luz roja, luz verde",
  HORSE_RACE: "Carrera",
  ICE_FLOOR: "El piso es hielo",
  MUSICAL_CHAIRS: "Las sillas",
  ROCKETS: "Lluvia de meteoritos",
  ROULETTE: "Ruleta final",
};
export const GAME_ICON: Record<string, string> = {
  ELIMINATION: "bolt", DIGIT_REVEAL: "hash", BOMBS: "bomb", SQUID: "stop", HORSE_RACE: "flag",
  ICE_FLOOR: "snow", MUSICAL_CHAIRS: "music", ROCKETS: "meteor", ROULETTE: "target",
};
export const GAME_DESC: Record<string, string> = {
  ELIMINATION: "Se eliminan tickets al azar, uno por uno.",
  DIGIT_REVEAL: "Se descubren los dígitos del número ganador uno a uno.",
  SQUID: "En cada luz roja cae un grupo de tickets.",
  HORSE_RACE: "Los tickets corren; los que se quedan atrás salen.",
  BOMBS: "Una bomba en cruz, una piñata y una papa caliente van sacando gente del tablero.",
  ICE_FLOOR: "El hielo se agrieta en oleadas bajo los tickets.",
  MUSICAL_CHAIRS: "Quien se queda sin silla cuando para la música, sale.",
  ROCKETS: "Una luz recorre el escenario, se detiene y cae un meteorito. Sale quien quede dentro del círculo.",
  ROULETTE: "Los finalistas giran frente a un cañón de confeti. Si dispara, salen; si hace clic, siguen.",
};
