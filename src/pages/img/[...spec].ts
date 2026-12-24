// Image resizer:
//   /img/<w>[x<h>]/<raffles|avatars>/<file>.<webp|jpg>   our storage
//   /img/<w>x<w>/g/<path>.webp                            Google profile photos
//
// The real extension stays in the name (photo.png.webp), so Cloudflare caches
// the result at the edge like any static file and each size is made once.
import type { APIRoute } from "astro";
import sharp from "sharp";

const SOURCE = (process.env.R2_PUBLIC_BASE_URL ?? "https://r2.qori.cc").replace(/\/$/, "");
const WIDTHS = new Set([64, 96, 160, 320, 480, 640, 768, 960, 1280, 1600]);
// Crops: avatars and link previews. A short list, so nobody can keep the CPU
// busy asking for thousands of odd sizes.
const CROPS = new Set(["96x96", "160x160", "320x320", "1280x670"]);
// Only these folders: payment receipts live in the same bucket.
const SPEC = /^(\d{2,4})(?:x(\d{2,4}))?\/((?:raffles|avatars)\/[\w-]+(?:\/[\w-]+)?\.(?:jpe?g|png|webp|gif|avif))\.(webp|jpg)$/i;
const GOOGLE = /^(\d{2,3})x(\d{2,3})\/g\/(a-?\/[\w-]{20,240})(?:=s\d{2,4}-c)?\.webp$/;
const MAX_BYTES = 12 * 1024 * 1024;

sharp.concurrency(2);
sharp.cache({ memory: 32, files: 0, items: 50 });

// A small memory cache for the gap until the edge has it.
const done = new Map<string, Uint8Array>();
let held = 0;
const LIMIT = 48 * 1024 * 1024;
function keep(key: string, body: Uint8Array) {
  done.set(key, body); held += body.length;
  for (const [k, v] of done) { if (held <= LIMIT) break; done.delete(k); held -= v.length; }
}
/** At most `n` at a time; the rest wait their turn. */
function lane(n: number) {
  let busy = 0;
  const queue: (() => void)[] = [];
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    if (busy >= n) await new Promise<void>((go) => queue.push(go)); else busy++;
    try { return await fn(); } finally { const next = queue.shift(); if (next) next(); else busy--; }
  };
}
// Waiting for a download costs nothing and resizing costs CPU: separate lanes,
// so a photo that takes forever to arrive doesn't hold up the others.
const downloads = lane(12), resizes = lane(3);
const pending = new Map<string, Promise<Uint8Array>>();

/** Download the original. The network hiccups now and then: try twice. */
async function original(url: string, tries = 2): Promise<Response> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (res.status >= 500) throw new Error(`origen ${res.status}`);
    return res;
  } catch (e) {
    if (tries > 1) return original(url, tries - 1);
    throw e;
  }
}
async function render(url: string, w: number, h: number | undefined, format: string): Promise<Uint8Array> {
  const input = await downloads(async () => {
    const res = await original(url);
    if (!res.ok) throw new Error(`origen ${res.status}`);
    if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) throw new Error("origen demasiado grande");
    return Buffer.from(await res.arrayBuffer());
  });
  if (input.length > MAX_BYTES) throw new Error("origen demasiado grande");
  return resizes(() => resize(input, w, h, format));
}
async function resize(input: Buffer, w: number, h: number | undefined, format: string): Promise<Uint8Array> {
  const pipe = sharp(input, { limitInputPixels: 50_000_000, failOn: "error" }).rotate().resize({ width: w, height: h, fit: h ? "cover" : "inside", withoutEnlargement: !h });
  const out = format === "jpg"
    ? await pipe.flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true }).toBuffer()
    : await pipe.webp({ quality: w <= 160 ? 82 : 76, effort: 4 }).toBuffer();
  return new Uint8Array(out);
}

export const GET: APIRoute = async ({ params, redirect }) => {
  const spec = params.spec ?? "", g = GOOGLE.exec(spec), m = g ?? SPEC.exec(spec);
  const w = Number(m?.[1]), h = m?.[2] ? Number(m[2]) : undefined;
  if (!m || !WIDTHS.has(w) || (h !== undefined && !CROPS.has(`${w}x${h}`))) return new Response("Not found", { status: 404 });
  const source = g ? `https://lh3.googleusercontent.com/${m[3]}=s${w}-c` : `${SOURCE}/${m[3]}`, format = g ? "webp" : m[4].toLowerCase();
  // AVIF decoding has had serious bugs; let the browser handle those itself.
  if (/\.avif$/i.test(m[3])) return redirect(source, 302);
  try {
    let body = done.get(spec);
    if (!body) {
      let job = pending.get(spec);
      if (!job) pending.set(spec, (job = render(source, w, h, format).finally(() => pending.delete(spec))));
      body = await job;
      if (!done.has(spec)) keep(spec, body);
    }
    return new Response(body as unknown as BodyInit, {
      headers: { "content-type": format === "jpg" ? "image/jpeg" : "image/webp", "cache-control": "public, max-age=31536000, immutable" },
    });
  } catch (e) {
    console.warn("img", m[3], (e as Error).message);
    // A photo: better the heavy original than nothing. An avatar: its initial,
    // and only a photo that no longer exists is worth remembering as missing.
    const gone = /^origen 4/.test((e as Error).message);
    return h === w ? new Response("Not found", { status: 404, headers: { "cache-control": gone ? "public, max-age=300" : "no-store" } }) : redirect(source, 302);
  }
};
