// Talking to qori-api. In the browser everything is same-origin "/api", so the
// session cookie travels by itself. During SSR it goes over the private network
// when API_INTERNAL is set (much faster), with the public address as fallback.

export interface Winner {
  position: number;
  ticketNumber: number | null;
  userId?: string | null;
  nickname: string | null;
  username?: string | null;
  avatarUrl: string | null;
  suertudo?: boolean;
  shareUsd?: number;
  cards?: number;
}

export interface Fairness {
  version?: number;
  showVersion?: number;
  commitment: string;
  entropySource: string;
  frozenAt?: string | null;
  ticketsRoot: string | null;
  drandRound: string | null;
  drandRoundAt?: string | null;
  drandValue: string | null;
  serverSeed: string | null;
  drawDigest: string | null;
}

export type RaffleStatus = "DRAFT" | "OPEN" | "CLOSED" | "DRAWING" | "DRAWN" | "CANCELLED";

export interface Raffle {
  id: string;
  slug: string;
  kind: "SHOW" | "BINGO";
  title: string;
  description: string;
  images: string[];
  prizeValue: number; // USD cents
  ticketPrice: number; // lingotes
  totalTickets: number;
  minTickets: number;
  maxTicketsPerUser: number | null;
  winnersCount: number;
  paidOnly: boolean;
  games: string[];
  finale: string | null;
  /** DRAWING = the show or the bingo is on right now. */
  status: RaffleStatus;
  legacy: boolean;
  opensAt: string | null;
  closesAt: string | null;
  drawnAt: string | null;
  extensions: { at: string; ticketCount: number; minTickets: number; from: string | null; to: string }[];
  changeLog?: { at: string; field: string; from: unknown; to: unknown }[];
  blocked: boolean;
  blockReason: string | null;
  live: { startsAt: string; endsAt: string | null } | null;
  ticketsSold: number;
  bingoIntervalSec: number | null;
  fairness: Fairness;
  winners: Winner[];
}

/** How many different people have won: some have more than once. */
export const peopleOf = (raffles: Raffle[]): number => new Set(raffles.flatMap((r) => r.winners.map((w) => w.userId ?? w.username ?? w.nickname ?? `${r.slug} ${w.ticketNumber}`))).size;
/** Raffles come back with the same name: once they're over, the day tells them apart (in the browser's tab, in Google). */
export const pageName = (r: Raffle, day: (d: string) => string): string => { const over = r.status === "DRAWN" ? r.drawnAt : r.status === "CANCELLED" ? r.closesAt : null; return over ? `${r.title}, ${day(over)}` : r.title; };

export interface Me {
  id: string;
  email: string;
  name: string | null;
  nickname: string | null;
  username: string | null;
  avatarUrl: string | null;
  country: string | null;
  role: string;
  balance: number;
  referralCode: string;
  emailVerified: boolean;
  emailAlerts: boolean;
  hasPassword: boolean;
  ticketCount: number;
  unclaimedPrizes: number;
}

// ------------------------------------------------------------------ browser

export interface Reply<T = any> { ok: boolean; status: number; data: T; error: string | null; }

/** The page tells people when we can't be reached (client/boot.ts). */
const reachable = (yes: boolean) => window.dispatchEvent(new CustomEvent("qori:reach", { detail: yes }));

/** How long to wait. Photos upload slowly on a phone, and some of the panel's
 * jobs write to everybody. */
const patience = (path: string, method: string, upload: boolean): number => (method === "GET" ? 15_000 : upload ? 180_000 : path.startsWith("/admin/") ? 300_000 : 30_000);

/** JSON request that never throws: network trouble comes back as `error:
 * "network"`, so callers have a single path to handle.
 *
 * Our API always answers JSON. Anything else (a proxy's 404 page during a
 * deploy, a reply cut in half) says nothing about what we asked, so it counts
 * as trouble on the way and never as a "no". */
export async function api<T = any>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<Reply<T>> {
  const method = init.method ?? (init.body !== undefined || init.form ? "POST" : "GET");
  const wait = new AbortController(), timer = setTimeout(() => wait.abort(), patience(path, method, !!init.form));
  try {
    const res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: init.body !== undefined ? { "content-type": "application/json" } : undefined,
      body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
      signal: wait.signal,
    });
    const data = await res.json();
    if (res.status < 500) reachable(true);
    return { ok: res.ok, status: res.status, data, error: res.ok ? null : (data?.error ?? `http_${res.status}`) };
  } catch {
    reachable(false);
    return { ok: false, status: 0, data: null as T, error: "network" };
  } finally {
    clearTimeout(timer);
  }
}

/** Names an action so that repeating it after a lost reply doesn't do it twice. */
export const newId = (): string => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Something a screen can't do without: keep asking, a bit slower each time,
 * until there is an answer. A "no" (4xx) is an answer; silence isn't. */
export async function need<T>(path: string, wanted: () => boolean = () => true): Promise<Reply<T> | null> {
  for (let i = 0; wanted(); i++) {
    const r = await api<T>(path);
    if (r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429)) return r;
    if (i > 0 && r.status >= 500) reachable(false); // it answers, but only to say it can't
    await new Promise((go) => setTimeout(go, Math.min(12_000, 700 * 2 ** i) * (0.8 + Math.random() * 0.4)));
  }
  return null;
}

// The signed-in user, asked once per page and shared by every island. Null means
// the server said there is no session. Not getting an answer doesn't: somebody
// coming back from paying must not be sent to sign in over a dropped request.
let mePromise: Promise<Me | null> | null = null;
export function getMe(fresh = false): Promise<Me | null> {
  if (!mePromise || fresh) mePromise = need<{ user: Me | null }>("/auth/me").then((r) => r?.data?.user ?? null);
  return mePromise;
}
/** Tell every island that the balance or the profile changed. */
export function refreshMe(): void {
  mePromise = null;
  window.dispatchEvent(new CustomEvent("qori:refresh"));
}

// ---------------------------------------------------------------------- SSR

const ORIGINS = (): string[] => [process.env.API_INTERNAL, process.env.PUBLIC_API_URL, "http://localhost:3010/api"].filter((x): x is string => !!x);

interface Entry { at: number; status: number; data: unknown; }
const cache = new Map<string, Entry>();
const running = new Map<string, Promise<Entry>>();
const SLOW_MS = 1_200; // with an older copy at hand, this is as long as a page waits
const FRESH_MS = 2_000; // serve as is
const STALE_MS = 20_000; // serve, and refresh behind the scenes
const RESCUE_MS = 3_600_000; // only if the API is down: old beats broken

// Is the API down, or is it just this one request? Two slow or failed requests
// with no good one in between mean it's down: for a few seconds nobody waits.
let strikes = 0, downUntil = 0;
const strike = () => { if (++strikes >= 2) downUntil = Date.now() + 3000; };

/** Ask the API. Pages rendering at the same time share the same request. */
function load(path: string): Promise<Entry> {
  let p = running.get(path);
  if (p) return p;
  let slow = false;
  const timer = setTimeout(() => { slow = true; strike(); }, SLOW_MS);
  p = ask(path).then((e) => { strikes = downUntil = 0; return e; }, (e) => { if (!slow) strike(); throw e; }).finally(() => { clearTimeout(timer); running.delete(path); });
  running.set(path, p);
  return p;
}

/** One request, with the public address as a second chance. */
async function ask(path: string): Promise<Entry> {
  let last: unknown;
  for (const origin of ORIGINS().slice(0, 2)) {
    try {
      const res = await fetch(`${origin}${path}`, { signal: AbortSignal.timeout(4000) });
      if (res.status >= 500) { last = new Error(`HTTP ${res.status}`); continue; }
      const e = { at: Date.now(), status: res.status, data: await res.json() };
      cache.set(path, e);
      if (cache.size > 500) for (const [k, v] of cache) if (Date.now() - v.at > STALE_MS) cache.delete(k);
      return e;
    } catch (e) { last = e; }
  }
  throw last;
}

export interface SsrReply<T> { data: T | null; status: number; /** The API could not be reached at all. */ down: boolean; }

/** Public data for server rendering, with a short stale-while-revalidate cache
 * so pages stay fast and survive an API restart. Never use it for private data.
 * `now`: the answer matters by the second (a draw starting), so ask again. */
export async function ssr<T>(path: string, now = false): Promise<SsrReply<T>> {
  const hit = cache.get(path), age = hit ? Date.now() - hit.at : Infinity;
  const reply = (e: Entry): SsrReply<T> => ({ data: e.status < 400 ? (e.data as T) : null, status: e.status, down: false });
  const stale = (): SsrReply<T> => (hit && age < RESCUE_MS ? reply(hit) : { data: null, status: 0, down: true });
  if (hit && age < (now ? 250 : FRESH_MS)) return reply(hit);
  if (hit && age < STALE_MS && !now) {
    void load(path).catch(() => {});
    return reply(hit);
  }
  // It just failed: don't make every page wait for the same timeout again.
  if (Date.now() < downUntil) return stale();
  try {
    // With an older copy at hand, a slow API costs a second, not the page.
    const fresh = load(path);
    if (!hit || age >= RESCUE_MS) return reply(await fresh);
    fresh.catch(() => {});
    const slow = new Promise<null>((go) => setTimeout(go, SLOW_MS, null));
    return reply((await Promise.race([fresh, slow])) ?? hit);
  } catch (e) {
    console.error(`SSR ${path}:`, (e as Error).message);
    return stale();
  }
}

/** Something nice to have that no page should wait for: the last answer, or
 * null, while a new one is fetched behind every `everyMs`. */
export function background<T>(path: string, everyMs: number): () => T | null {
  let last: T | null = null, next = 0;
  const get = () => {
    if (Date.now() >= next) {
      next = Date.now() + (last ? everyMs : 10_000);
      ask(path).then((e) => { if (e.status < 400) { last = e.data as T; next = Date.now() + everyMs; } }, () => {});
    }
    return last;
  };
  return get;
}

export const ssrGet = async <T>(path: string, fallback: T): Promise<T> => (await ssr<T>(path)).data ?? fallback;
