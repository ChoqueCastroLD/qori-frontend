// A ticket on a canvas: a disc with its owner's photo (or initial) and number.
//
// Shadows, clipping and gradients are far too slow to repeat for hundreds of
// tickets on every frame of a phone, so each look is painted once on its own
// little canvas and then stamped.
import { avatar } from "../../lib/img";

export const FONT = '"Figtree Variable", system-ui, sans-serif';
export const GOLD = "#F5B301";
export const CYAN = "#38E1FF";

const photos = new Map<string, HTMLImageElement | null>();
let loaded = 0;
/** The photo once it's ready; null while loading or if it fails. */
export function photo(url: string | null | undefined): HTMLImageElement | null {
  if (!url) return null;
  const hit = photos.get(url);
  if (hit !== undefined) return hit;
  photos.set(url, null);
  const img = new Image();
  img.referrerPolicy = "no-referrer";
  img.onload = () => { photos.set(url, img); loaded++; };
  img.src = avatar(url, 64);
  return null;
}

export interface TicketDraw {
  x: number; y: number; r: number;
  number: number;
  nickname?: string | null;
  avatarUrl?: string | null;
  color: string;
  mine?: boolean;
  winner?: boolean;
  /** Nickname under the disc. */
  showName?: boolean;
  /** Fallen: grey. */
  dim?: boolean;
  /** Crowded scenes: number centred on the disc and nothing else. */
  compact?: boolean;
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
}
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16), c = (v: number) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function paint(t: TicketDraw, r: number, img: HTMLImageElement | null, dpr: number): HTMLCanvasElement {
  const half = Math.ceil(Math.max(r * 2, t.showName ? 52 : 0) + 6);
  const cv = document.createElement("canvas");
  cv.width = cv.height = half * 2 * dpr;
  const ctx = cv.getContext("2d")!;
  ctx.scale(dpr, dpr); ctx.translate(half, half);
  const disc = () => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); };

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.55)"; ctx.shadowBlur = Math.max(4, r * 0.4) * dpr; ctx.shadowOffsetY = Math.max(2, r * 0.12) * dpr;
  disc(); ctx.fillStyle = "#000"; ctx.fill();
  ctx.restore();

  if (t.winner || t.mine) {
    ctx.save();
    ctx.shadowColor = ctx.strokeStyle = t.winner ? GOLD : CYAN; ctx.shadowBlur = r * 0.9 * dpr; ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.arc(0, 0, r + Math.max(2.5, r * 0.14), 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  disc(); ctx.clip();
  if (img) {
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
    if (t.dim) { ctx.fillStyle = "rgba(6,19,15,.65)"; ctx.fillRect(-r, -r, r * 2, r * 2); }
  } else {
    const base = t.dim ? "#26352f" : t.color, g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
    g.addColorStop(0, shade(base, 45)); g.addColorStop(0.55, base); g.addColorStop(1, shade(base, -40));
    ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2);
    if (!t.compact && r >= 10) {
      ctx.fillStyle = t.dim ? "#7d9288" : "rgba(255,255,255,.95)"; ctx.font = `700 ${Math.round(r)}px ${FONT}`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText((t.nickname?.trim()?.[0] ?? String(t.number)).toUpperCase(), 0, 0);
    }
  }
  if (t.compact && r >= 7) {
    ctx.fillStyle = t.dim ? "#7d9288" : "#fff"; ctx.strokeStyle = "rgba(0,0,0,.72)"; ctx.lineWidth = Math.max(2, r * 0.22); ctx.lineJoin = "round";
    ctx.font = `800 ${Math.max(7, Math.round(r * 0.82))}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.strokeText(String(t.number), 0, 0); ctx.fillText(String(t.number), 0, 0);
  }
  ctx.globalAlpha = t.dim ? 0.06 : 0.18;
  const gloss = ctx.createLinearGradient(0, -r, 0, 0);
  gloss.addColorStop(0, "#fff"); gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss; ctx.fillRect(-r, -r, r * 2, r);
  ctx.restore();

  disc(); ctx.strokeStyle = t.dim ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.28)"; ctx.lineWidth = 1.5; ctx.stroke();

  if (!t.compact && r >= 8) {
    const text = `#${t.number}`, fs = Math.max(8.5, Math.round(r * 0.46));
    ctx.font = `800 ${fs}px ${FONT}`;
    const w = ctx.measureText(text).width + 8, h = fs + 5, y = r - h * 0.35;
    ctx.fillStyle = t.mine ? CYAN : t.winner ? GOLD : "rgba(6,19,15,.86)"; pill(ctx, -w / 2, y - h / 2, w, h); ctx.fill();
    ctx.fillStyle = t.mine || t.winner ? "#06130f" : "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, 0, y + 0.5);
  }
  if (t.showName && r >= 13 && t.nickname) {
    const name = t.nickname.length > 12 ? `${t.nickname.slice(0, 11)}…` : t.nickname, h = Math.round(r * 0.6);
    ctx.font = `600 ${Math.max(9, Math.round(r * 0.42))}px ${FONT}`;
    const w = ctx.measureText(name).width + 10;
    ctx.fillStyle = "rgba(6,19,15,.72)"; pill(ctx, -w / 2, r + 6, w, h); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.95)"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(name, 0, r + 6 + h / 2 + 0.5);
  }
  return cv;
}

const stamps = new Map<string, HTMLCanvasElement>();
export function drawTicket(ctx: CanvasRenderingContext2D, t: TicketDraw): void {
  const r = Math.max(3, Math.ceil(t.r)), img = r >= 6 ? photo(t.avatarUrl) : null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const key = `${t.number}|${r}|${t.color}|${+!!t.mine}${+!!t.winner}${+!!t.showName}${+!!t.dim}${+!!t.compact}${+!!img}`;
  let cv = stamps.get(key);
  if (!cv) {
    if (stamps.size > 4000) stamps.clear();
    cv = paint(t, r, img, dpr);
    stamps.set(key, cv);
  }
  const size = (cv.width / dpr) * (t.r / r);
  ctx.drawImage(cv, t.x - size / 2, t.y - size / 2, size, size);
}
/** A new show means new people: forget the previous stamps. */
export function resetTickets(): void { stamps.clear(); }
export const photosLoaded = (): number => loaded;
