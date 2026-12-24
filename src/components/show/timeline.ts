// The choreography of a show, as data: when each stage starts, when each ticket
// falls and which sound goes with it. Pure functions of the published show, so
// every viewer sees the same thing at the same moment and a replay can jump to
// any point.
//
// The API uses the same durations (qori-api/src/lib/showTiming.ts) to know when
// a result stops being a spoiler. scripts/check-mirror.mjs compares both.

export type Sound =
  | "whoosh" | "alarm" | "lock" | "fall" | "boom" | "bigboom" | "pop" | "tick" | "thud" | "hop" | "clack" | "load"
  | "whirl" | "ratchet" | "cock" | "click" | "bang" | "chime" | "riser" | "zap" | "shatter" | "gallop" | "stop" | "ding";
export interface Cue { t: number; s: Sound; }

/** Pause between two stages, and per elimination in the older step-based games. */
export const GAP_MS = 2200;
export const STEP_MS = 1050;

// ------------------------------------------------------------------- rockets
export const ROCKETS = { LEAD: 1400, ROAM: 1700, LOCK: 900, METEOR: 420, POP_EACH: 90, GAPW: 500, TAIL: 900 };
export interface Wave { warnAt: number; lockAt: number; meteorAt: number; impactAt: number; victims: number[]; }
export interface RocketsPlan { waves: Wave[]; elims: { id: number; t: number }[]; ms: number; cues: Cue[]; }

function planRockets(stage: any): RocketsPlan {
  const K = ROCKETS, el: number[] = stage.eliminated ?? [];
  const raw: number[][] = (stage.data?.waves ?? (el.length ? [el] : [])).filter((w: number[]) => w.length);
  const waves: Wave[] = [], elims: RocketsPlan["elims"] = [], cues: Cue[] = [];
  let t = K.LEAD;
  for (const victims of raw) {
    const warnAt = t, lockAt = warnAt + K.ROAM, meteorAt = lockAt + K.LOCK, impactAt = meteorAt + K.METEOR;
    victims.forEach((id, i) => elims.push({ id, t: impactAt + i * K.POP_EACH }));
    waves.push({ warnAt, lockAt, meteorAt, impactAt, victims });
    cues.push({ t: warnAt, s: "whoosh" }, { t: lockAt, s: "lock" }, { t: meteorAt, s: "fall" }, { t: impactAt, s: "bigboom" });
    for (let i = 1; i < Math.min(victims.length, 9); i++) cues.push({ t: impactAt + i * K.POP_EACH, s: "pop" });
    t = impactAt + victims.length * K.POP_EACH + K.GAPW;
  }
  return { waves, elims, ms: t + K.TAIL, cues };
}

// --------------------------------------------------------------------- bombs
export const BOMBS = {
  ANN: 1500, SWEEP: 2000, COUNT_EACH: 560, CELL_MS: 62, CROSS_HOLD: 950,
  DROP: 620, BOUNCE: 760, SIT: 950, MINI_BASE: 260, MINI_EACH: 95, ENTRY: 560, HOP: 580, RELERP: 450,
};
export interface BombEvent {
  type: "cross" | "pine" | "jump"; host: number; target: number; victims: number[]; decoys: number[];
  t0: number; annEnd: number; detAt: number; reflowAt: number; tEnd: number;
  elimAt: Map<number, number>;
  /** Index of the grid layout this event plays on. */
  epoch: number;
}
export interface Epoch { t: number; ids: number[]; slot: Map<number, number>; rows: number; }
export interface BombsPlan { evs: BombEvent[]; epochs: Epoch[]; elimAt: Map<number, number>; ms: number; cols: number; gridOrder: number[]; cues: Cue[]; }

function planBombs(stage: any): BombsPlan {
  const K = BOMBS, cols: number = stage.data?.cols ?? 10;
  const gridOrder: number[] = stage.data?.gridOrder ?? stage.aliveBefore ?? [];
  const events: any[] = stage.data?.events ?? (stage.eliminated ?? []).map((v: number) => ({ type: "jump", victim: v, decoys: [] }));
  const evs: BombEvent[] = [], elimAll = new Map<number, number>(), cues: Cue[] = [];
  const epochOf = (t: number, ids: number[]): Epoch => ({ t, ids, slot: new Map(ids.map((id, i) => [id, i])), rows: Math.max(1, Math.ceil(ids.length / cols)) });
  const epochs = [epochOf(0, gridOrder.slice())];
  let t = 600, prev: string | null = null;
  events.forEach((ev, k) => {
    const victims: number[] = ev.victims ?? (ev.victim != null ? [ev.victim] : []), decoys: number[] = ev.decoys ?? [];
    const ep = epochs[epochs.length - 1], t0 = t, fresh = ev.type !== prev;
    prev = ev.type;
    const annEnd = t0 + (fresh ? K.ANN : 400), elimAt = new Map<number, number>();
    let detAt: number, reflowAt: number;
    if (fresh) cues.push({ t: t0, s: "whoosh" });
    if (ev.type === "cross") {
      detAt = annEnd + K.SWEEP + K.COUNT_EACH * 3;
      const ts = ep.slot.get(ev.target ?? victims[0]) ?? 0, tc = ts % cols, tr = Math.floor(ts / cols);
      let last = detAt;
      for (const id of victims) {
        const s = ep.slot.get(id) ?? 0, d = Math.abs((s % cols) - tc) + Math.abs(Math.floor(s / cols) - tr);
        const e = detAt + 130 + d * K.CELL_MS;
        elimAt.set(id, e); last = Math.max(last, e);
      }
      reflowAt = last + K.CROSS_HOLD;
      for (let i = 0; i < 3; i++) cues.push({ t: annEnd + K.SWEEP + i * K.COUNT_EACH, s: "tick" });
      cues.push({ t: annEnd + 200, s: "hop" }, { t: annEnd + 900, s: "hop" }, { t: detAt, s: "bigboom" });
    } else if (ev.type === "pine") {
      detAt = annEnd + K.DROP + K.BOUNCE + K.SIT;
      victims.forEach((id, i) => elimAt.set(id, detAt + K.MINI_BASE + i * K.MINI_EACH));
      reflowAt = detAt + K.MINI_BASE + Math.max(1, victims.length) * K.MINI_EACH + 800;
      cues.push({ t: annEnd, s: "fall" }, { t: annEnd + K.DROP, s: "thud" });
      for (let i = 0; i < 3; i++) cues.push({ t: detAt - K.SIT + i * 300, s: "tick" });
      cues.push({ t: detAt, s: "boom" }, ...victims.map((_, i) => ({ t: detAt + K.MINI_BASE + i * K.MINI_EACH, s: "pop" as const })));
    } else {
      detAt = annEnd + K.ENTRY + (decoys.length + 1) * K.HOP;
      victims.forEach((id) => elimAt.set(id, detAt));
      reflowAt = detAt + 900;
      for (let i = 0; i <= decoys.length; i++) cues.push({ t: annEnd + K.ENTRY + i * K.HOP, s: "hop" });
      cues.push({ t: detAt, s: "boom" });
    }
    elimAt.forEach((ms, id) => elimAll.set(id, ms));
    epochs.push(epochOf(reflowAt, ep.ids.filter((id) => !elimAt.has(id))));
    t = reflowAt + K.RELERP + 250;
    evs.push({ type: ev.type, host: ev.host ?? -1, target: ev.target ?? victims[0] ?? -1, victims, decoys, t0, annEnd, detAt, reflowAt, tEnd: t, elimAt, epoch: k });
  });
  return { evs, epochs, elimAt: elimAll, ms: t + 700, cols, gridOrder, cues };
}

// ------------------------------------------------------------------ roulette
export const ROULETTE = { OPEN: 440, INS_EACH: 280, CLOSE: 340, WHIRL: 1250, SPIN1: 2300, SPIN2: 420, AIM: 640, RESULT: 660, CELEB: 4600 };
export interface Shot { cycle: number; bullets: number; shot: number; aimedSlot: number; aimed: number; hit: boolean; }
export interface ShotPlan {
  sh: Shot;
  /** Loading, only on the first shot of a cycle (-1 otherwise). */
  openAt: number; insAt: number; closeAt: number; whirlAt: number;
  spinStart: number; spinEnd: number; first: boolean; from: number; to: number; fireAt: number; resultEnd: number;
}
export interface RoulettePlan { items: ShotPlan[]; slots: number[]; celebAt: number; elimAt: Map<number, number>; ms: number; cues: Cue[]; }

function planRoulette(stage: any): RoulettePlan {
  const K = ROULETTE, slots: number[] = stage.data?.slots ?? stage.aliveBefore ?? [];
  // Raffles drawn with the first algorithm only recorded who fell and in what
  // order, not the shots. Show each of them as a one-bullet cycle.
  const shots: Shot[] = stage.data?.shots ?? (stage.eliminated ?? []).map((id: number, i: number) => ({ cycle: i + 1, bullets: 1, shot: 0, aimedSlot: Math.max(0, slots.indexOf(id)), aimed: id, hit: true }));
  const STEP = (Math.PI * 2) / Math.max(1, slots.length), TURN = Math.PI * 2;
  const items: ShotPlan[] = [], elimAt = new Map<number, number>(), cues: Cue[] = [];
  let t = 400, R = 0, prevCycle = 0;
  for (const sh of shots) {
    let openAt = -1, insAt = -1, closeAt = -1, whirlAt = -1;
    if (sh.cycle !== prevCycle) {
      openAt = t; insAt = openAt + K.OPEN; closeAt = insAt + sh.bullets * K.INS_EACH; whirlAt = closeAt + K.CLOSE;
      t = whirlAt + K.WHIRL; prevCycle = sh.cycle;
      cues.push({ t: openAt, s: "clack" }, ...Array.from({ length: sh.bullets }, (_, i) => ({ t: insAt + (i + 0.9) * K.INS_EACH, s: "load" as const })), { t: closeAt + K.CLOSE - 40, s: "clack" }, { t: whirlAt, s: "whirl" });
    }
    const first = sh.shot === 0, spinStart = t, spinEnd = t + (first ? K.SPIN1 : K.SPIN2), from = R;
    let delta = ((R + sh.aimedSlot * STEP) % TURN + TURN) % TURN;
    if (!first && delta < 1e-6) delta = TURN; // it always visibly advances
    const to = R - delta - (first ? TURN * 4 : 0), fireAt = spinEnd + K.AIM, resultEnd = fireAt + K.RESULT;
    items.push({ sh, openAt, insAt, closeAt, whirlAt, spinStart, spinEnd, first, from, to, fireAt, resultEnd });
    cues.push({ t: spinStart, s: first ? "ratchet" : "tick" }, { t: spinEnd, s: "cock" }, { t: fireAt, s: sh.hit ? "bang" : "click" });
    if (sh.hit) elimAt.set(sh.aimedSlot, fireAt);
    R = to; t = resultEnd;
  }
  cues.push({ t, s: "chime" });
  return { items, slots, celebAt: t, elimAt, ms: t + K.CELEB, cues };
}

// ------------------------------------------------------------- one interface
const plans = new WeakMap<object, unknown>();
function memo<T>(make: (stage: any) => T): (stage: any) => T {
  return (stage) => { let p = plans.get(stage) as T | undefined; if (!p) { p = make(stage); plans.set(stage, p); } return p; };
}
export const rocketsPlan = memo(planRockets);
export const bombsPlan = memo(planBombs);
export const roulettePlan = memo(planRoulette);

const STEP_SOUND: Record<string, Sound> = { ELIMINATION: "zap", SQUID: "alarm", HORSE_RACE: "gallop", ICE_FLOOR: "shatter", MUSICAL_CHAIRS: "stop", DIGIT_REVEAL: "ding" };

export interface StagePlan { ms: number; elims: number[]; cues: Cue[]; }
/** Duration, falls (sorted) and sounds of any stage. */
export function stagePlan(stage: any): StagePlan {
  const asc = (xs: Iterable<number>) => [...xs].sort((a, b) => a - b);
  switch (stage.game) {
    case "ROCKETS": { const p = rocketsPlan(stage); return { ms: p.ms, elims: asc(p.elims.map((e) => e.t)), cues: p.cues }; }
    case "BOMBS": { const p = bombsPlan(stage); return { ms: p.ms, elims: asc(p.elimAt.values()), cues: p.cues }; }
    case "ROULETTE": { const p = roulettePlan(stage); return { ms: p.ms, elims: asc(p.elimAt.values()), cues: p.cues }; }
    default: {
      const elims = ((stage.eliminated ?? []) as number[]).map((_, i) => (i + 1) * STEP_MS);
      return { ms: elims.length * STEP_MS, elims, cues: elims.map((t) => ({ t, s: STEP_SOUND[stage.game] ?? "thud" })) };
    }
  }
}

export interface TimedStage extends StagePlan { start: number; }
export interface Timeline { stages: TimedStage[]; ms: number; }
export function timelineOf(stages: any[]): Timeline {
  let t = 0;
  const out = stages.map((s, i) => { const p = stagePlan(s), start = t; t += p.ms + (i < stages.length - 1 ? GAP_MS : 0); return { ...p, start }; });
  return { stages: out, ms: t };
}

export interface Position { stage: number; /** Time inside the stage. */ at: number; /** Tickets fallen in it so far. */ step: number; }
export function positionAt(tl: Timeline, ms: number): Position {
  let stage = 0;
  for (let i = 0; i < tl.stages.length; i++) if (ms >= tl.stages[i].start) stage = i;
  const s = tl.stages[stage], at = ms - (s?.start ?? 0);
  let lo = 0, hi = s?.elims.length ?? 0;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (s.elims[mid] <= at) lo = mid + 1; else hi = mid; }
  return { stage, at, step: lo };
}
