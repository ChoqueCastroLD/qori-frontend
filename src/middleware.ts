// Security headers for every page, and the visitor's currency.
import { defineMiddleware } from "astro:middleware";
import { currencyOf } from "./lib/currency";
import { pageKey, shared } from "./lib/sharedPage";

const DRAND = "https://api.drand.sh https://api2.drand.sh https://drand.cloudflare.com";

/** The address the visitor sees. Behind the proxy Astro doesn't trust it, and
 * says localhost. */
function publicHost(h: Headers, fallback: string): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  return /^[\w.-]+(:\d+)?$/.test(host) ? host : fallback;
}

/** What our pages may load. Avatars come from Google and elsewhere, so images
 * are open to https; scripts are not. */
function csp(host: string, secure: boolean): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    "media-src 'self'",
    // The live channel by name: older iPhones don't count it as 'self'. The
    // verifier asks drand directly instead of trusting us.
    `connect-src 'self' ${secure ? "wss" : "ws"}://${host} ${DRAND} https://cloudflareinsights.com`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(secure ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export const onRequest = defineMiddleware(async ({ request, url, locals, cookies }, next) => {
  // Images and the health check don't show prices.
  locals.currency = /^\/(img\/|healthz$)/.test(url.pathname) ? null : currencyOf(request.headers.get("cf-ipcountry"));
  const key = pageKey(request.method, url, !cookies.has("qori_session"), locals.currency);
  const res = key ? await shared(key, () => next()) : await next();
  const h = res.headers;
  h.set("x-content-type-options", "nosniff");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  if ((h.get("content-type") ?? "").includes("text/html")) {
    const secure = request.headers.get("x-forwarded-proto") === "https";
    h.set("content-security-policy", csp(publicHost(request.headers, url.host), secure));
    h.set("x-frame-options", "DENY");
    h.set("permissions-policy", "camera=(), microphone=(), geolocation=(), browsing-topics=()");
    h.set("cross-origin-opener-policy", "same-origin-allow-popups");
    if (secure) h.set("strict-transport-security", "max-age=31536000");
    if (!h.has("cache-control")) h.set("cache-control", "no-cache");
  }
  return res;
});
