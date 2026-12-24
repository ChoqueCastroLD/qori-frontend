// TEMPORARY adapter: the old scene behind the new interface (types.ts, Hall).
import { REVEAL } from "../clock";
import { BingoScene3D, webglAvailable } from "../scene3d";
import { ballOf, type Hall, type HallOptions } from "../types";

export { webglAvailable };
export function createHall(canvas: HTMLCanvasElement, o: HallOptions): Hall {
  const s = new BingoScene3D(canvas);
  let ids = "", out = -1, partied = false, raf = 0;
  const pins = new Map<HTMLElement, string>();
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const p = o.read();
    if (p) {
      if (out >= 0 && p.balls.length === out + 1) { const b = ballOf(p.balls[out]); s.drawBall(b.letter, b.number, p.scale / (p.speed || 1)); }
      out = p.balls.length;
      const party = p.over && p.since > REVEAL.end * p.scale;
      if (party && !partied) s.celebrate();
      partied = party;
    }
    for (const [el, id] of pins) { const at = s.worldToScreen(id); el.style.visibility = at ? "visible" : "hidden"; if (at) el.style.transform = `translate(${at.x}px, ${at.y - 30}px)`; }
  };
  loop();
  return {
    setPlayers: (players, meId) => { const k = players.map((p) => p.userId).sort().join(); if (k !== ids) { ids = k; s.setParticipants(players, meId ?? ""); } else s.updateProgress(players); },
    setInsets: () => {}, say: () => {}, react: () => {}, wave: () => {}, cheer: () => {},
    highlight: (id) => s.setHighlight(id),
    follow: (id, el) => { pins.set(el, id); return () => { pins.delete(el); }; },
    setDrift: (on) => s.setAutoCamera(on), photo: async () => null,
    dispose: () => { cancelAnimationFrame(raf); s.dispose(); },
  };
}
