// Browser side of "avísame": ask permission, subscribe, tell the server.
import { api, getMe } from "./api";

export type PushState = "unsupported" | "needs-install" | "blocked" | "off" | "on";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;

/** The part of the answer that needs no waiting: this device can't, or won't. */
export function pushRefusal(): PushState | null {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIos() && !isInstalled() ? "needs-install" : "unsupported";
  return Notification.permission === "denied" ? "blocked" : null;
}

export async function pushState(): Promise<PushState> {
  const no = pushRefusal();
  if (no) return no;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) && Notification.permission === "granted" ? "on" : "off";
}

const toBytes = (b64u: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(b64u.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Turn notifications on. Must run from a click. Returns the resulting state. */
export async function enablePush(): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const { data } = await api<{ key: string }>("/push/key");
  if (!data?.key) return "off";
  let sub: PushSubscription;
  try {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(data.key) });
  } catch {
    // An old subscription made with another key: replace it.
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(data.key) }); } catch { return "off"; }
  }
  return (await register(sub)) ? "on" : "off";
}

// Which account this browser's subscription is tied to, as far as we told the
// server. Without it every page load would register it again. Once a week we
// say it anyway: the server drops the ones that keep failing.
const TOLD = "qori_push", WEEK = 7 * 86_400_000;
const tie = async (sub: PushSubscription) => `${(await getMe())?.id ?? "nadie"} ${Math.floor(Date.now() / WEEK)} ${sub.endpoint}`;
async function register(sub: PushSubscription): Promise<boolean> {
  const { ok } = await api("/push/subscribe", { body: sub.toJSON() });
  try { if (ok) localStorage.setItem(TOLD, await tie(sub)); } catch { /* private mode: we'll say it again */ }
  return ok;
}

export async function disablePush(): Promise<PushState> {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (sub) { await api("/push/unsubscribe", { body: { endpoint: sub.endpoint } }); await sub.unsubscribe(); }
  try { localStorage.removeItem(TOLD); } catch { /* ignore */ }
  return "off";
}

/** After signing in, tie this browser's subscription to the account. */
export async function linkPush(): Promise<void> {
  try {
    if ((await pushState()) !== "on") return;
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub && localStorage.getItem(TOLD) !== (await tie(sub))) await register(sub);
  } catch { /* never in the way */ }
}
