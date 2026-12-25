// The faces of the crowd on one texture (a photo, or initials until it loads)
// and the name tags of the people sitting closest on another.
import type { CanvasTexture } from "three";
import { avatar } from "../../../lib/img";
import { canvasTexture, hash } from "./kit";
import { fitText, roundRect, TEXT, DISPLAY, type Fonts } from "./text";

const BACKS: [string, string][] = [["#34d399", "#059669"], ["#60a5fa", "#2563eb"], ["#f472b6", "#db2777"], ["#fbbf24", "#d97706"], ["#a78bfa", "#7c3aed"], ["#2dd4bf", "#0d9488"], ["#fb923c", "#ea580c"], ["#f87171", "#dc2626"]];
/** Shirt colours, to go with the face's background. */
export const SHIRTS = ["#10b981", "#3b82f6", "#ec4899", "#f59e0b", "#8b5cf6", "#14b8a6", "#f97316", "#ef4444"];
export const shirtOf = (userId: string): string => SHIRTS[hash(userId) % SHIRTS.length];

const TAG_W = 256, TAG_H = 64, TAG_COLS = 4, TAG_ROWS = 16;
/** Name tags there's room for; the last row of the sheet holds the "1 2 3" of the signs. */
export const TAGS = TAG_COLS * (TAG_ROWS - 1);
export const DIGITS_ROW = TAG_ROWS - 1;
export const TAG_GRID = [TAG_COLS, TAG_ROWS] as const;
const LOADS = 6;
/** Cells per side of the faces sheet: a small one is enough until the hall fills up. The big one has a face for every seat (362). */
const SMALL = 9, BIG = 20;

export interface Face { nickname: string; userId: string; avatarUrl: string | null; }
export type TagKind = "plain" | "me" | "won";

export class Faces {
  grid = SMALL;
  faces: { c: CanvasRenderingContext2D; tex: CanvasTexture };
  readonly tags = canvasTexture(TAG_W * TAG_COLS, TAG_H * TAG_ROWS);
  private who = new Map<number, Face>();
  private named = new Map<number, { text: string; kind: TagKind }>();
  private images = new Map<string, HTMLImageElement | null>();
  private queue: string[] = []; private loading = 0; private gone = false;
  /** Called when the sheet had to be replaced by a bigger one. */
  onGrow: () => void = () => {};

  constructor(fonts: Fonts) {
    this.faces = canvasTexture(1024, 1024);
    fonts.paint(() => { this.digits(); for (const i of this.who.keys()) this.draw(i); for (const i of this.named.keys()) this.drawTag(i); });
  }

  /** Paints the face of person `i`. */
  set(i: number, f: Face): void {
    if (i >= this.grid * this.grid && this.grid < BIG) {
      this.grid = BIG;
      this.faces.tex.dispose(); this.faces = canvasTexture(2048, 2048);
      this.who.set(i, f);
      for (const k of this.who.keys()) this.draw(k);
      this.onGrow();
      return;
    }
    this.who.set(i, f); this.draw(i);
  }
  drop(i: number): void { this.who.delete(i); }
  /** Writes a name on tag `slot`. */
  name(slot: number, text: string, kind: TagKind): void {
    const was = this.named.get(slot);
    if (was && was.text === text && was.kind === kind) return;
    this.named.set(slot, { text, kind }); this.drawTag(slot);
  }

  private draw(i: number): void {
    const f = this.who.get(i);
    if (!f) return;
    const { c, tex } = this.faces, cell = c.canvas.width / this.grid, x = (i % this.grid) * cell, y = Math.floor(i / this.grid) * cell;
    const img = f.avatarUrl ? this.images.get(f.avatarUrl) : null;
    c.save(); c.beginPath(); c.rect(x, y, cell, cell); c.clip();
    if (img) {
      const s = Math.max(cell / img.naturalWidth, cell / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
      c.drawImage(img, x + (cell - w) / 2, y + (cell - h) / 2, w, h);
    } else {
      const [a, b] = BACKS[hash(f.userId) % BACKS.length], g = c.createLinearGradient(x, y, x + cell, y + cell);
      g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x, y, cell, cell);
      c.fillStyle = "#ffffff";
      fitText(c, initials(f.nickname), x + cell / 2, y + cell / 2, 800, cell * 0.4, DISPLAY, cell * 0.6);
      if (f.avatarUrl && img === undefined) this.load(f.avatarUrl);
    }
    c.restore();
    tex.needsUpdate = true;
  }

  private drawTag(slot: number): void {
    const t = this.named.get(slot);
    if (!t) return;
    const { c, tex } = this.tags, x = (slot % TAG_COLS) * TAG_W, y = Math.floor(slot / TAG_COLS) * TAG_H;
    c.clearRect(x, y, TAG_W, TAG_H);
    c.font = `700 34px ${TEXT}`;
    const text = t.text.length > 13 ? `${t.text.slice(0, 12)}…` : t.text, w = Math.min(TAG_W - 8, Math.max(96, c.measureText(text).width + 44));
    roundRect(c, x + (TAG_W - w) / 2, y + 4, w, TAG_H - 8, (TAG_H - 8) / 2);
    c.fillStyle = t.kind === "won" ? "#f5b301" : t.kind === "me" ? "#0a9e6e" : "#06130f"; c.fill();
    c.fillStyle = t.kind === "won" ? "#3a2500" : "#ffffff";
    fitText(c, text, x + TAG_W / 2, y + TAG_H / 2, 700, 34, TEXT, w - 30);
    tex.needsUpdate = true;
  }

  /** The numbers of the "1, 2 or 3 missing" signs: three 64 px cells in the first tag of the last row. */
  private digits(): void {
    const { c, tex } = this.tags, y = DIGITS_ROW * TAG_H;
    c.clearRect(0, y, TAG_W, TAG_H);
    c.fillStyle = "#ffffff";
    for (let n = 1; n <= 3; n++) fitText(c, String(n), (n - 1) * 64 + 32, y + 32, 800, 54, DISPLAY, 60);
    tex.needsUpdate = true;
  }

  // Photos come a few at a time: a full hall asking for 300 at once would stall the page.
  private load(url: string): void {
    this.images.set(url, null); this.queue.push(url); this.pump();
  }
  private pump(): void {
    while (!this.gone && this.loading < LOADS && this.queue.length) {
      const url = this.queue.shift()!, img = new Image();
      const done = (ok: boolean) => {
        this.loading--;
        if (this.gone) return;
        if (ok && img.naturalWidth) { this.images.set(url, img); for (const [i, f] of this.who) if (f.avatarUrl === url) this.draw(i); }
        this.pump();
      };
      this.loading++;
      img.crossOrigin = "anonymous"; // WebGL refuses a canvas tainted by a photo loaded without it
      img.onload = () => done(true); img.onerror = () => done(false);
      img.src = avatar(url, 64);
    }
  }

  dispose(): void { this.gone = true; this.queue.length = 0; this.faces.tex.dispose(); this.tags.tex.dispose(); }
}

function initials(name: string): string {
  const clean = name.trim();
  // "MarcoPE" reads better as MP than as MA: take the capitals when there are two.
  const caps = clean.match(/\p{Lu}/gu);
  return (caps && caps.length >= 2 ? caps[0] + caps[1] : clean.slice(0, 2)).toUpperCase();
}
