// Each round as the stage plays it: blocking.ts says where everybody stands on
// an abstract floor; here that floor gets its size in the studio, and the round
// is summed up in what the rest of the arena needs: where a ticket is, when it
// falls, when something hits, who is in danger and where to look.
import type { ShowStage } from "../../../lib/fair/show";
import { BOMBS, bombsPlan, rocketsPlan, roulettePlan, stagePlan, type BombsPlan, type RocketsPlan, type RoulettePlan } from "../timeline";
import { meteors, mines, springs, wheel, type Turn, type Meteors, type Mines, type Spot, type Springs, type Wheel } from "./blocking";

/** Something lands: when (ms of the round), where and how hard (0 to 1). */
export interface Hit { t: number; x: number; z: number; power: number; }
/** Half the width, and how far it goes to the front and to the back of the middle. */
export interface Span { w: number; d: number; back: number; }
/** How far in front of a round the board that counts stands: further from a shallow board, which is looked at from low and would hide behind it. */
export const boardGap = (kind: Play["kind"], s: Span): number => (kind === "board" ? 0.5 + 1.1 * (1 - ramp(0.6, 2.4, s.d)) : 0.5);
export interface Focus extends Spot { r: number; /** 0 to 1: how close the hit is. */ heat: number; }

export interface Play {
  kind: "disc" | "board" | "wheel";
  stage: ShowStage; idx: number; ms: number;
  /** How big people are drawn, and the radius of the disc or the wheel, or the side of a tile. */
  size: number; R: number;
  /** Where a ticket of this round stands, in the studio. */
  at: (id: number, ms: number, out: Spot) => Spot;
  /** How far the round reaches at that moment: what the camera frames. */
  span: (ms: number, out: Span) => Span;
  fallAt: Map<number, number>;
  hits: Hit[];
  /** 0 to 1: how much a ticket is about to be hit. Only ever true of those the draw takes. */
  danger: (id: number, ms: number) => number;
  /** Where the eye should be. False when nothing in particular is going on. */
  focus: (ms: number, out: Focus) => boolean;
  meteors?: { m: Meteors; plan: RocketsPlan };
  springs?: Springs;
  mines?: { m: Mines; plan: BombsPlan };
  wheel?: { w: Wheel; plan: RoulettePlan };
}
const ramp = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const q: Spot = { x: 0, z: 0 };

function disc(stage: ShowStage, idx: number): Play {
  const rockets = stage.game === "ROCKETS", m = rockets ? meteors(stage, idx) : springs(stage, idx), plan = stagePlan(stage);
  const R = Math.max(2.3, Math.min(4.6, 1.5 / m.pitch)), size = Math.max(0.2, Math.min(1.5, (m.pitch * R) / 1.02));
  // They stand still until the round starts, then jog.
  const at = (id: number, ms: number, out: Spot): Spot => { m.at(id, Math.max(0, ms), out); out.x *= R; out.z *= R; return out; };
  const fallAt = new Map<number, number>(), hits: Hit[] = [], base = { kind: "disc" as const, stage, idx, ms: plan.ms, size, R, at, span: (_ms: number, out: Span) => { out.w = out.d = out.back = R + 0.45; return out; }, fallAt, hits };
  if (rockets) {
    const mm = m as Meteors, rp = rocketsPlan(stage), wave = new Map<number, number>();
    rp.elims.forEach((e) => fallAt.set(e.id, e.t));
    rp.waves.forEach((w, k) => { hits.push({ t: w.impactAt, x: mm.zones[k].x * R, z: mm.zones[k].z * R, power: 1 }); w.victims.forEach((id) => wave.set(id, k)); });
    return {
      ...base, meteors: { m: mm, plan: rp },
      // From the moment the light locks until the blast reaches them: it spreads from the middle, one by one.
      danger(id, ms) { const k = wave.get(id), w = k === undefined ? null : rp.waves[k]; return w && ms >= w.lockAt && ms < fallAt.get(id)! ? 0.55 + 0.45 * ramp(w.lockAt, w.impactAt, ms) : 0; },
      focus(ms, out) { const a = mm.aim(ms); if (!a) return false; out.x = a.x * R; out.z = a.z * R; out.r = a.r * R; out.heat = a.part === "roam" ? 0 : a.part === "lock" ? 0.4 + 0.4 * a.k : 1; return true; },
    };
  }
  const s = m as Springs;
  stage.eliminated.forEach((id, i) => { const t = plan.elims[i] ?? plan.ms; fallAt.set(id, t); at(id, t, q); hits.push({ t, x: q.x, z: q.z, power: 0.4 }); });
  return {
    ...base, springs: s,
    danger(id, ms) { const a = s.aim(ms); return a && a.id === id && a.settled ? 0.6 + 0.4 * ramp(0.6, 1, a.k) : 0; },
    focus(ms, out) { const a = s.aim(ms); if (!a) return false; out.x = a.x * R; out.z = a.z * R; out.r = size * 0.75; out.heat = a.settled ? 0.5 + 0.5 * ramp(0.6, 1, a.k) : 0; return true; },
  };
}

/** How big a tile can be in a space `view` times taller than wide. Depth is foreshortened, and whoever stands at the back needs their height. */
const tileIn = (view: number, wide: number, deep: number): number => Math.min(1 / wide, view / (deep * 0.6 + 1.2));
/** A layout turns when that makes people clearly bigger, but never into a queue where they hide each other. */
export const turnFor = (view: number): Turn => (cols, rows) => rows > 2 && tileIn(view, rows, cols) > tileIn(view, cols, rows) * 1.15;
/** How every board of the show would lie in that space: to know when it's worth laying them out again. */
export const turnsIn = (stages: ShowStage[], view: number): string => stages.map((s, i) => { if (s.game !== "BOMBS") return ""; const m = mines(s, i, turnFor(view)); return bombsPlan(s).epochs.map((_, e) => +m.turned(e)).join(""); }).join();

function board(stage: ShowStage, idx: number, view: number): Play {
  const m = mines(stage, idx, turnFor(view)), plan = bombsPlan(stage), s0 = m.size(0), u = Math.min(1.45, 4.5 / Math.hypot(s0.wide / 2, s0.deep / 2)), size = Math.min(1.4, u / 1.12);
  const at = (id: number, ms: number, out: Spot): Spot => { m.at(id, ms, out); out.x *= u; out.z *= u; return out; };
  const hits = plan.evs.map((ev): Hit => { at(ev.type === "cross" ? ev.target : ev.type === "pine" ? ev.host : ev.victims[0], ev.detAt, q); return { t: ev.detAt, x: q.x, z: q.z, power: ev.type === "cross" ? 1 : 0.6 }; });
  return {
    kind: "board", stage, idx, ms: plan.ms, size, R: u, at, fallAt: plan.elimAt, hits, mines: { m, plan },
    // The board shrinks as people fall, and the camera closes in with it.
    span(ms, out) {
      const e = m.epochAt(ms), now = m.size(e), was = m.size(Math.max(0, e - 1)), k = ramp(plan.epochs[e].t, plan.epochs[e].t + BOMBS.RELERP * 2, ms);
      out.w = ((was.wide + (now.wide - was.wide) * k) / 2) * u + 0.15; out.d = out.back = ((was.deep + (now.deep - was.deep) * k) / 2) * u + 0.15;
      return out;
    },
    danger(id, ms) {
      const now = m.event(ms);
      if (!now || now.announcing) return 0;
      const { ev, i } = now, t = ev.elimAt.get(id);
      if (ev.type === "cross") { const c = m.cross(i, ms); return t !== undefined && ms < t && c.settled ? 0.5 + 0.5 * ramp(ev.detAt - BOMBS.COUNT_EACH * 3, ev.detAt, ms) : 0; }
      if (ev.type === "pine") return t !== undefined && ms < t ? ramp(ev.annEnd + BOMBS.DROP, ev.detAt, ms) : 0;
      const h = m.hop(i, ms);
      return h.landed && ms < ev.detAt && (h.k < 0.5 ? h.from : h.to) === id ? (h.left ? 0.5 : 1) : 0;
    },
    focus(ms, out) {
      const now = m.event(ms);
      if (!now || now.announcing) return false;
      const { ev, i } = now;
      out.r = u * 0.8; out.heat = ramp(ev.annEnd, ev.detAt, ms) * (ms < ev.detAt ? 1 : 0);
      if (ev.type === "cross") { const c = m.cross(i, ms); out.x = c.x * u; out.z = c.z * u; }
      else if (ev.type === "pine") { at(ev.host, ms, out); out.r = u * 1.6; }
      else { const h = m.hop(i, ms); at(h.from, ms, q); at(h.to, ms, out); out.x = q.x + (out.x - q.x) * h.k; out.z = q.z + (out.z - q.z) * h.k; }
      return ms < ev.reflowAt;
    },
  };
}

function ring(stage: ShowStage, idx: number): Play {
  const w = wheel(stage), plan = roulettePlan(stage), n = w.slots.length, size = n <= 10 ? 1.25 : n <= 16 ? 1.05 : 0.9, R = Math.max(1.6, (n * 1.12 * size) / (Math.PI * 2));
  const fallAt = new Map<number, number>();
  plan.elimAt.forEach((t, slot) => fallAt.set(w.slots[slot], t));
  return {
    kind: "wheel", stage, idx, ms: plan.ms, size, R, fallAt, wheel: { w, plan },
    at(id, ms, out) { const a = w.angle(w.slotOf(id), ms); out.x = Math.sin(a) * R; out.z = Math.cos(a) * R; return out; },
    // The cannon and the board that counts stand in front of the wheel.
    span(_ms, out) { out.w = Math.max(R + 0.6, 2.6); out.d = R + 2.6; out.back = R + 0.75; return out; },
    hits: plan.items.filter((x) => x.sh.hit).map((x) => ({ t: x.fireAt, x: 0, z: R, power: 0.7 })),
    danger(id, ms) { const s = w.now(ms); return s.shot && s.shot.sh.aimed === id && (s.part === "aim" || (s.part === "turn" && s.k > 0.8)) ? (s.part === "aim" ? 0.6 + 0.4 * s.k : 0.4) : 0; },
    focus(ms, out) { const s = w.now(ms); out.x = 0; out.z = R; out.r = size; out.heat = s.part === "aim" ? 0.5 + 0.5 * s.k : 0; return s.part === "turn" || s.part === "aim" || s.part === "result"; },
  };
}

/** `view`: how many times taller than wide the free part of the screen is. */
export function makePlays(stages: ShowStage[], view: number): Play[] {
  return stages.map((s, i) => {
    const p = s.game === "BOMBS" ? board(s, i, view) : s.game === "ROULETTE" ? ring(s, i) : disc(s, i);
    // Whoever the round takes without saying when leaves as it ends.
    for (const id of s.eliminated) if (!p.fallAt.has(id)) p.fallAt.set(id, p.ms);
    return p;
  });
}
