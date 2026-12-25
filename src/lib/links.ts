// Links that carry context: back to where you were after signing in, and
// invitations that credit whoever shared them.

/** Where a raffle is to be seen: once its list is closed, a bingo happens in its hall. */
export const raffleHref = (r: { slug: string; kind: string; status: string }): string =>
  `/${r.kind === "BINGO" && (r.status === "CLOSED" || r.status === "DRAWING") ? "bingo" : "sorteos"}/${r.slug}`;

/** Sign-in link that brings the visitor back here afterwards. */
export function loginHref(path: "/entrar" | "/registro" = "/entrar", next?: string): string {
  const here = next ?? (typeof location === "undefined" ? "" : location.pathname + location.search);
  return here && here !== "/" ? `${path}?next=${encodeURIComponent(here)}` : path;
}

/** A path inside the site, or null. Same rules as the API (lib/redirect.ts). */
export function safeNext(raw: string | null): string | null {
  return raw && raw.length <= 300 && /^\/(?![/\\])[\w\-./?=&%:~+,@#]*$/.test(raw) && !raw.startsWith("/api/") ? raw : null;
}

/** An invitation code as we write them, or "" if it isn't one. */
export function cleanRef(raw: string | null | undefined): string {
  const code = (raw ?? "").trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,31}$/.test(code) ? code : "";
}

/** Whether this is the browser inside another app (a link opened from a chat).
 * Google refuses to sign people in from the ones that say so: Android's
 * WebView, and on iPhone those that don't call themselves Safari. Facebook's
 * and Instagram's on Android work, and don't match. */
export const embeddedBrowser = (ua: string | null): boolean => /; wv\)/.test(ua ?? "") || (/iPhone|iPad/.test(ua ?? "") && !/Safari\//.test(ua ?? ""));

const REF_TTL = 30 * 24 * 3600 * 1000;
/** The invitation code this visitor arrived with, if any. */
export function storedRef(): string {
  if (typeof window === "undefined") return "";
  try {
    const { code, ts } = JSON.parse(localStorage.getItem("qori_ref") ?? "{}") as { code?: string; ts?: number };
    if (code && (!ts || Date.now() - ts < REF_TTL)) return cleanRef(code);
  } catch { /* storage blocked or corrupt */ }
  return cleanRef(document.cookie.match(/(?:^|;\s*)qori_ref=([A-Za-z0-9-]+)/)?.[1]);
}

/** Remember ?ref=CODE for 30 days, whatever page they land on. The cookie is
 * what credits Google sign-ups, which never see localStorage. */
export function captureRef(): void {
  const code = cleanRef(new URLSearchParams(location.search).get("ref"));
  if (!code) return;
  document.cookie = `qori_ref=${code};path=/;max-age=2592000;samesite=lax${location.protocol === "https:" ? ";secure" : ""}`;
  try {
    localStorage.setItem("qori_ref", JSON.stringify({ code, ts: Date.now() }));
    const seen = `qref_v_${code.toLowerCase()}`; // one visit per browser and code
    if (localStorage.getItem(seen)) return;
    localStorage.setItem(seen, "1");
  } catch { /* private mode: the cookie is enough */ }
  void fetch("/api/public/ref-visit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }), keepalive: true }).catch(() => {});
}
/** Another page of ours, for somebody who may have come with an invitation. */
export function withRef(path: string, from: URL): string {
  const code = cleanRef(from.searchParams.get("ref"));
  return code ? `${path}${path.includes("?") ? "&" : "?"}ref=${code}` : path;
}

/** A page's public address with the sharer's code on it. */
export function shareUrl(path: string, refCode?: string | null): string {
  const url = new URL(path, typeof location === "undefined" ? "https://qori.cc" : location.origin);
  if (refCode) url.searchParams.set("ref", refCode);
  return url.toString();
}
export const whatsappHref = (text: string, url: string): string => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
export const telegramHref = (text: string, url: string): string => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

/** Copy text, working also where the clipboard API isn't available. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.append(ta); ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  return ok;
}

/** "Add to Google Calendar" for a draw (half an hour, reminder by default). */
export function calendarHref(r: { title: string; slug: string; closesAt: string }): string {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const start = new Date(r.closesAt).getTime();
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: `Sorteo en vivo: ${r.title}`, dates: `${stamp(start)}/${stamp(start + 30 * 60_000)}`,
    details: `Míralo en vivo en https://qori.cc/sorteos/${r.slug}`, location: `https://qori.cc/sorteos/${r.slug}`,
  })}`;
}
