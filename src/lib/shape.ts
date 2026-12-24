// The shape of every raffle photo, known before the page is written. Uploads
// come as banners, squares and posters: a banner fills its frame, a poster is
// shown whole, hung on it. Only the first bytes are read, once per photo.
import sharp from "sharp";

const R2 = "https://r2.qori.cc/raffles/", HEAD_BYTES = 96 * 1024;
const known = new Map<string, number>(), asking = new Map<string, Promise<void>>(), failed = new Map<string, number>();

const read = async (src: string, part: boolean): Promise<number> => {
  const res = await fetch(src, { headers: part ? { range: `bytes=0-${HEAD_BYTES - 1}` } : {}, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(String(res.status));
  const { width, height, orientation = 1 } = await sharp(Buffer.from(await res.arrayBuffer()), { failOn: "none" }).metadata();
  if (!width || !height) throw new Error("no size");
  return orientation >= 5 ? height / width : width / height; // photos taken with the phone on its side
};
async function look(src: string): Promise<void> {
  // The beginning is enough for most formats; WebP wants it whole.
  try { known.set(src, await read(src, true).catch(() => read(src, false))); } catch { failed.set(src, Date.now()); } finally { asking.delete(src); }
}
/** Width over height, or null if it isn't known in time: no page waits for a photo. */
export async function shapeOf(src: string | null | undefined, waitMs = 300): Promise<number | null> {
  if (!src?.startsWith(R2)) return null;
  const hit = known.get(src);
  if (hit) return hit;
  if (Date.now() - (failed.get(src) ?? 0) < 60_000) return null;
  if (!asking.has(src)) asking.set(src, look(src));
  await Promise.race([asking.get(src), new Promise((r) => setTimeout(r, waitMs))]);
  return known.get(src) ?? null;
}
/** A photo of this shape can fill a frame of that one losing nothing that matters. */
export const fills = (photo: number | null, frame = 1.6): boolean => photo !== null && photo / frame > 0.8 && photo / frame < 1.24;

let warmed = false;
/** Measure every photo as the site starts, so not even the first visitor finds one without its shape. */
export function warmShapes(): void {
  if (warmed) return;
  warmed = true;
  const api = process.env.API_INTERNAL || process.env.PUBLIC_API_URL;
  if (api) void fetch(`${api}/raffles`, { signal: AbortSignal.timeout(8000) }).then((r) => r.json()).then((list: { images: string[] }[]) => { for (const src of list.flatMap((r) => r.images)) void shapeOf(src, 0); }).catch(() => { warmed = false; });
}
