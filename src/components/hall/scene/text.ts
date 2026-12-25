// Text painted on canvases. The site's fonts may arrive after the hall is up:
// whoever paints text registers here and is asked to paint again when they do.
export const DISPLAY = '"Bricolage Grotesque Variable", "Figtree Variable", system-ui, sans-serif';
export const TEXT = '"Figtree Variable", system-ui, sans-serif';

export interface Fonts { /** Paints now, and again whenever a font arrives. */ paint: (fn: () => void) => void; dispose: () => void; }
export function watchFonts(): Fonts {
  const painters: (() => void)[] = [];
  let gone = false, queued = false;
  // Several faces can land together: one repaint for all of them.
  const again = () => { if (gone || queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (!gone) for (const p of painters) p(); }); };
  const set = typeof document !== "undefined" ? document.fonts : null;
  if (set) {
    // Asking for them makes the browser fetch faces the page hasn't used yet.
    void Promise.all([set.load(`800 40px ${DISPLAY}`), set.load(`700 20px ${TEXT}`)]).then(again, () => {});
    set.addEventListener("loadingdone", again);
  }
  return { paint: (fn) => { painters.push(fn); fn(); }, dispose: () => { gone = true; set?.removeEventListener("loadingdone", again); painters.length = 0; } };
}

export function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/** Text centred at (x, y), shrunk if it doesn't fit in `max`. */
export function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, weight: number, px: number, family: string, max: number): void {
  c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `${weight} ${px}px ${family}`;
  const w = c.measureText(s).width;
  if (w > max) c.font = `${weight} ${Math.floor((px * max) / w)}px ${family}`;
  // Optical centre: the middle baseline sits a bit high for capitals and digits.
  c.fillText(s, x, y + px * 0.04);
}
