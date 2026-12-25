// From the raffle page into its show, the moment it starts. The browser knows
// before the server's own copy of the page does, so the address says it
// (?vivo=1) and the server asks again instead of answering from memory.
import { captureRef } from "./links";

export const justTried = (): boolean => new URLSearchParams(location.search).has("vivo");

/** Go in. False when we just did and ended up here again: going round in
 * circles won't help, whoever asks has to open the show by itself. (Not for a
 * bingo: told ?vivo=1 its hall always opens.) */
export function enterShow(slug: string, kind = "SHOW"): boolean {
  if (kind !== "BINGO" && justTried()) return false;
  location.replace(kind === "BINGO" ? `/bingo/${slug}?vivo=1` : `/sorteos/${slug}/show?vivo=1`);
  return true;
}

/** This page no longer tells the truth. ?ahora: the server's copy may be a
 * moment old too, so have it ask again. */
export const askAgain = (): void => location.replace(`${location.pathname}?ahora=1`);

/** Out of a show, to its raffle's page (asked again: the copy may be from
 * before it ended). `on`: that page would bring them straight back in, so they
 * go to the list. */
export const wayOut = (slug: string, on: boolean): string => (on ? "/sorteos" : `/sorteos/${slug}?ahora=1`);

/** We're in: leave the address clean, as people will share it. */
export function arrived(): void {
  captureRef(); // before it goes
  if (justTried()) history.replaceState(history.state, "", location.pathname);
}
