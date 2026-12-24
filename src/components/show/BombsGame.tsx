import CanvasStage from "./CanvasStage";
import { calmMotion } from "../../lib/motion";
import { hashSeed, mulberry32, type GameProps } from "./shared";
import { drawTicket, FONT, GOLD } from "./canvasTicket";
import { burst, drawArena, drawParticles, hudBar, PALETTE, rr, smoke, titleCard, type Particle } from "./arenaFx";
import { BOMBS as K, bombsPlan, type BombEvent, type Epoch } from "./timeline";

// Minefield. Tickets stand on a grid and three kinds of bomb take turns: one
// that wipes a whole row and column, a cluster grenade that spares whoever it
// lands on, and a jumper that kills where it stops. Which tickets fall comes
// from the draw; positions here are a pure function of the clock.

const ACCENT = "#FF5A2A", RED = "#ff4d4d", GREEN = "#4fd6a0", ORANGE = "#EF9F27", DIE = 650;
const CARD: Record<BombEvent["type"], [string, string]> = {
  cross: ["Bomba en cruz", "Borra toda la fila y toda la columna"],
  pine: ["Granada de racimo", "Quien la recibe se salva, sus vecinos no"],
  jump: ["Bomba saltarina", "Elimina a quien esté donde se detenga"],
};
const smooth = (p: number) => p * p * (3 - 2 * p);

export default function BombsGame({ participants, stage, stageIdx, myIndices, winnerSet, clock }: GameProps) {
  return (
    <CanvasStage title="Campo minado" deps={[stage, participants, myIndices, winnerSet]} make={(ctx, W, H) => {
      const plan = bombsPlan(stage), { evs, epochs, elimAt, cols } = plan, calm = calmMotion();
      const PAD = 14, TOP = 58, availH = H - TOP - 12, cellW = (W - PAD * 2) / cols, rowH = Math.min(84, availH / epochs[0].rows);
      const R = Math.max(3, Math.min(22, Math.min(cellW, rowH) * 0.4)), compact = R < 13, GLYPH = Math.max(9, Math.min(12, R + 2));
      const color = (id: number) => PALETTE[(participants[id]?.number ?? id) % PALETTE.length];
      const order = plan.gridOrder.slice().sort((a, b) => +myIndices.has(a) - +myIndices.has(b));
      const byTime = [...elimAt].map(([id, t]) => ({ id, t })).sort((a, b) => a.t - b.t);
      const goal = plan.gridOrder.length - elimAt.size;

      // Stops the cross bomb makes before settling, the same for every viewer.
      const roam = evs.map((ev, k) => {
        if (ev.type !== "cross") return [];
        const r = mulberry32(hashSeed(stageIdx, k, ev.target, 733)), ids = epochs[ev.epoch].ids.filter((id) => id !== ev.target);
        return [...(ids.length ? [0, 1, 2].map(() => ids[Math.floor(r() * ids.length)]) : []), ev.target];
      });

      const gridTop = (ep: Epoch) => TOP + Math.max(0, (availH - ep.rows * rowH) / 2);
      const cell = (ep: Epoch, slot: number) => ({ x: PAD + ((slot % cols) + 0.5) * cellW, y: gridTop(ep) + (Math.floor(slot / cols) + 0.5) * rowH });
      const epochAt = (ms: number) => { let e = 0; while (e + 1 < epochs.length && epochs[e + 1].t <= ms) e++; return e; };
      /** Where a ticket stands: its cell, or on the way to it after a reshuffle. */
      const pos = (id: number, ms: number, e = epochAt(ms)) => {
        while (e > 0 && !epochs[e].slot.has(id)) e--;
        const ep = epochs[e], p = cell(ep, ep.slot.get(id) ?? 0);
        if (e === 0 || ms >= ep.t + K.RELERP) return p;
        const q = cell(epochs[e - 1], epochs[e - 1].slot.get(id) ?? 0), s = smooth(Math.max(0, (ms - ep.t) / K.RELERP));
        return { x: q.x + (p.x - q.x) * s, y: q.y + (p.y - q.y) * s };
      };
      /** Where the cross bomb is, and the ticket it is over. */
      const crossAt = (ev: BombEvent, i: number, ms: number) => {
        const rel = ms - ev.annEnd, settle = (ev.detAt - ev.annEnd) * 0.8, way = roam[i];
        if (rel >= settle || way.length < 2) { const p = pos(ev.target, ms); return { x: p.x, y: p.y - R - 15, over: ev.target, locked: true }; }
        const f = (rel / settle) * (way.length - 1), a = Math.min(way.length - 2, Math.floor(f)), s = smooth(f - a), from = pos(way[a], ms), to = pos(way[a + 1], ms);
        const x = from.x + (to.x - from.x) * s, y = from.y + (to.y - from.y) * s;
        return { x, y: y - R - 15 - Math.sin((rel / settle) * Math.PI * 5) * 8, over: s < 0.5 ? way[a] : way[a + 1], locked: false };
      };

      const bomb = (x: number, y: number, r: number, tk: number, rot = 0, squash = 0) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (squash) ctx.scale(1 + squash * 0.3, 1 - squash * 0.25);
        ctx.fillStyle = "rgba(255,178,90,.22)"; ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r * 1.1);
        g.addColorStop(0, "#93a39b"); g.addColorStop(0.55, "#43524b"); g.addColorStop(1, "#1c2722");
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "#c5d2cb"; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.42, -r * 0.95); ctx.quadraticCurveTo(r * 0.95, -r * 1.7, r * 0.32, -r * 2); ctx.strokeStyle = "#c9d4ce"; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.beginPath(); ctx.arc(r * 0.32, -r * 2, 2.6 + Math.max(0, Math.sin(tk * 0.9)) * 1.4, 0, Math.PI * 2); ctx.fillStyle = "#FFE08A"; ctx.fill();
        ctx.restore();
      };
      const grenade = (x: number, y: number, r: number, rot = 0, sq = 1) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1 + (sq - 1) * 1.2, 1 - (sq - 1) * 0.9);
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.8, r, 0, 0, Math.PI * 2); ctx.fillStyle = "#5f9a2a"; ctx.fill();
        ctx.strokeStyle = "#a8d66b"; ctx.lineWidth = 1; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.7, i * r * 0.45); ctx.lineTo(r * 0.7, i * r * 0.45); ctx.stroke(); }
        ctx.fillStyle = "#d3ded8"; ctx.fillRect(-2, -r - 5, 4, 5);
        ctx.restore();
      };
      const count = (x: number, y: number, n: number, tk: number) => {
        const s = (n <= 1 ? 1.3 : 1.05) + Math.max(0, Math.sin(tk * (n <= 1 ? 0.5 : 0.3))) * 0.3;
        ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.font = `800 20px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineJoin = "round";
        ctx.strokeText(String(n), 0, 0); ctx.fillStyle = n >= 3 ? GOLD : n === 2 ? ORANGE : RED; ctx.fillText(String(n), 0, 0); ctx.restore();
      };
      const wave = (x: number, y: number, dt: number, big: boolean) => {
        if (dt < 0 || dt > 620) return;
        ctx.globalAlpha = (1 - dt / 620) * 0.9; ctx.strokeStyle = ACCENT; ctx.lineWidth = big ? 4 : 2.5;
        ctx.beginPath(); ctx.arc(x, y, (big ? 16 : 7) + dt * (big ? 0.16 : 0.09), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      };
      let sparks: Particle[] = [], last = clock();

      return (k, tk) => {
        const ms = clock(), e = epochAt(ms);
        const i = evs.findIndex((v) => ms >= v.t0 && ms < v.tEnd), ev = evs[i];
        const recent = [evs[i - 1], ev].filter(Boolean) as BombEvent[];
        if (ms > last && ms - last < 500) {
          for (const { id, t } of byTime) if (t > last && t <= ms) { const p = pos(id, t); burst(sparks, p.x, p.y, ["#FFE7B0", ACCENT, "#ff7a4d"], compact ? 7 : 13, 5); if (!compact) smoke(sparks, p.x, p.y, 2); }
          for (const v of recent) if (v.type !== "jump" && v.detAt > last && v.detAt <= ms) { const p = pos(v.type === "pine" ? v.host : v.target, v.detAt); burst(sparks, p.x, p.y, ["#FFE7B0", ACCENT], 26, 8); smoke(sparks, p.x, p.y, 7); }
        }
        last = ms;

        let shake = 0;
        if (!calm) for (const v of recent) { if (ms >= v.detAt) shake = Math.max(shake, (v.type === "jump" ? 4 : 9) * 0.82 ** ((ms - v.detAt) / 16.667)); }
        drawArena(ctx, W, H, ACCENT);
        ctx.save(); if (shake > 0.3) ctx.translate(Math.sin(tk * 3.1) * shake, Math.cos(tk * 2.7) * shake);

        // scorch marks
        for (const { id, t } of byTime) { if (t > ms || ms > t + 4000) continue; const p = pos(id, t); ctx.globalAlpha = 0.45 * (1 - (ms - t) / 4000); ctx.fillStyle = "#040a08"; ctx.beginPath(); ctx.ellipse(p.x, p.y + R * 0.5, R * 1.2, R * 0.5, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;

        // warnings under the tickets
        const scared = new Set<number>(), armed = ev && ms >= ev.annEnd && ms < ev.detAt;
        const cross = armed && ev.type === "cross" ? crossAt(ev, i, ms) : null;
        if (cross) {
          const ep = epochs[ev.epoch], s = ep.slot.get(cross.over) ?? 0, col = s % cols, row = Math.floor(s / cols), top = gridTop(ep);
          const boxes: [number, number, number, number][] = [[PAD, top + row * rowH + 1, W - PAD * 2, rowH - 2], [PAD + col * cellW + 1, top, cellW - 2, ep.rows * rowH]];
          ctx.fillStyle = RED; ctx.globalAlpha = (cross.locked ? 0.2 : 0.1) + Math.sin(tk * (cross.locked ? 0.5 : 0.25)) * 0.05; for (const b of boxes) { rr(ctx, ...b, 6); ctx.fill(); }
          ctx.globalAlpha = 1; ctx.strokeStyle = RED; ctx.lineWidth = cross.locked ? 2 : 1; ctx.setLineDash(cross.locked ? [] : [6, 5]); for (const b of boxes) { rr(ctx, ...b, 6); ctx.stroke(); } ctx.setLineDash([]);
          if (cross.locked) for (const id of ep.ids) { const q = ep.slot.get(id)!; if (q % cols === col || Math.floor(q / cols) === row) scared.add(id); }
        }
        if (ev?.type === "pine" && ms >= ev.annEnd + K.DROP && ms < ev.detAt + 400) { const p = pos(ev.host, ms); ctx.strokeStyle = ms >= ev.detAt ? GREEN : ORANGE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, R + 7 + Math.sin(tk * 0.4) * 2, 0, Math.PI * 2); ctx.stroke(); if (ms < ev.detAt) scared.add(ev.host); }
        const stops = ev?.type === "jump" ? [...ev.decoys, ev.victims[0]] : [], hop = ev ? Math.max(0, Math.min(stops.length - 1, Math.floor((ms - ev.annEnd - K.ENTRY) / K.HOP))) : 0;
        if (armed && stops.length) { const p = pos(stops[hop], ms), lastStop = hop === stops.length - 1; ctx.strokeStyle = RED; ctx.lineWidth = lastStop ? 3 : 1.5; ctx.setLineDash(lastStop ? [] : [4, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, R + 7 + Math.sin(tk * 0.45) * 2, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }

        // the cross of fire, sweeping outwards
        for (const v of recent) {
          if (v.type !== "cross" || ms < v.detAt || ms > v.detAt + 900) continue;
          const ep = epochs[v.epoch], p = cell(ep, ep.slot.get(v.target) ?? 0), top = gridTop(ep), bottom = top + ep.rows * rowH, dt = ms - v.detAt, rx = (dt / K.CELL_MS) * cellW, ry = (dt / K.CELL_MS) * rowH, w = Math.min(26, Math.max(8, rowH * 0.42));
          const beam = (thick: number) => { const x0 = Math.max(PAD, p.x - rx), x1 = Math.min(W - PAD, p.x + rx), y0 = Math.max(top, p.y - ry), y1 = Math.min(bottom, p.y + ry); ctx.fillRect(x0, p.y - thick / 2, x1 - x0, thick); ctx.fillRect(p.x - thick / 2, y0, thick, y1 - y0); };
          ctx.globalAlpha = Math.max(0, 1 - dt / 700) * 0.9; ctx.fillStyle = ORANGE; beam(w);
          if (dt < 280) { ctx.globalAlpha = 1 - dt / 280; ctx.fillStyle = "#FFF1C0"; beam(w * 0.45); }
          ctx.globalAlpha = 1; wave(p.x, p.y, dt, true);
        }

        // tickets: first the ones falling, then the living
        for (const { id, t } of byTime) {
          const f = (ms - t) / DIE;
          if (f < 0 || f > 1) continue;
          const p = pos(id, t), pt = participants[id];
          ctx.save(); ctx.globalAlpha = 1 - f; ctx.translate(p.x, p.y + f * f * rowH * 0.9); ctx.rotate(f * 0.9); ctx.scale(1 - f * 0.35, 1 - f * 0.35);
          drawTicket(ctx, { x: 0, y: 0, r: R, number: pt?.number ?? id + 1, nickname: pt?.nickname, color: "#26352f", dim: true, compact }); ctx.restore();
          wave(p.x, p.y, ms - t, false);
        }
        let fallen = 0;
        for (const id of order) {
          if ((elimAt.get(id) ?? Infinity) <= ms) { fallen++; continue; }
          const p = pos(id, ms, e), pt = participants[id], mine = myIndices.has(id);
          let squash = 0, lift = 0;
          if (ev?.type === "pine" && ev.host === id) { const hit = ms - ev.annEnd - K.DROP, up = (ms - ev.detAt) / 420; if (hit >= 0 && hit < 240) squash = 1 - hit / 240; if (up >= 0 && up < 1) lift = Math.sin(up * Math.PI) * 14; }
          if (stops.length && ev) stops.forEach((s, j) => { const dt = ms - ev.annEnd - K.ENTRY - j * K.HOP; if (s === id && dt >= 0 && dt < 220) squash = Math.max(squash, 1 - dt / 220); });
          const jx = scared.has(id) ? Math.sin(tk * 1.3 + (id % 7)) * Math.min(2.5, R * 0.2) : 0;
          ctx.save(); ctx.translate(p.x + jx, p.y - lift); if (squash) ctx.scale(1 + squash * 0.22, 1 - squash * 0.2);
          drawTicket(ctx, { x: 0, y: 0, r: mine ? Math.max(R, 7) : R, number: pt?.number ?? id + 1, nickname: pt?.nickname, avatarUrl: pt?.avatarUrl, color: color(id), mine, winner: stage.isFinale && ms >= plan.ms - 700 && winnerSet.has(id), compact, showName: R >= 19 && plan.gridOrder.length <= 24 });
          ctx.restore();
        }
        for (const v of recent) if (v.type === "pine" && ms >= v.detAt && ms < v.detAt + 2400) { const p = pos(v.host, ms); wave(p.x, p.y - R - 10, ms - v.detAt, true); ctx.globalAlpha = Math.min(1, (v.detAt + 2400 - ms) / 700); ctx.strokeStyle = GREEN; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, R + 6, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = GREEN; ctx.font = `800 12px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("Se salva", p.x, p.y - R - 13); ctx.globalAlpha = 1; }

        // the bombs themselves
        if (cross && ev) { bomb(cross.x, cross.y, GLYPH, tk, Math.sin(tk * 0.15) * 0.1); count(cross.x, cross.y - 30, Math.max(1, Math.ceil((1 - (ms - ev.annEnd) / (ev.detAt - ev.annEnd)) * 4)), tk); }
        if (ev?.type === "pine" && ms >= ev.annEnd) {
          const p = pos(ev.host, ms), y0 = p.y - R - 12, rel = ms - ev.annEnd;
          if (rel < K.DROP) { const f = rel / K.DROP; grenade(p.x, -26 + (y0 + 26) * f * f, 11, f * 5); }
          else if (rel < K.DROP + K.BOUNCE) { const f = (rel - K.DROP) / K.BOUNCE, b = Math.abs(Math.sin(f * Math.PI * 2.5)) * 22 * (1 - f); grenade(p.x, y0 - b, 11, 0, b < 3 ? 1.3 : 1); }
          else if (ms < ev.detAt) grenade(p.x + Math.sin(tk * 0.7) * 1.5, y0, 11, 0, 1 + Math.max(0, Math.sin(tk * 0.35)) * 0.18);
          else ev.victims.forEach((id, j) => { const t = ev.elimAt.get(id)!; if (ms >= t) return; const f = (ms - ev.detAt) / (t - ev.detAt), q = pos(id, ms); grenade(p.x + (q.x - p.x) * f, y0 + (q.y - y0) * f - Math.sin(f * Math.PI) * (28 + (j % 4) * 9), 6, f * 6); });
        }
        if (armed && stops.length) {
          const rel = ms - ev.annEnd;
          if (rel < K.ENTRY) { const f = rel / K.ENTRY, p = pos(stops[0], ms); bomb(p.x, -24 + (p.y - R - 14 + 24) * f * f, GLYPH, tk); }
          else {
            const f = smooth(Math.min(1, ((rel - K.ENTRY) % K.HOP) / (K.HOP * 0.92))), a = pos(stops[hop], ms), b = pos(stops[Math.min(hop + 1, stops.length - 1)], ms), left = stops.length - hop;
            const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f - R - 14 - (hop < stops.length - 1 ? Math.sin(f * Math.PI) * 44 : 0);
            bomb(x, y, GLYPH, tk, (f - 0.5) * 0.7 * Math.sign(b.x - a.x)); count(x, y - 28, Math.max(1, left), tk);
          }
        }
        sparks = drawParticles(ctx, sparks, k);
        ctx.restore();

        if (ev && ev.annEnd - ev.t0 > 500 && ms < ev.annEnd) { const p = (ms - ev.t0) / K.ANN; titleCard(ctx, W, H, ...CARD[ev.type], p < 0.15 ? p / 0.15 : p > 0.82 ? (1 - p) / 0.18 : 1, ACCENT); }
        hudBar(ctx, W, { phase: ev ? CARD[ev.type][0] : ms >= plan.ms - 700 ? "Ronda completa" : "Campo minado", alive: order.length - fallen, goal, pct: ms / plan.ms, accent: ACCENT });
      };
    }} />
  );
}
