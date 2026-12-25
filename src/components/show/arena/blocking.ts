// Where everybody stands: the movement of every game, as pure functions of the
// published show and of time. Nothing here decides who falls. It makes sure
// that whoever the draw says is exactly who's under the meteor, on the row that
// blows up or in front of the cannon.
//
// The floor is x (to the right) and z (towards the audience).
import type { ShowStage } from "../../../lib/fair/show";
import { hash, rng as stream } from "../../hall/scene/maths";
import { BOMBS, bombsPlan, ROCKETS, rocketsPlan, ROULETTE, roulettePlan, stagePlan, type BombEvent, type ShotPlan } from "../timeline";

export interface Spot { x: number; z: number; }
/** A repeatable stream of numbers for those inputs: the same for every viewer and every replay. */
const rng = (...parts: number[]): (() => number) => stream(hash(parts.join(",")));
const smooth = (p: number): number => { const t = Math.max(0, Math.min(1, p)); return t * t * (3 - 2 * t); };
const part = (ms: number, from: number, to: number): number => Math.max(0, Math.min(1, (ms - from) / (to - from)));

// ------------------------------------------------------------ meteor shower
/** People walk in rings around the middle of a disc of radius 1. */
export interface Meteors {
  /** Distance between neighbours: how big a person can be. */
  pitch: number;
  rings: number[];
  at: (id: number, ms: number, out: Spot) => Spot;
  /** Which way they walk: +1 or -1 around the middle. */
  turn: (id: number) => number;
  /** Where each meteor lands. Whoever is inside at that moment, and nobody else, falls. */
  zones: (Spot & { r: number })[];
  /** The light that looks for them: it roams, locks on and gets hit. `k`: how far into that part. */
  aim: (ms: number) => (Spot & { r: number; wave: number; part: "roam" | "lock" | "fall"; k: number }) | null;
}
interface Slot { ring: number; a: number; v: number; }
const ROAM_R = 0.16;

/** Rings with room for everybody, as far apart as they can be. */
function ringSlots(n: number, rand: () => number): { slots: Slot[]; pitch: number; rings: number[] } {
  const radii = (d: number) => { const list: number[] = []; for (let r = Math.max(d, 0.2); r <= 1 - d * 0.3; r += d) list.push(r); return list.length ? list : [0.5]; };
  const room = (r: number, d: number) => Math.max(1, Math.floor((2 * Math.PI * r) / d));
  let pitch = 0.42;
  while (pitch > 0.012 && radii(pitch).reduce((s, r) => s + room(r, pitch), 0) < n) pitch *= 0.97;
  const rings = radii(pitch), total = rings.reduce((s, r) => s + room(r, pitch), 0), slots: Slot[] = [];
  let left = n;
  rings.forEach((r, i) => {
    const take = i === rings.length - 1 ? left : Math.min(left, Math.round((n * room(r, pitch)) / total));
    const v = (0.07 + rand() * 0.06) * (r < 0.5 ? 1.5 : 1) * (i % 2 ? -1 : 1), a0 = rand() * Math.PI * 2;
    for (let j = 0; j < take; j++) slots.push({ ring: r, a: a0 + (j / take) * Math.PI * 2, v });
    left -= take;
  });
  return { slots, pitch, rings };
}

export function meteors(stage: ShowStage, stageIdx: number): Meteors {
  const plan = rocketsPlan(stage), alive = stage.aliveBefore, rand = rng(stageIdx, alive.length, 0xa1), { slots, pitch, rings } = ringSlots(alive.length, rand);
  const where = (s: Slot, ms: number, out: Spot): Spot => { const a = s.a + (s.v * ms) / 1000; out.x = Math.cos(a) * s.ring; out.z = Math.sin(a) * s.ring; return out; };
  const free = new Set(slots), of = new Map<number, Slot>();
  const zones = plan.waves.map((w) => {
    // Of a few places to land, the one where it's clearest who's in and who's out.
    const list = [...free], n = w.victims.length, spots = list.map((s) => where(s, w.impactAt, { x: 0, z: 0 }));
    let best = { x: 0, z: 0, r: 2, gap: -1, order: [] as number[] };
    for (let c = 0; c < 32; c++) {
      const a = rand() * Math.PI * 2, d = 0.15 + rand() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d, far = spots.map((s) => Math.hypot(s.x - x, s.z - z)), order = far.map((_, i) => i).sort((i, j) => far[i] - far[j]);
      const last = far[order[n - 1]] ?? 0, next = far[order[n]] ?? last + pitch, gap = next - last;
      if (gap > best.gap) best = { x, z, r: (last + Math.min(next, last + pitch)) / 2, gap, order: order.slice(0, n) };
    }
    best.order.forEach((i, k) => { of.set(w.victims[k], list[i]); free.delete(list[i]); });
    return { x: best.x, z: best.z, r: best.r };
  });
  // The stops the light makes before settling.
  const paths = zones.map((z) => [...[0, 1, 2].map(() => { const a = rand() * Math.PI * 2, d = 0.1 + rand() * 0.6; return { x: Math.cos(a) * d, z: Math.sin(a) * d }; }), z]);
  const rest = [...free];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  alive.filter((id) => !of.has(id)).forEach((id, i) => of.set(id, rest[i]));
  return {
    pitch, rings, zones,
    at: (id, ms, out) => { const s = of.get(id); if (!s) { out.x = 0; out.z = 0; return out; } return where(s, ms, out); },
    turn: (id) => Math.sign(of.get(id)?.v ?? 1) || 1,
    aim(ms) {
      const i = plan.waves.findIndex((w) => ms >= w.warnAt && ms < w.impactAt);
      if (i < 0) return null;
      const w = plan.waves[i], z = zones[i], path = paths[i];
      if (ms < w.lockAt) { const f = part(ms, w.warnAt, w.lockAt) * (path.length - 1), a = Math.min(path.length - 2, Math.floor(f)), s = smooth(f - a); return { x: path[a].x + (path[a + 1].x - path[a].x) * s, z: path[a].z + (path[a + 1].z - path[a].z) * s, r: ROAM_R, wave: i, part: "roam", k: part(ms, w.warnAt, w.lockAt) }; }
      const grow = smooth((ms - w.lockAt) / 350);
      return { x: z.x, z: z.z, r: ROAM_R + (z.r - ROAM_R) * grow, wave: i, part: ms < w.meteorAt ? "lock" : "fall", k: ms < w.meteorAt ? part(ms, w.lockAt, w.meteorAt) : part(ms, w.meteorAt, w.impactAt) };
    },
  };
}
export const METEOR_FLIGHT = ROCKETS.METEOR;

// ------------------------------------------------------- one by one
/** The games of old raffles, all told the same way: a light picks them one by
 * one and a spring under their feet sends them off. */
export interface Springs extends Pick<Meteors, "pitch" | "rings" | "at" | "turn"> {
  /** Where the light is, who it's after, and whether it has already stopped on them. */
  aim: (ms: number) => (Spot & { id: number; settled: boolean; k: number }) | null;
}
export function springs(stage: ShowStage, stageIdx: number): Springs {
  const alive = stage.aliveBefore, rand = rng(stageIdx, alive.length, 0x5b), { slots, pitch, rings } = ringSlots(alive.length, rand), falls = stagePlan(stage).elims;
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const of = new Map(alive.map((id, i) => [id, slots[i]])), from: Spot = { x: 0, z: 0 };
  const at = (id: number, ms: number, out: Spot): Spot => { const s = of.get(id), a = s ? s.a + (s.v * ms) / 1000 : 0; out.x = Math.cos(a) * (s?.ring ?? 0); out.z = Math.sin(a) * (s?.ring ?? 0); return out; };
  return {
    pitch, rings, at, turn: (id) => Math.sign(of.get(id)?.v ?? 1) || 1,
    aim(ms) {
      const i = falls.findIndex((t) => ms < t), id = stage.eliminated[i];
      if (i < 0 || ms < 0) return null;
      const start = i ? falls[i - 1] : 0, k = part(ms, start, falls[i]), go = smooth(k / 0.6), out = { x: 0, z: 0, id, settled: k >= 0.6, k };
      at(id, ms, out);
      if (i) at(stage.eliminated[i - 1], start, from); else from.x = from.z = 0;
      out.x = from.x + (out.x - from.x) * go; out.z = from.z + (out.z - from.z) * go;
      return out;
    },
  };
}

// --------------------------------------------------------------- minefield
/** A board of tiles, one apart, centred on the floor. After every hit the
 * survivors close ranks: that's a new layout (an "epoch" of the plan). */
export interface Mines {
  /** Tiles across and towards the back, in a layout. */
  size: (epoch: number) => { wide: number; deep: number; count: number };
  turned: (epoch: number) => boolean;
  epochAt: (ms: number) => number;
  tile: (epoch: number, slot: number, out: Spot) => Spot;
  /** The tile of a ticket in a layout; -1 once out. */
  slotOf: (epoch: number, id: number) => number;
  /** Where a ticket is. Returns how far it is on its way to its next tile (1: there). */
  at: (id: number, ms: number, out: Spot) => number;
  /** What's happening: the event, which one, and whether it's still being announced. */
  event: (ms: number) => { ev: BombEvent; i: number; announcing: boolean } | null;
  /** The cross bomb before it goes off: where, over which ticket, and whether it has settled. `beat`: 3, 2, 1.
   * `hop`: how far it is through the jump it's making (0 as it takes off, 1 as it lands or sits). */
  cross: (i: number, ms: number) => Spot & { over: number; settled: boolean; k: number; beat: number; hop: number };
  /** Tiles in the same row or column as a ticket. */
  lines: (epoch: number, id: number) => { slot: number; far: number }[];
  /** The hopping one: from which ticket to which, and how far in the jump. `left`: hops to go. */
  hop: (i: number, ms: number) => { from: number; to: number; k: number; left: number; landed: boolean };
}
/** Whether a layout lies with its rows running to the back instead of across, by its columns and rows: tall screens
 * may prefer it. Which tickets share a row or a column stays the same. */
export type Turn = boolean | ((cols: number, rows: number) => boolean);
export function mines(stage: ShowStage, stageIdx: number, turn: Turn = false): Mines {
  const { evs, epochs, cols } = bombsPlan(stage);
  const across = epochs.map((ep) => (ep.rows > 1 ? cols : Math.max(1, ep.ids.length))), turned = epochs.map((ep, e) => (typeof turn === "function" ? turn(across[e], ep.rows) : turn));
  const size = (e: number) => { const { rows, ids } = epochs[e]; return turned[e] ? { wide: rows, deep: across[e], count: ids.length } : { wide: across[e], deep: rows, count: ids.length }; };
  const tile = (e: number, slot: number, out: Spot): Spot => { const { wide, deep } = size(e), c = slot % cols, r = Math.floor(slot / cols); out.x = (turned[e] ? r : c) - (wide - 1) / 2; out.z = (turned[e] ? c : r) - (deep - 1) / 2; return out; };
  const epochAt = (ms: number): number => { let e = 0; while (e + 1 < epochs.length && epochs[e + 1].t <= ms) e++; return e; };
  const slotOf = (e: number, id: number): number => epochs[e].slot.get(id) ?? -1;
  // Stops the cross makes before settling, the same for every viewer.
  const roam = evs.map((ev, k) => { if (ev.type !== "cross") return []; const r = rng(stageIdx, k, ev.target, 733), ids = epochs[ev.epoch].ids.filter((id) => id !== ev.target); return [...(ids.length ? [0, 1, 2].map(() => ids[Math.floor(r() * ids.length)]) : []), ev.target]; });
  const q: Spot = { x: 0, z: 0 };
  const at = (id: number, ms: number, out: Spot): number => {
    let e = epochAt(ms);
    while (e > 0 && !epochs[e].slot.has(id)) e--; // it fell: where it last stood
    tile(e, epochs[e].slot.get(id) ?? 0, out);
    if (e === 0 || ms >= epochs[e].t + BOMBS.RELERP) return 1;
    tile(e - 1, epochs[e - 1].slot.get(id) ?? 0, q);
    const k = part(ms, epochs[e].t, epochs[e].t + BOMBS.RELERP), s = smooth(k);
    out.x = q.x + (out.x - q.x) * s; out.z = q.z + (out.z - q.z) * s;
    return k;
  };
  const event = (ms: number) => { const i = evs.findIndex((v) => ms >= v.t0 && ms < v.tEnd); return i < 0 ? null : { ev: evs[i], i, announcing: ms < evs[i].annEnd }; };
  return {
    size, tile, epochAt, slotOf, at, event, turned: (e) => turned[e],
    cross(i, ms) {
      const ev = evs[i], way = roam[i], rel = ms - ev.annEnd, settle = (ev.detAt - ev.annEnd) * 0.8, k = part(ms, ev.annEnd, ev.detAt), out = { x: 0, z: 0, over: ev.target, settled: true, k, hop: 1, beat: Math.max(1, Math.min(3, Math.ceil((ev.detAt - ms) / BOMBS.COUNT_EACH))) };
      if (rel >= settle || way.length < 2) { at(ev.target, ms, out); return out; }
      const f = (Math.max(0, rel) / settle) * (way.length - 1), a = Math.min(way.length - 2, Math.floor(f)), s = smooth(f - a), from = { x: 0, z: 0 };
      at(way[a], ms, from); at(way[a + 1], ms, out);
      out.x = from.x + (out.x - from.x) * s; out.z = from.z + (out.z - from.z) * s; out.over = s < 0.5 ? way[a] : way[a + 1]; out.settled = false; out.hop = f - a;
      return out;
    },
    lines(e, id) {
      const s = slotOf(e, id), c = s % cols, r = Math.floor(s / cols), list: { slot: number; far: number }[] = [];
      if (s < 0) return list;
      for (let t = 0; t < epochs[e].ids.length; t++) { const tc = t % cols, tr = Math.floor(t / cols); if (tc === c || tr === r) list.push({ slot: t, far: Math.abs(tc - c) + Math.abs(tr - r) }); }
      return list;
    },
    hop(i, ms) {
      const ev = evs[i], stops = [...ev.decoys, ev.victims[0]], rel = ms - ev.annEnd - BOMBS.ENTRY, last = stops.length - 1, n = Math.max(0, Math.min(last, Math.floor(rel / BOMBS.HOP)));
      // It waits a moment on each one before jumping on.
      return { from: stops[n], to: stops[Math.min(last, n + 1)], k: n === last ? 0 : smooth((rel - n * BOMBS.HOP) / (BOMBS.HOP * 0.92)), left: last - n, landed: rel >= 0 };
    },
  };
}

// ------------------------------------------------------------------- final
export type WheelPart = "wait" | "open" | "load" | "close" | "whirl" | "turn" | "aim" | "result" | "party";
/** The finalists stand on a wheel that turns to bring one of them in front of
 * the cannon. It has six chambers; everybody knows how many are loaded and
 * nobody knows which. */
export interface Wheel {
  slots: number[];
  /** Angle between two finalists. */
  step: number;
  /** How far a slot is from the front (radians): 0 is right in front of the cannon. */
  angle: (slot: number, ms: number) => number;
  slotOf: (id: number) => number;
  /** What's going on, how far into it (0 to 1), and the shot it belongs to. */
  now: (ms: number) => { part: WheelPart; k: number; shot: ShotPlan | null };
  /** The six chambers so far in this round of shots: null while nobody has seen them. */
  chambers: (shot: ShotPlan, ms: number) => (boolean | null)[];
}
export function wheel(stage: ShowStage): Wheel {
  const { items, slots, celebAt } = roulettePlan(stage), step = (Math.PI * 2) / Math.max(1, slots.length), TURN = Math.PI * 2;
  const itemAt = (ms: number) => items.find((x) => ms < x.resultEnd) ?? items.at(-1) ?? null;
  const turned = (ms: number): number => { const it = itemAt(ms); if (!it) return 0; const p = part(ms, it.spinStart, it.spinEnd); return it.from + (it.to - it.from) * (it.first ? 1 - (1 - p) ** 3 : smooth(p)); };
  return {
    slots, step, slotOf: (id) => slots.indexOf(id),
    angle: (slot, ms) => { const a = (turned(ms) + slot * step) % TURN; return a > Math.PI ? a - TURN : a <= -Math.PI ? a + TURN : a; },
    now(ms) {
      const it = itemAt(ms), is = (p: WheelPart, from: number, to: number) => ({ part: p, k: part(ms, from, to), shot: it });
      if (ms >= celebAt || !it) return { part: "party", k: part(ms, celebAt, celebAt + ROULETTE.CELEB), shot: it };
      if (it.openAt >= 0 && ms < it.spinStart) return ms < it.openAt ? is("wait", 0, it.openAt) : ms < it.insAt ? is("open", it.openAt, it.insAt) : ms < it.closeAt ? is("load", it.insAt, it.closeAt) : ms < it.whirlAt ? is("close", it.closeAt, it.whirlAt) : is("whirl", it.whirlAt, it.spinStart);
      return ms < it.spinEnd ? is("turn", it.spinStart, it.spinEnd) : ms < it.fireAt ? is("aim", it.spinEnd, it.fireAt) : is("result", it.fireAt, it.resultEnd);
    },
    chambers: (shot, ms) => Array.from({ length: 6 }, (_, c) => { const s = items.find((x) => x.sh.cycle === shot.sh.cycle && x.sh.shot === c); return s && ms >= s.fireAt ? s.sh.hit : null; }),
  };
}

/** Ms since everybody can see who won: with the cannon, from its last shot;
 * in any other final, from its end. Negative until then. `over` is the Instant's. */
export function partyAt(stages: ShowStage[], over: number): number {
  const last = stages.at(-1);
  if (last?.game !== "ROULETTE") return over;
  const p = roulettePlan(last);
  return over + p.ms - p.celebAt;
}
