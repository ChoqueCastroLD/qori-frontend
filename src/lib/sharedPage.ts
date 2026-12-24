// When a draw starts, everybody watching loads the same page in the same
// second. Nothing the server writes in these pages is personal (names, balances
// and cards are filled in by the browser), so one rendering serves them all.
import type { Currency } from "./currency";

const SHARED = /^\/(?:$|(?:sorteos|ganadores|como-funciona|verificar|referidos)\/?$|(?:sorteos|bingo|u|legal)\/[^/]+\/?$|sorteos\/[^/]+\/show\/?$)/;
/** Where the visitor came from. It doesn't change what we answer. */
const ORIGIN = /^(?:ref|utm_\w+|fbclid|gclid|ttclid|igshid|igsh)$/;
const LIFE_MS = 1000;

interface Page { body: string; type: string; }
const pages = new Map<string, Promise<Page | null>>();

/** Everything that tells one rendering from another; null if it isn't shared. */
export function pageKey(method: string, url: URL, guest: boolean, currency: Currency | null): string | null {
  if (method !== "GET" || !SHARED.test(url.pathname)) return null;
  const q = [...url.searchParams].filter(([k]) => !ORIGIN.test(k));
  return JSON.stringify([guest, currency?.symbol ?? "", url.pathname, q]);
}

/** The page under `key`, rendering it only if nobody did in the last second. A
 * page that sets its own cache-control (a draft) is never handed to anyone else. */
export async function shared(key: string, render: () => Promise<Response>): Promise<Response> {
  const known = pages.get(key);
  if (known) {
    const page = await known;
    return page ? new Response(page.body, { headers: { "content-type": page.type } }) : render();
  }
  let settle!: (page: Page | null) => void;
  pages.set(key, new Promise((done) => { settle = done; }));
  let page: Page | null = null;
  try {
    const res = await render(), type = res.headers.get("content-type") ?? "";
    if (res.status !== 200 || !type.includes("text/html") || res.headers.has("cache-control") || res.headers.has("set-cookie")) return res;
    page = { body: await res.text(), type };
    return new Response(page.body, res);
  } finally {
    settle(page);
    if (page) setTimeout(() => pages.delete(key), LIFE_MS).unref();
    else pages.delete(key);
  }
}
