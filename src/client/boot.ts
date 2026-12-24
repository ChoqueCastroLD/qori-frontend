// Small behaviours every page needs, without a framework. Runs once; what
// depends on the page re-runs after each view transition (astro:page-load).
import { api, type Raffle } from "../lib/api";
import { enterShow, justTried } from "../lib/enter";
import { cleanRef } from "../lib/links";
import { live } from "../lib/live";
import { serverNow, timeLeft, localDate } from "../lib/time";
import { rafflesStore } from "../lib/rafflesStore";
import { linkPush } from "../lib/push";
import { holdStill } from "./steady";

const all = <T extends HTMLElement>(sel: string) => document.querySelectorAll<T>(sel);

// --- invitations: remember ?ref=CODE for 30 days, whatever page they land on.
// The cookie is what credits Google sign-ups, which never see localStorage.
function captureRef() {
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

// --- [data-closes-at]: time left, in step with the server.
function tick() {
  all("[data-closes-at]").forEach((el) => {
    const left = timeLeft(el.dataset.closesAt || null, serverNow());
    const text = left || "Por empezar";
    if (el.textContent !== text) el.textContent = text;
  });
}

// --- [data-when]: dates in the visitor's own time zone.
function localizeDates() {
  all("[data-when]").forEach((el) => {
    const iso = el.dataset.when;
    if (!iso) return;
    const opts: Intl.DateTimeFormatOptions = el.dataset.whenStyle === "short"
      ? { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }
      : el.dataset.whenStyle === "day" ? { day: "numeric", month: "short", year: "numeric" }
        : { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" };
    el.textContent = localDate(iso, opts);
  });
}

// --- sold counters and progress bars, live.
function onSold(slug: string, sold: number, total: number) {
  all(`[data-live-sold="${CSS.escape(slug)}"]`).forEach((el) => { el.textContent = new Intl.NumberFormat("es-PE").format(sold); });
  all(`[data-live-fill="${CSS.escape(slug)}"]`).forEach((el) => { if (total) el.style.width = `${Math.min(100, Math.round((sold / total) * 100))}%`; });
}

// --- [data-raffle]: the admin cancelled, paused, resumed or moved a raffle. If
// it's the one on this page, and the page no longer says the truth, show the
// new one. (Closing and drawing are told by the countdown itself.)
let recheck = 0;
function rafflesChanged() {
  window.clearTimeout(recheck);
  recheck = window.setTimeout(async () => {
    const slug = document.querySelector<HTMLElement>("[data-raffle]")?.dataset.raffle;
    const r = slug ? await api<Raffle>(`/raffles/${slug}`) : null, el = document.querySelector<HTMLElement>("[data-raffle]");
    if (!r?.ok || el?.dataset.raffle !== slug || r.data.status === "CLOSED" || r.data.status === "DRAWING") return;
    // ?ahora: the server's own copy may be a moment old; have it ask again.
    if (el!.dataset.state !== [r.data.status, r.data.blocked, r.data.closesAt].join()) location.replace(`${location.pathname}?ahora=1`);
  }, 300 + Math.random() * 1500);
}

// --- when we can't be reached, say so. The screens keep trying on their own.
let quiet = 0;
function reach(yes: boolean) {
  window.clearTimeout(quiet);
  const el = document.getElementById("sin-conexion");
  if (yes) { if (el) el.hidden = true; return; }
  quiet = window.setTimeout(() => { const now = document.getElementById("sin-conexion"); if (now) now.hidden = false; }, 1500);
}

function eachPage() {
  if (new URLSearchParams(location.search).has("ahora")) history.replaceState(history.state, "", location.pathname);
  captureRef();
  tick();
  localizeDates();
}

const w = window as any;
if (!w.__qoriBoot) {
  w.__qoriBoot = true;
  document.addEventListener("astro:page-load", eachPage);
  window.setInterval(tick, 1000);
  live().start();
  live().on((e) => {
    if ("sold" in e) onSold(e.slug, e.sold, e.total);
    if ("t" in e && e.t === "raffles") rafflesChanged();
    // A draw just started and we're on its page: go in. Not all in the same
    // instant: the show opens with an eight second countdown.
    if ("draw" in e && location.pathname.replace(/\/$/, "") === `/sorteos/${e.slug}` && !justTried()) window.setTimeout(() => enterShow(e.slug, rafflesStore().raffles.find((r) => r.slug === e.slug)?.kind), Math.random() * 700);
  });
  addEventListener("qori:reach", (e) => reach((e as CustomEvent<boolean>).detail));
  addEventListener("offline", () => reach(false));
  addEventListener("online", () => reach(true));
  rafflesStore().subscribe(() => tick());
  holdStill();
  void linkPush();
}
