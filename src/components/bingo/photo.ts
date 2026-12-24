// The bingo's picture: the winner in the hall, the prize and the ball that decided it.
import { usd } from "../../lib/format";
import { DISPLAY, poster } from "../hall/photo";
import { names } from "./moments";
import { ballOf, LETTER_COLORS, type Hall, type Room } from "./types";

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
  const { winners } = room, last = room.balls.at(-1), tie = winners.length > 1, cents = Math.round((winners[0]?.shareUsd ?? 0) * 100);
  if (!winners.length) return null;
  return poster({
    shot: hall && ((w, h) => hall.photo(w, h)), kicker: tie ? "Bingo, hubo empate" : "Bingo", who: names(winners),
    line: cents ? `${tie ? "Ganaron" : "Ganó"} ${usd(cents)}${tie ? " cada uno" : ""}` : "Se llevó el premio",
    title: room.title, date: room.moments.find((m) => m.kind === "start" || m.kind === "ball")?.at ?? Date.now(),
    mark: last ? { width: 184, draw: (c, x, y, r) => ball(c, last, x, y, r) } : null, file: `${room.slug || "bingo"}-qori`,
  });
}
