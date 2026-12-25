// The raffle's picture: the winner on the podium, the prize and the ticket that won.
import { usd } from "../../../lib/format";
import { DISPLAY, poster } from "../../hall/photo";
import type { Arena } from "../arena/types";
import { names } from "../facts";
import type { ShowRoom } from "../useShow";

/** A ticket as the panels draw them: a green stub with its number. `r`: half its width. */
function ticket(c: CanvasRenderingContext2D, n: number, x: number, y: number, r: number): void {
  const w = r * 2, h = r * 1.24, left = x - r, top = y - h / 2, text = String(n);
  c.save();
  c.fillStyle = "#10b981"; c.beginPath(); c.roundRect(left, top, w, h, r * 0.26); c.fill();
  c.lineWidth = Math.max(3, r * 0.06); c.strokeStyle = "#fff"; c.stroke();
  c.setLineDash([r * 0.07, r * 0.07]); c.lineWidth = Math.max(2, r * 0.025); c.strokeStyle = "rgba(6,19,15,.45)"; c.beginPath(); c.moveTo(left + r * 0.2, top + h * 0.34); c.lineTo(left + w - r * 0.2, top + h * 0.34); c.stroke();
  c.textAlign = "center"; c.textBaseline = "alphabetic"; c.fillStyle = "#06130f";
  c.font = `800 ${r * 0.2}px ${DISPLAY}`; c.fillText("TICKET", x, top + h * 0.25);
  let size = r * 0.66; c.font = `800 ${size}px ${DISPLAY}`;
  while (c.measureText(text).width > w * 0.8) { size *= 0.9; c.font = `800 ${size}px ${DISPLAY}`; }
  c.fillText(text, x, top + h * 0.86);
  c.restore();
}

export async function winnerPhoto(arena: Arena | null, room: ShowRoom): Promise<File | null> {
  const ps = room.participants, { winners } = room, cents = Math.round(room.prizeUsd * 100), many = winners.length > 1, first = ps[winners[0]];
  if (!first) return null;
  return poster({
    shot: arena && ((w, h) => arena.photo(w, h)), kicker: "Sorteo en vivo", who: names(winners.map((w) => ps[w]?.nickname || "Anónimo")),
    line: many ? `Ganaron${cents ? ` ${usd(cents)}` : ""} entre ${ps.length} tickets` : `Ganó${cents ? ` ${usd(cents)}` : ""} con el ticket ${first.number}`,
    title: room.title, date: room.playedAt(), mark: { width: 184, draw: (c, x, y, r) => ticket(c, first.number, x, y, r) }, file: `${room.slug || "sorteo"}-qori`,
  });
}
