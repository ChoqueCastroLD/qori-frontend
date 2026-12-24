import CanvasStage from "./CanvasStage";
import { calmMotion } from "../../lib/motion";
import type { GameProps } from "./shared";
import { drawTicket, GOLD } from "./canvasTicket";
import { burst, drawArena, drawParticles, hexA, hudBar, label, MUT, PALETTE, rr, type Particle } from "./arenaFx";
import { ROULETTE as K, roulettePlan } from "./timeline";

// The final. The finalists sit on a drum that turns to bring one of them in
// front of a revolver whose chambers nobody can see. Click: saved. Bang: out.
// The shots come from the draw. On a phone the revolver sits on top, aiming
// down, so the drum can use the whole width.

const ACCENT = "#E4534E", RED = "#ff5555", ORANGE = "#EF9F27", TURN = Math.PI * 2;
const ease = (p: number) => 1 - (1 - p) ** 3, smooth = (p: number) => p * p * (3 - 2 * p), clamp = (p: number) => Math.max(0, Math.min(1, p));

const WIDE = { w: 660, h: 392, cx: 172, cy: 190, R: 128, aim: 0, gun: [492, 190], rot: 0, text: [478, 288], star: [478, 168] } as const;
const TALL = { w: 380, h: 556, cx: 190, cy: 392, R: 132, aim: -Math.PI / 2, gun: [190, 116], rot: -Math.PI / 2, text: [86, 96], star: [190, 110] } as const;

export default function RouletteGame({ participants, stage, myIndices, winnerSet, clock }: GameProps) {
  return (
    <CanvasStage title="Ruleta final" maxW={760} deps={[stage, participants, myIndices, winnerSet]} make={(ctx, W, H) => {
      const plan = roulettePlan(stage), { slots, items, elimAt, celebAt } = plan, calm = calmMotion();
      const L = W < 560 ? TALL : WIDE, TOP = 48, scale = Math.min(W / L.w, (H - TOP) / L.h), ox = (W - L.w * scale) / 2, oy = TOP + (H - TOP - L.h * scale) / 2;
      const N = Math.max(1, slots.length), STEP = TURN / N, BALL = Math.min(17, L.R * STEP * 0.44);
      const winners = slots.map((_, s) => s).filter((s) => !elimAt.has(s)), solo = winners.length === 1;
      const color = (id: number) => PALETTE[(participants[id]?.number ?? id) % PALETTE.length];
      const seat = (slot: number, R: number) => { const a = L.aim + R + slot * STEP; return { x: L.cx + Math.cos(a) * L.R, y: L.cy + Math.sin(a) * L.R }; };
      const front = { x: L.cx + Math.cos(L.aim) * L.R, y: L.cy + Math.sin(L.aim) * L.R };
      const muzzle = { x: L.gun[0] + Math.cos(L.rot + Math.PI) * 100, y: L.gun[1] + Math.sin(L.rot + Math.PI) * 100 };
      let sparks: Particle[] = [], confetti: { x: number; y: number; vx: number; vy: number; rot: number; vr: number; c: string; w: number }[] = [], last = clock();

      const skull = (x: number, y: number, s: number) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = "#E7E5DC"; ctx.beginPath(); ctx.arc(0, -1.5, 7, 0, TURN); ctx.fill(); rr(ctx, -4.5, 3, 9, 5, 1.5); ctx.fill();
        ctx.fillStyle = "#15130f"; for (const e of [-2.8, 2.8]) { ctx.beginPath(); ctx.arc(e, -2, 2, 0, TURN); ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.lineTo(-1.2, 3); ctx.lineTo(1.2, 3); ctx.fill(); ctx.restore();
      };
      /** The revolver, muzzle at (-100, 0) in its own space. */
      const gun = (recoil: number, hammer: number, open: number, spin: number, whirl: number, flash: number) => {
        const steel = "#3a4742", light = "#4c5b55", line = "#7f918a";
        ctx.save(); ctx.translate(L.gun[0], L.gun[1]); ctx.rotate(L.rot); ctx.translate(recoil, 0); ctx.lineWidth = 1.5; ctx.strokeStyle = line;
        const part = (fill: string, x: number, y: number, w: number, h: number, r: number) => { ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill(); ctx.stroke(); };
        part(light, -64, 6, 44, 5, 2); part(steel, -100, -6, 82, 13, 3); part(light, -98, -10, 6, 5, 1); part(steel, -20, -14, 58, 28, 5);
        if (open > 0.05) part("#17211d", -15, -13, 34, 26, 6);
        part(steel, -22, -17, 62, 5, 2);
        ctx.save(); ctx.translate(38, -12); ctx.rotate(-hammer * 0.75); part(steel, -2, -13, 7, 16, 2); part(steel, 1, -16, 7, 5, 2); ctx.restore();
        ctx.beginPath(); ctx.arc(10, 18, 10, 0.25, Math.PI - 0.25); ctx.lineWidth = 2.5; ctx.stroke(); ctx.beginPath(); ctx.moveTo(10, 12); ctx.lineTo(8, 20); ctx.stroke();
        ctx.save(); ctx.translate(32, 8); ctx.rotate(0.48); ctx.strokeStyle = "#7a3418"; ctx.lineWidth = 1.5; part("#54210f", -9, -2, 21, 48, 8); for (const y of [9, 18, 27, 36]) { ctx.beginPath(); ctx.moveTo(-4, y); ctx.lineTo(9, y); ctx.stroke(); } ctx.restore();
        ctx.save(); ctx.translate(2 - 8 * open, 26 * open); ctx.rotate(open * 0.18); ctx.strokeStyle = line; part("#55645e", -17, -13, 34, 26, 6);
        rr(ctx, -17, -13, 34, 26, 6); ctx.clip(); ctx.strokeStyle = "#26322d"; ctx.lineWidth = 1; for (let i = -3; i <= 3; i++) { const x = i * 9 + ((spin * 6) % 9) - 4; ctx.beginPath(); ctx.moveTo(x, -11); ctx.lineTo(x, 11); ctx.stroke(); } ctx.restore();
        if (whirl > 0.02) { ctx.globalAlpha = whirl; ctx.strokeStyle = "#c5d2cb"; for (const [r, a, b] of [[20, -0.6, 0.5], [24, 2.4, 3.5]]) { ctx.beginPath(); ctx.arc(2, 0, r, a, b); ctx.stroke(); } ctx.globalAlpha = 1; }
        if (flash > 0) { ctx.translate(-100, 0); ctx.fillStyle = "#FAC775"; const f = 14 + flash * 22; for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); const len = i % 2 ? f : f * 0.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 2.5); ctx.lineTo(len + 7, 0); ctx.lineTo(len, -2.5); ctx.fill(); } ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TURN); ctx.fill(); }
        ctx.restore();
      };

      return (k, tk) => {
        const ms = clock(), celeb = ms >= celebAt, it = items.find((x) => ms < x.resultEnd) ?? items.at(-1), before = !it || ms < items[0].spinStart;
        const fired = it && ms >= it.fireAt ? ms - it.fireAt : -1, spinning = it && ms >= it.spinStart && ms < it.spinEnd, aiming = it && ms >= it.spinEnd && fired < 0, loading = it && it.openAt >= 0 && ms >= it.openAt && ms < it.spinStart;
        const p = it ? clamp((ms - it.spinStart) / (it.spinEnd - it.spinStart)) : 0, R = it ? it.from + (it.to - it.from) * (it.first ? ease(p) : smooth(p)) : 0;
        if (ms > last && ms - last < 500) elimAt.forEach((t, s) => { if (t > last && t <= ms) { burst(sparks, front.x, front.y, [ORANGE, color(slots[s]), "#fff"], 22, 7); } });
        if (celeb && ms - celebAt < 2600 && confetti.length < 160) for (let i = 0; i < 5; i++) confetti.push({ x: Math.random() * L.w, y: -10 - Math.random() * 40, vx: (Math.random() - 0.5) * 2.5, vy: 1 + Math.random() * 2.5, rot: Math.random() * 3, vr: (Math.random() - 0.5) * 0.3, c: PALETTE[Math.floor(Math.random() * PALETTE.length)], w: 5 + Math.random() * 5 });
        last = ms;

        const shake = !calm && it?.sh.hit && fired >= 0 ? 7 * 0.88 ** (fired / 16.667) : 0;
        drawArena(ctx, W, H, ACCENT);
        ctx.save(); ctx.translate(ox + Math.sin(tk * 3.1) * shake, oy + Math.cos(tk * 2.7) * shake); ctx.scale(scale, scale);

        // drum
        ctx.strokeStyle = "#1a2a24"; ctx.lineWidth = 32; ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, 0, TURN); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.14)"; ctx.lineWidth = 1.5; for (const d of [-17, 17]) { ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R + d, 0, TURN); ctx.stroke(); }
        const dead = (s: number) => (elimAt.get(s) ?? Infinity) <= ms, aliveN = slots.filter((_, s) => !dead(s)).length;
        for (let s = 0; s < N; s++) { const a = L.aim + R + s * STEP; ctx.globalAlpha = dead(s) ? 0.5 : 0.32; ctx.strokeStyle = dead(s) ? "#14211c" : color(slots[s]); ctx.lineWidth = 27; ctx.beginPath(); ctx.arc(L.cx, L.cy, L.R, a - STEP * 0.38, a + STEP * 0.38); ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (celeb) { label(ctx, solo ? "Ganador" : "Ganadores", L.cx, L.cy - 15, { size: 15, weight: 700, color: GOLD, align: "center" }); label(ctx, solo ? `#${participants[slots[winners[0]]]?.number ?? ""}` : String(winners.length), L.cx, L.cy + 14, { size: 32, weight: 800, align: "center" }); }
        else { label(ctx, String(aliveN), L.cx, L.cy - 6, { size: 40, weight: 800, align: "center" }); label(ctx, aliveN === 1 ? "queda" : "quedan", L.cx, L.cy + 24, { size: 14, color: MUT, align: "center" }); }

        // aim
        if (!celeb && (aiming || (fired >= 0 && fired < 260))) {
          ctx.setLineDash([5, 5]); ctx.strokeStyle = hexA(RED, 0.75); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(muzzle.x, muzzle.y); ctx.lineTo(front.x, front.y); ctx.stroke(); ctx.setLineDash([]);
          if (aiming) { ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(front.x, front.y, BALL + 7 + Math.sin(tk * 0.45) * 2, 0, TURN); ctx.stroke(); }
        }

        // finalists
        const cp = clamp((ms - celebAt) / 900);
        for (let s = 0; s < N; s++) {
          const id = slots[s], pt = participants[id]; let { x, y } = seat(s, R), r = BALL;
          if (dead(s)) { const f = clamp((ms - elimAt.get(s)!) / 420); ctx.fillStyle = "#1b2823"; ctx.beginPath(); ctx.arc(x, y, BALL, 0, TURN); ctx.fill(); ctx.globalAlpha = f; skull(x, y, f * (BALL / 13)); ctx.globalAlpha = 1; if (BALL > 12) label(ctx, `#${pt?.number ?? ""}`, x, y + BALL + 9, { size: 10, color: "#7f918a", align: "center" }); continue; }
          if (aiming && it!.sh.aimedSlot === s) { x += Math.sin(tk * 1.4) * 2.5; y += Math.cos(tk * 1.6) * 1.5; }
          if (celeb) { if (solo) { const q = smooth(cp); x += (L.star[0] - x) * q; y += (L.star[1] - y) * q; r = BALL + 28 * q; } ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.globalAlpha = cp; ctx.beginPath(); ctx.arc(x, y, r + 7 + Math.sin(tk * 0.1) * 2.5, 0, TURN); ctx.stroke(); ctx.globalAlpha = 1; }
          drawTicket(ctx, { x, y, r, number: pt?.number ?? id + 1, nickname: pt?.nickname, avatarUrl: pt?.avatarUrl, color: color(id), mine: myIndices.has(id) && !celeb, winner: celeb, showName: celeb && solo && cp > 0.6 });
        }
        sparks = drawParticles(ctx, sparks, k);

        if (!celeb && it) {
          const open = !loading ? 0 : ms < it.insAt ? smooth(clamp((ms - it.openAt) / K.OPEN)) : ms < it.closeAt ? 1 : 1 - smooth(clamp((ms - it.closeAt) / K.CLOSE)), wp = loading && ms >= it.whirlAt ? clamp((ms - it.whirlAt) / K.WHIRL) : 1;
          gun(fired >= 0 && it.sh.hit ? 14 * 0.85 ** (fired / 16.667) : 0, aiming ? clamp((ms - it.spinEnd) / (K.AIM * 0.6)) : 0, open, 40 * ease(wp), wp < 1 ? Math.min(0.8, (1 - wp) * 1.1) : 0, it.sh.hit && fired >= 0 && fired < 150 ? 1 - fired / 150 : 0);
          if (loading && ms >= it.insAt && ms < it.closeAt) { // a bullet going in
            const f = clamp((((ms - it.insAt) % K.INS_EACH) / K.INS_EACH) * 1.06), sx = L.gun[0] + 150, sy = L.gun[1] - 120, tx = L.gun[0] + (L.rot ? 26 : -6), ty = L.gun[1] + (L.rot ? 0 : 26);
            ctx.save(); ctx.translate(sx + (tx - sx) * f, sy + (ty - sy) * f - Math.sin(f * Math.PI) * 18); ctx.rotate(0.9 + f * 0.6); ctx.fillStyle = GOLD; rr(ctx, -3.5, -9, 7, 18, 3); ctx.fill(); ctx.fillStyle = "#854F0B"; rr(ctx, -3.5, -9, 7, 5, 3); ctx.fill(); ctx.restore();
          }
          const [tx, ty] = L.text, b = it.sh.bullets;
          if (loading) label(ctx, ms < it.insAt ? "Abre el tambor" : ms < it.closeAt ? `Bala ${Math.min(b, Math.floor((ms - it.insAt) / K.INS_EACH) + 1)} de ${b}` : "Lo hace girar", tx, ty, { size: 15, weight: 600, align: "center" });
          else if (!before) {
            label(ctx, `Disparo ${it.sh.shot + 1} de 6`, tx, ty - 22, { size: 14, weight: 600, align: "center" });
            for (let c = 0; c < 6; c++) {
              const x = tx - 45 + c * 18, shot = items.find((q) => q.sh.cycle === it.sh.cycle && q.sh.shot === c && ms >= q.fireAt);
              ctx.beginPath(); ctx.arc(x, ty, 5.5, 0, TURN); if (shot) { ctx.fillStyle = shot.sh.hit ? RED : "#9DB3A9"; ctx.fill(); } else { ctx.strokeStyle = "#5c7067"; ctx.lineWidth = 1.5; ctx.stroke(); }
              if (c === it.sh.shot && !shot) { ctx.beginPath(); ctx.arc(x, ty, 9, 0, TURN); ctx.strokeStyle = ORANGE; ctx.stroke(); }
            }
            label(ctx, `${b} ${b === 1 ? "bala" : "balas"} en el tambor`, tx, ty + 22, { size: 13, color: MUT, align: "center" });
          }
          if (fired >= 0 && fired < 640) {
            const mid = { x: (muzzle.x + front.x) / 2, y: (muzzle.y + front.y) / 2 }, side = L.rot ? { x: 72, y: 0 } : { x: 0, y: -48 };
            ctx.globalAlpha = Math.min(1, (640 - fired) / 220); label(ctx, it.sh.hit ? "Bang" : "Clic", mid.x + side.x, mid.y + side.y - fired * 0.03, { size: it.sh.hit ? 34 : 24, weight: 800, color: it.sh.hit ? RED : "#dbe6e0", align: "center" }); ctx.globalAlpha = 1;
          }
        }
        for (const c of confetti) { c.x += c.vx * k; c.y += c.vy * k; c.vy += 0.05 * k; c.rot += c.vr * k; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2); ctx.restore(); }
        confetti = confetti.filter((c) => c.y < L.h + 30);
        ctx.restore();
        hudBar(ctx, W, { phase: celeb ? (solo ? "Tenemos ganador" : "Tenemos ganadores") : spinning || aiming || fired >= 0 || loading ? `La final, ciclo ${it!.sh.cycle}` : "La final", alive: aliveN, goal: winnerSet.size || 1, pct: ms / plan.ms, accent: ACCENT });
      };
    }} />
  );
}
