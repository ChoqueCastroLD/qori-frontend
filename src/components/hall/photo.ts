// The picture people take home: the scene as it looks at that moment, with who
// won and what. Made in the browser.
import { limaDate } from "../../lib/time";

export const POSTER = { w: 1080, h: 1350 };
export const SANS = '"Figtree Variable", system-ui, sans-serif', DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
type Ctx = CanvasRenderingContext2D;
const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/** The biggest size that fits in `width`. */
function fit(c: Ctx, text: string, size: number, width: number, font: string): number {
  for (; size > 24; size -= 2) { c.font = `800 ${size}px ${font}`; if (c.measureText(text).width <= width) break; }
  return size;
}

export interface Poster {
  /** Takes the picture of the scene at a size. Null: no 3D here. */
  shot: ((w: number, h: number) => Promise<Blob | null>) | null;
  /** What it was, who won and what they won. */
  kicker: string; who: string; line: string;
  title: string; date: string | number | Date;
  /** What decided it (a ball, a ticket): small in a corner or, without a picture of the scene, big in the middle. */
  mark?: { width: number; draw: (c: Ctx, x: number, y: number, r: number) => void } | null;
  /** Name of the file, without extension. */
  file: string;
}
export async function poster(o: Poster): Promise<File | null> {
  const { w: W, h: H } = POSTER, canvas = document.createElement("canvas"), c = canvas.getContext("2d");
  if (!c) return null;
  canvas.width = W; canvas.height = H;
  const shot = await o.shot?.(W, H).catch(() => null), url = shot && URL.createObjectURL(shot), back = url ? await load(url) : null, logo = await load("/logo.png");
  if (url) URL.revokeObjectURL(url);
  if (back) c.drawImage(back, 0, 0, W, H);
  else {
    const g = c.createRadialGradient(W / 2, 480, 60, W / 2, 480, 900);
    g.addColorStop(0, "#12805d"); g.addColorStop(1, "#06130f"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    o.mark?.draw(c, W / 2, 480, 280);
  }
  const shade = c.createLinearGradient(0, H * 0.58, 0, H * 0.8);
  shade.addColorStop(0, "rgba(6,19,15,0)"); shade.addColorStop(1, "rgba(6,19,15,.94)"); c.fillStyle = shade; c.fillRect(0, H * 0.58, W, H * 0.42);
  // --- who and what
  const left = 72, corner = back && o.mark ? o.mark : null;
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  c.fillStyle = "#fccb4a"; c.font = `800 40px ${DISPLAY}`; c.fillText(o.kicker, left, 1056);
  c.fillStyle = "#fff"; fit(c, o.who, 92, W - left * 2 - (corner ? corner.width + 76 : 0), DISPLAY); c.fillText(o.who, left, 1142);
  c.fillStyle = "rgba(255,255,255,.86)"; c.font = `600 36px ${SANS}`; c.fillText(o.line, left, 1196);
  corner?.draw(c, W - left - corner.width / 2, 1112, 92);
  // --- where and when
  c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(left, 1234, W - left * 2, 2);
  if (logo) c.drawImage(logo, left, 1257, 52, 52);
  c.textAlign = "left"; c.fillStyle = "#fff"; c.font = `800 40px ${DISPLAY}`; c.fillText("qori.cc", left + 66, 1298);
  const date = limaDate(o.date, { day: "numeric", month: "long", year: "numeric" });
  c.textAlign = "right"; c.fillStyle = "rgba(255,255,255,.75)"; c.font = `600 27px ${SANS}`;
  let title = o.title;
  while (title.length > 8 && c.measureText(`${title}, ${date}`).width > W - left * 2 - 250) title = `${title.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  c.fillText(`${title}, ${date}`, W - left, 1294);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.92));
  return blob && new File([blob], `${o.file}.jpg`, { type: "image/jpeg" });
}

/** Hand it to the phone's own sharing, or download it. */
export async function shareFile(file: File, text: string): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    // Making the picture takes a moment, and some phones no longer count the tap
    // by then: only somebody who changed their mind gets nothing.
    try { await navigator.share({ files: [file], text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
