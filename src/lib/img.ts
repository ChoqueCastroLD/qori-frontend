// Images uploaded by people come in any size (one raffle photo weighs 5 MB).
// These URLs go through /img, which returns the size actually needed as WebP.
const R2 = "https://r2.qori.cc/";
/** Widths /img is willing to produce. Keep in sync with pages/img/[...spec].ts. */
export const WIDTHS = [64, 96, 160, 320, 480, 640, 768, 960, 1280, 1600] as const;

const optimizable = (src: string) => src.startsWith(`${R2}raffles/`) || src.startsWith(`${R2}avatars/`);

export function img(src: string | null | undefined, w: (typeof WIDTHS)[number], h?: number, ext: "webp" | "jpg" = "webp"): string {
  if (!src) return "/og.png";
  return optimizable(src) ? `/img/${w}${h ? `x${h}` : ""}/${src.slice(R2.length)}.${ext}` : src;
}
export function srcset(src: string, widths: readonly (typeof WIDTHS)[number][] = [320, 480, 640, 768, 960, 1280]): string | undefined {
  return optimizable(src) ? widths.map((w) => `${img(src, w)} ${w}w`).join(", ") : undefined;
}
const GOOGLE = "https://lh3.googleusercontent.com/";
/** A small square, for avatars. Google's go through /img too: same origin (the
 * 3D hall needs it), cached at the edge and free of Google's rate limits. */
export function avatar(src: string, px: number): string {
  const w = px <= 40 ? 96 : px <= 80 ? 160 : 320;
  if (!src.startsWith(GOOGLE)) return img(src, w, w);
  const path = src.slice(GOOGLE.length);
  // Anything else than a plain photo path goes to Google itself, not through us.
  return /^a-?\/[\w-]+(?:=s\d+-c)?$/.test(path) ? `/img/${w}x${w}/g/${path}.webp` : src;
}
