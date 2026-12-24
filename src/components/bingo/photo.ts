// The picture people take home: the hall as it looks at that moment, with who
// won, the prize and the ball that decided it. Made in the browser.
import { limaDate } from "../../lib/time";
import { usd } from "../../lib/format";
import { names } from "./moments";
import { ballOf, LETTER_COLORS, type Hall, type Room } from "./types";

const W = 1080, H = 1350, SANS = '"Figtree Variable", system-ui, sans-serif', DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

/** The biggest size that fits in `width`. */
function fit(c: CanvasRenderingContext2D, text: string, size: number, width: number, font: string): number {
  for (; size > 24; size -= 2) { c.font = `800 ${size}px ${font}`; if (c.measureText(text).width <= width) break; }
  return size;
}
function ball(c: CanvasRenderingContext2D, n: number, x: number, y: number, r: number): void {
  const { letter } = ballOf(n), color = LETTER_COLORS[letter], g = c.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.1, x, y, r);
  g.addColorStop(0, "#fff"); g.addColorStop(0.35, color); g.addColorStop(0.75, color); g.addColorStop(1, "#0b1f1a");
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  c.globalAlpha = 0.75; c.fillStyle = g; c.fill(); c.globalAlpha = 1;
  c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r * 0.66, 0, 7); c.fill();
  c.textAlign = "center"; c.fillStyle = color; c.font = `800 ${r * 0.42}px ${DISPLAY}`; c.fillText(letter, x, y - r * 0.14);
  c.fillStyle = "#0b1f1a"; c.font = `800 ${r * 0.72}px ${DISPLAY}`; c.fillText(String(n), x, y + r * 0.44);
}

export async function winnerPhoto(hall: Hall | null, room: Room): Promise<File | null> {
  const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
  if (!c || !room.winners.length) return null;
  canvas.width = W; canvas.height = H;
  const shot = await hall?.photo(W, H).catch(() => null), url = shot && URL.createObjectURL(shot), back = url ? await load(url) : null, logo = await load("/logo.png");
  if (url) URL.revokeObjectURL(url);
  const last = room.balls.at(-1), who = names(room.winners), cents = Math.round(room.winners[0].shareUsd * 100);
  if (back) c.drawImage(back, 0, 0, W, H);
  else { // no 3D here: the ball that won, big
    const g = c.createRadialGradient(W / 2, 480, 60, W / 2, 480, 900);
    g.addColorStop(0, "#12805d"); g.addColorStop(1, "#06130f"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (last) ball(c, last, W / 2, 480, 280);
  }
  const shade = c.createLinearGradient(0, H * 0.58, 0, H * 0.8);
  shade.addColorStop(0, "rgba(6,19,15,0)"); shade.addColorStop(1, "rgba(6,19,15,.94)"); c.fillStyle = shade; c.fillRect(0, H * 0.58, W, H * 0.42);
  // --- who, what and with which ball
  const left = 72, right = back && last ? 260 : 0;
  c.textAlign = "left"; c.textBaseline = "alphabetic";
  c.fillStyle = "#fccb4a"; c.font = `800 40px ${DISPLAY}`; c.fillText(room.winners.length > 1 ? "Bingo, hubo empate" : "Bingo", left, 1056);
  c.fillStyle = "#fff"; fit(c, who, 92, W - left * 2 - right, DISPLAY); c.fillText(who, left, 1142);
  c.fillStyle = "rgba(255,255,255,.86)"; c.font = `600 36px ${SANS}`;
  c.fillText(cents ? `${room.winners.length > 1 ? "Ganaron" : "Ganó"} ${usd(cents)}${room.winners.length > 1 ? " cada uno" : ""}` : "Se llevó el premio", left, 1196);
  if (back && last) ball(c, last, W - left - 92, 1112, 92);
  // --- where and when
  c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(left, 1234, W - left * 2, 2);
  if (logo) c.drawImage(logo, left, 1257, 52, 52);
  c.textAlign = "left"; c.fillStyle = "#fff"; c.font = `800 40px ${DISPLAY}`; c.fillText("qori.cc", left + 66, 1298);
  const start = room.moments.find((m) => m.kind === "start" || m.kind === "ball")?.at, date = limaDate(start ?? Date.now(), { day: "numeric", month: "long", year: "numeric" });
  c.textAlign = "right"; c.fillStyle = "rgba(255,255,255,.75)"; c.font = `600 27px ${SANS}`;
  let title = room.title;
  while (title.length > 8 && c.measureText(`${title}, ${date}`).width > W - left * 2 - 250) title = `${title.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  c.fillText(`${title}, ${date}`, W - left, 1294);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.92));
  return blob && new File([blob], `${room.slug || "bingo"}-qori.jpg`, { type: "image/jpeg" });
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
