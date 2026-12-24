// What the canvas games share: the lit arena, the status strip and the title
// card. Same ink green, gold and emerald as the rest of the site.
import { FONT } from "./canvasTicket";

export const TXT = "#F4F8F6";
export const MUT = "#9DB3A9";
export const PALETTE = ["#2FA37C", "#4C8DF0", "#E0762F", "#D9578A", "#8A74E8", "#D8A21B"];

export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: { size?: number; color?: string; weight?: number; align?: CanvasTextAlign } = {}): void {
  ctx.font = `${o.weight ?? 600} ${o.size ?? 13}px ${FONT}`;
  ctx.fillStyle = o.color ?? TXT; ctx.textAlign = o.align ?? "left"; ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

// The backdrop never changes: paint it once per size and accent.
const backdrops = new Map<string, HTMLCanvasElement>();
export function drawArena(ctx: CanvasRenderingContext2D, W: number, H: number, accent: string): void {
  const key = `${W}x${H}${accent}`;
  let cv = backdrops.get(key);
  if (!cv) {
    if (backdrops.size > 12) backdrops.clear();
    cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d")!;
    const base = c.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, "#0f2a22"); base.addColorStop(0.55, "#0a1c17"); base.addColorStop(1, "#06130f");
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    const glow = c.createRadialGradient(W / 2, -40, 20, W / 2, -40, Math.max(W, H) * 0.9);
    glow.addColorStop(0, hexA(accent, 0.24)); glow.addColorStop(0.4, hexA(accent, 0.07)); glow.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    const dark = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    dark.addColorStop(0, "rgba(0,0,0,0)"); dark.addColorStop(1, "rgba(0,0,0,.5)");
    c.fillStyle = dark; c.fillRect(0, 0, W, H);
    backdrops.set(key, cv);
  }
  ctx.drawImage(cv, 0, 0, W, H);
}

/** Status strip at the top: what's going on, how many are left, progress. */
export function hudBar(ctx: CanvasRenderingContext2D, W: number, o: { phase: string; alive: number; goal: number; pct: number; accent: string }): void {
  const x = 14, y = 22, w = W - 28;
  label(ctx, o.phase, x, y, { size: 14, weight: 700 });
  label(ctx, `Quedan ${o.alive}`, x + w, y, { size: 14, weight: 700, align: "right" });
  ctx.fillStyle = "rgba(255,255,255,.12)"; rr(ctx, x, y + 15, w, 5, 3); ctx.fill();
  ctx.fillStyle = o.accent; rr(ctx, x, y + 15, Math.max(5, w * Math.max(0, Math.min(1, o.pct))), 5, 3); ctx.fill();
}

/** Title card in the middle of the arena. `alpha` fades it in and out. */
export function titleCard(ctx: CanvasRenderingContext2D, W: number, H: number, title: string, sub: string, alpha: number, accent: string): void {
  if (alpha <= 0.01) return;
  const a = Math.min(1, alpha);
  ctx.save();
  ctx.globalAlpha = a * 0.72; ctx.fillStyle = "#06130f"; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a;
  const size = Math.min(34, W / 11);
  label(ctx, title, W / 2, H / 2 - 12, { size, weight: 800, align: "center" });
  label(ctx, sub, W / 2, H / 2 + size * 0.75, { size: Math.min(15, W / 26), weight: 500, color: "#c9d9d1", align: "center" });
  ctx.fillStyle = accent; rr(ctx, W / 2 - 22, H / 2 - size - 18, 44, 4, 2); ctx.fill();
  ctx.restore();
}

/** Size a canvas for its box and the screen's pixel density. */
export function fitCanvas(cvs: HTMLCanvasElement, W: number, H: number): CanvasRenderingContext2D | null {
  const ctx = cvs.getContext("2d");
  if (!ctx) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cvs.width = W * dpr; cvs.height = H * dpr; cvs.style.width = `${W}px`; cvs.style.height = `${H}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; decay: number; r: number; c: string; g: number; smoke?: boolean; }
/** Sparks. Purely decorative, so real randomness is fine here. */
export function burst(out: Particle[], x: number, y: number, colors: string[], n: number, speed: number): void {
  for (let i = 0; i < n && out.length < 700; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
    out.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life: 1, decay: 0.028, r: 1.5 + Math.random() * 3, c: colors[i % colors.length], g: 0.06 });
  }
}
export function smoke(out: Particle[], x: number, y: number, n: number): void {
  for (let i = 0; i < n && out.length < 700; i++) out.push({ x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 0.7, vy: -0.4 - Math.random() * 0.7, life: 1, decay: 0.012, r: 3 + Math.random() * 4, c: "#6b7f76", g: 0, smoke: true });
}
/** Advance and draw. `k` = frames at 60 fps since the last call. */
export function drawParticles(ctx: CanvasRenderingContext2D, ps: Particle[], k: number): Particle[] {
  for (const p of ps) {
    p.x += p.vx * k; p.y += p.vy * k; p.vy += p.g * k; p.life -= p.decay * k;
    if (p.smoke) p.r += 0.06 * k;
    if (p.life <= 0) continue;
    ctx.globalAlpha = p.life * (p.smoke ? 0.4 : 1);
    ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  return ps.filter((p) => p.life > 0);
}
