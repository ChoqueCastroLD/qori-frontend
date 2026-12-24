import CanvasStage from "./CanvasStage";
import { calmMotion } from "../../lib/motion";
import { hashSeed, mulberry32, type GameProps } from "./shared";
import { drawTicket, FONT } from "./canvasTicket";
import { burst, drawArena, drawParticles, hudBar, PALETTE, titleCard, type Particle } from "./arenaFx";
import { ROCKETS, rocketsPlan } from "./timeline";

// Meteor shower. Tickets orbit in rings; each wave a danger zone roams the
// arena, locks on and a meteor wipes out everything inside it. Who falls comes
// from the draw; here we only decide where each ticket flies so that the ones
// about to fall are exactly the ones inside the circle.

const ACCENT = "#FF7A2A", RED = "#ff4d4d", SPIN = 0.6;
interface Slot { ring: number; ang: number; spd: number; }
interface Ball extends Slot { id: number; color: string; }

/** Rings with room for everybody, with the biggest discs that fit. */
function ringSlots(n: number, maxR: number, rand: () => number): { slots: Slot[]; r: number } {
  const rings = (r: number) => { const out: [number, number][] = []; for (let R = Math.max(r * 2.6, maxR * 0.24); R <= maxR + 0.1; R += r * 2.5) out.push([R, Math.floor((2 * Math.PI * R) / (r * 2.4))]); return out; };
  let r = 24;
  while (r > 2.5 && rings(r).reduce((s, [, c]) => s + c, 0) < n) r -= r > 8 ? 1 : 0.5;
  const rs = rings(r), room = rs.reduce((s, [, c]) => s + c, 0);
  const slots: Slot[] = [];
  let left = n;
  rs.forEach(([R, cap], i) => {
    const take = i === rs.length - 1 ? left : Math.min(left, Math.round((n * cap) / room));
    const spd = (0.12 + rand() * 0.1) * (R < maxR * 0.5 ? 1.5 : 1) * (i % 2 ? -1 : 1), a0 = rand() * Math.PI * 2;
    for (let j = 0; j < take; j++) slots.push({ ring: R, ang: a0 + (j / take) * Math.PI * 2, spd });
    left -= take;
  });
  return { slots, r };
}

export default function RocketsGame({ participants, stage, stageIdx, myIndices, winnerSet, clock }: GameProps) {
  return (
    <CanvasStage title="Lluvia de meteoritos" deps={[stage, participants, myIndices, winnerSet]} make={(ctx, W, H) => {
      const plan = rocketsPlan(stage), alive: number[] = stage.aliveBefore ?? [], calm = calmMotion();
      const TOP = 52, cx = W / 2, cy = TOP + (H - TOP) / 2, maxR = Math.min(W, H - TOP) / 2 - 18;
      const rand = mulberry32(hashSeed(stageIdx, alive.length, 917));
      const { slots, r: size } = ringSlots(alive.length, maxR, rand);
      const at = (s: Slot, ms: number) => { const a = s.ang + s.spd * (ms / 1000) * SPIN; return { x: cx + Math.cos(a) * s.ring, y: cy + Math.sin(a) * s.ring }; };

      // Give each wave the places closest to one spot at the moment of impact.
      const free = new Set(slots), balls = new Map<number, Ball>();
      const seat = (id: number, s: Slot) => balls.set(id, { ...s, id, color: PALETTE[(participants[id]?.number ?? id) % PALETTE.length] });
      const zones = plan.waves.map((w) => {
        const a = rand() * Math.PI * 2, d = maxR * (0.3 + rand() * 0.5), px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
        const near = [...free].map((s) => { const p = at(s, w.impactAt); return { s, d: Math.hypot(p.x - px, p.y - py) }; }).sort((m, n) => m.d - n.d).slice(0, w.victims.length);
        near.forEach(({ s }, i) => { free.delete(s); seat(w.victims[i], s); });
        const path = [0, 1, 2].map(() => { const b = rand() * Math.PI * 2, e = maxR * (0.2 + rand() * 0.7); return { x: cx + Math.cos(b) * e, y: cy + Math.sin(b) * e }; });
        return { x: px, y: py, r: (near.at(-1)?.d ?? 40) + size + 3, path: [...path, { x: px, y: py }] };
      });
      const rest = [...free];
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      alive.filter((id) => !balls.has(id)).forEach((id, i) => seat(id, rest[i]));
      // Yours on top, so you can always find them.
      const order = [...balls.values()].sort((a, b) => +myIndices.has(a.id) - +myIndices.has(b.id));
      const fallsAt = new Map(plan.elims.map((e) => [e.id, e.t]));
      const guides = [...new Set(slots.map((s) => s.ring))];
      const compact = size < 14, goal = alive.length - plan.elims.length;
      let sparks: Particle[] = [], last = clock();

      return (k, tk) => {
        const ms = clock();
        if (ms > last && ms - last < 500) {
          for (const e of plan.elims) if (e.t > last && e.t <= ms) { const b = balls.get(e.id)!, p = at(b, e.t); burst(sparks, p.x, p.y, ["#FFF1C0", ACCENT, b.color], size < 8 ? 6 : 14, 5); }
          plan.waves.forEach((w, i) => { if (w.impactAt > last && w.impactAt <= ms) burst(sparks, zones[i].x, zones[i].y, [ACCENT, "#FAC775"], 26, 8); });
        }
        last = ms;

        let shake = 0;
        if (!calm) for (const w of plan.waves) if (ms >= w.impactAt) shake = Math.max(shake, 7 * 0.82 ** ((ms - w.impactAt) / 16.667));
        drawArena(ctx, W, H, ACCENT);
        ctx.save(); ctx.translate(Math.sin(tk * 3.1) * shake, Math.cos(tk * 2.7) * shake);
        ctx.strokeStyle = "rgba(255,255,255,.05)"; ctx.lineWidth = 1;
        for (const R of guides) { ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke(); }

        // where the fallen were, for a moment
        if (size >= 8) for (const e of plan.elims) {
          const f = (ms - e.t) / 2600;
          if (f < 0 || f > 1) continue;
          const p = at(balls.get(e.id)!, e.t);
          ctx.globalAlpha = Math.min(1, (1 - f) * 1.4) * 0.7; ctx.strokeStyle = ctx.fillStyle = "#8aa096"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.arc(p.x, p.y, size, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
          ctx.font = `600 ${Math.max(9, size * 0.7)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(participants[e.id]?.number ?? ""), p.x, p.y);
        }
        ctx.globalAlpha = 1;

        // the danger zone of the current wave
        const i = plan.waves.findIndex((w) => ms >= w.warnAt && ms < w.impactAt + 60), w = plan.waves[i], z = zones[i];
        let zx = 0, zy = 0, zr = 0;
        if (w) {
          const locked = ms >= w.lockAt;
          if (locked) { const p = Math.min(1, (ms - w.lockAt) / 350), s = p * p * (3 - 2 * p); zx = z.x; zy = z.y; zr = 60 + (z.r - 60) * s; }
          else { const f = ((ms - w.warnAt) / ROCKETS.ROAM) * (z.path.length - 1), a = Math.min(z.path.length - 2, Math.floor(f)), t = f - a, s = t * t * (3 - 2 * t); zx = z.path[a].x + (z.path[a + 1].x - z.path[a].x) * s; zy = z.path[a].y + (z.path[a + 1].y - z.path[a].y) * s; zr = 60; }
          if (ms < w.impactAt) {
            ctx.globalAlpha = locked ? 0.18 : 0.09; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(zx, zy, zr, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
            ctx.strokeStyle = RED; ctx.lineWidth = locked ? 2.5 : 1.5; ctx.setLineDash(locked ? [] : [4, 7]);
            ctx.beginPath(); ctx.arc(zx, zy, zr + Math.sin(tk * (locked ? 0.4 : 0.15)) * 3, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
            ctx.beginPath(); ctx.moveTo(zx - 12, zy); ctx.lineTo(zx + 12, zy); ctx.moveTo(zx, zy - 12); ctx.lineTo(zx, zy + 12); ctx.stroke();
          }
        }

        for (const b of order) {
          if ((fallsAt.get(b.id) ?? Infinity) <= ms) continue;
          const p = at(b, ms), pt = participants[b.id], scared = zr > 0 && Math.hypot(p.x - zx, p.y - zy) < zr, mine = myIndices.has(b.id);
          drawTicket(ctx, { x: p.x + (scared ? Math.sin(tk * 0.9 + b.id) * 2.2 : 0), y: p.y + (scared ? Math.cos(tk * 1.1 + b.id) * 2.2 : 0), r: mine ? Math.max(size, 8) : size, number: pt?.number ?? b.id + 1, nickname: pt?.nickname, avatarUrl: pt?.avatarUrl, color: b.color, mine, winner: stage.isFinale && ms >= plan.ms - ROCKETS.TAIL && winnerSet.has(b.id), compact, showName: size >= 18 });
        }

        if (w && ms >= w.meteorAt) {
          const p = Math.min(1, (ms - w.meteorAt) / ROCKETS.METEOR), ang = -(0.7 + (i % 5) * 0.4), far = maxR + 260;
          const hx = z.x + Math.cos(ang) * far * (1 - p), hy = z.y + Math.sin(ang) * far * (1 - p);
          for (let j = 7; j >= 0; j--) { ctx.globalAlpha = (1 - j * 0.11) * (0.3 + p * 0.7); ctx.fillStyle = j < 2 ? "#7a2a12" : j < 5 ? ACCENT : "#FFE08A"; ctx.beginPath(); ctx.arc(hx + Math.cos(ang) * j * 14, hy + Math.sin(ang) * j * 14, 13 - j, 0, Math.PI * 2); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
        plan.waves.forEach((v, j) => {
          const dt = ms - v.impactAt;
          if (dt < 0 || dt > 650) return;
          ctx.globalAlpha = 1 - dt / 650; ctx.strokeStyle = ACCENT; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(zones[j].x, zones[j].y, zones[j].r * 0.4 + dt * 0.34, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        });
        sparks = drawParticles(ctx, sparks, k);
        ctx.restore();

        const fallen = plan.elims.filter((e) => e.t <= ms).length, wave = Math.max(1, plan.waves.filter((v) => ms >= v.warnAt).length);
        hudBar(ctx, W, { phase: ms >= plan.ms - ROCKETS.TAIL ? "Ronda completa" : `Oleada ${wave} de ${Math.max(1, plan.waves.length)}`, alive: alive.length - fallen, goal, pct: ms / plan.ms, accent: ACCENT });
        if (ms >= 0 && ms < 1300) titleCard(ctx, W, H, "Lluvia de meteoritos", "Lo que quede dentro del círculo, cae", 1.6 - (ms / 1300) * 1.6, ACCENT);
      };
    }} />
  );
}
