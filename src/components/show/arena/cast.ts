// Who is where. For any instant of the show it works out, ticket by ticket,
// whether they're on stage (and doing what), flying to the stands or sitting in
// them, and hands that to the people's mesh. Nothing is remembered from one
// frame to the next: a jump in time lands on the same picture as watching.
import { Vector3 } from "three";
import type { ShowStage } from "../../../lib/fair/show";
import type { Faces } from "../../hall/scene/faces";
import { TAGS, shirtOf } from "../../hall/scene/faces";
import { hash, inOut, lerp, ramp, sat } from "../../hall/scene/kit";
import { crowdSize, SEATS, type Seat } from "../../hall/scene/seats";
import type { Participant } from "../shared";
import type { Timeline } from "../timeline";
import type { Spot } from "./blocking";
import type { Now } from "./clock";
import { PARTY, podiumOf, type Podium } from "./party";
import { FLYING, SEATED, TAGGED, WON, type People } from "./people";
import type { Hit, Play } from "./plays";

/** Ms from the hit to the seat. */
export const FLIGHT = 1250;
const MINE = "#10b981", a: Spot = { x: 0, z: 0 }, b: Spot = { x: 0, z: 0 }, pod: Podium = { x: 0, y: 0, z: 0, size: 1 }, v3 = new Vector3();
const lastHit = (hits: Hit[], ms: number): Hit | null => { let h: Hit | null = null; for (const x of hits) { if (x.t > ms) break; h = x; } return h; };

export class Cast {
  /** The ticket of each person drawn, and back (-1: one of the many that are only a dot). */
  readonly shown: number[] = []; readonly inst: Int32Array;
  /** When each ticket falls, in ms of show (Infinity: never), and in which round. */
  readonly fall: Float64Array; private fallStage: Int16Array;
  private seat: (Seat | null)[]; private seatSize: number; private order: number[];
  private rank = new Map<number, number>(); private owners = new Map<string, number[]>(); private tagged = new Set<number>(); private wonTags = false;
  /** Rows of the stands that will be used. */
  readonly rows: number;
  /** Of the visitor's tickets on this frame: the one in most danger (and how much), and the one in the air. -1: none. */
  hot = -1; heat = 0; flying = -1; mineLeft = 0;
  /** The tickets that are only dots, and where each is on this frame (x, z; far away once it's out). */
  readonly rest: number[] = []; readonly dots: Float32Array;

  constructor(private ps: Participant[], stages: ShowStage[], private winners: number[], private mine: ReadonlySet<number>, private tl: Timeline, private plays: Play[], private faces: Faces, people: People, capacity: number) {
    const n = ps.length, final = stages.at(-1)!;
    this.fall = new Float64Array(n).fill(Infinity); this.fallStage = new Int16Array(n); this.inst = new Int32Array(n).fill(-1);
    plays.forEach((p, s) => p.fallAt.forEach((t, id) => { this.fall[id] = tl.stages[s].start + t; this.fallStage[id] = s; }));
    this.order = Array.from({ length: n }, (_, i) => i).filter((i) => this.fall[i] < Infinity).sort((x, y) => this.fall[x] - this.fall[y]);
    winners.forEach((w, k) => this.rank.set(w, k));
    // Who gets a body when there are more tickets than fit: the visitor's, the finalists, and an even sample of the rest.
    const take = (i: number) => { if (this.inst[i] < 0 && this.shown.length < capacity) { this.inst[i] = this.shown.length; this.shown.push(i); } };
    [...mine].slice(0, capacity >> 2).forEach(take); final.aliveBefore.forEach(take);
    for (let i = 0, step = Math.max(1, n / capacity); i < n; i += step) take(Math.floor(i));
    for (let i = 0; i < n; i++) take(i);
    for (let i = 0; i < n; i++) if (this.inst[i] < 0) this.rest.push(i);
    this.dots = new Float32Array(this.rest.length * 2);
    // Seats in the order they fall: the stands fill from the best places out.
    this.seat = this.shown.map(() => null);
    let k = 0, top = 0;
    for (const id of this.order) { const j = this.inst[id]; if (j >= 0 && k < SEATS.length) { this.seat[j] = SEATS[k++]; top = Math.max(top, this.seat[j]!.row); } }
    this.rows = Math.max(3, top + 1); this.seatSize = crowdSize(k);
    ps.forEach((p, i) => { if (p.ownerId) this.owners.set(p.ownerId, [...(this.owners.get(p.ownerId) ?? []), i]); });
    // Names for everybody in a small raffle, for the finalists in a big one.
    (n <= TAGS ? this.shown : final.aliveBefore).slice(0, TAGS).forEach((id) => this.tagged.add(id));
    this.dress(people);
  }

  /** Paints everybody: face, shirt, number, name. Faces are shared by the tickets of one owner. */
  private dress(people: People): void {
    const cells = new Map<string, number>(), tags = [...this.tagged];
    this.shown.forEach((id, j) => {
      const p = this.ps[id], owner = p.ownerId ?? `t${id}`, me = this.mine.has(id);
      let cell = cells.get(owner);
      if (cell === undefined) { cell = cells.size % 324; cells.set(owner, cell); this.faces.set(cell, { nickname: p.nickname ?? "?", userId: owner, avatarUrl: p.avatarUrl }); }
      const tag = tags.indexOf(id);
      if (tag >= 0) this.faces.name(tag, p.nickname ?? "Anónimo", me ? "me" : "plain");
      people.cast(j, { face: cell, tag, me, lucky: !!p.suertudo, phase: (hash(`${owner}${id}`) % 1000) / 1000, label: String(p.number), shirt: me ? MINE : shirtOf(owner) });
    });
    people.ready();
  }
  setPlays(plays: Play[]): void { this.plays = plays; }
  /** Tickets still in play at that moment. */
  left(T: number): number { let lo = 0, hi = this.order.length; while (lo < hi) { const m = (lo + hi) >> 1; if (this.fall[this.order[m]] <= T) lo = m + 1; else hi = m; } return this.ps.length - lo; }
  /** The person who acts for an account: their ticket in play closest to the audience, or one in the stands. -1: none here. */
  actor(userId: string | null, T: number, people: People): number {
    let best = -1, z = -Infinity;
    for (const id of (userId && this.owners.get(userId)) || []) { const j = this.inst[id]; if (j < 0) continue; const zz = this.fall[id] > T ? 100 + people.feet(j, v3).z : people.feet(j, v3).z; if (zz > z) { z = zz; best = j; } }
    return best;
  }
  /** Where a ticket stands on stage at this instant, walking over to the next round's floor during the pause. Returns how fast it moves. */
  private where(id: number, now: Now, out: Spot): number {
    const p = this.plays[now.stage], next = now.gap > 0 ? this.plays[now.stage + 1] : null;
    p.at(id, now.at, out); p.at(id, now.at + 80, b);
    let speed = Math.hypot(b.x - out.x, b.z - out.z) / 0.08;
    if (next) {
      const k = inOut((now.gap - 0.14) / 0.72);
      next.at(id, 0, b);
      speed = lerp(speed, Math.hypot(b.x - out.x, b.z - out.z) * 1.9 * Math.sin(sat((now.gap - 0.14) / 0.72) * Math.PI), Math.sin(k * Math.PI));
      // Around the middle, not through it: straight lines would pile everybody up in the centre.
      const ra = Math.hypot(out.x, out.z), rb = Math.hypot(b.x, b.z), from = Math.atan2(out.x, out.z);
      if (ra > 0.3 && rb > 0.3) { const turn = ((Math.atan2(b.x, b.z) - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI, ang = from + turn * k, r = lerp(ra, rb, k); out.x = Math.sin(ang) * r; out.z = Math.cos(ang) * r; }
      else { out.x = lerp(out.x, b.x, k); out.z = lerp(out.z, b.z, k); }
    }
    return speed;
  }
  private sizeNow(now: Now): number { const p = this.plays[now.stage], next = now.gap > 0 ? this.plays[now.stage + 1] : null; return next ? lerp(p.size, next.size, inOut((now.gap - 0.14) / 0.72)) : p.size; }

  /** Places everybody for this instant. */
  frame(now: Now, people: People): void {
    const { T, amb } = now, play = this.plays[now.stage], ms = now.at, hit = lastHit(play.hits, ms), P = now.party, size = this.sizeNow(now), small = this.ps.length <= 24, finalOn = play.stage.isFinale || now.gap > 0.5 && now.stage === this.plays.length - 2;
    const wheel = play.wheel ? play.wheel.w.now(ms) : null;
    if (P > PARTY.walk !== this.wonTags) { this.wonTags = P > PARTY.walk; const tags = [...this.tagged]; for (const w of this.winners) { const k = tags.indexOf(w); if (k >= 0) this.faces.name(k, this.ps[w].nickname ?? "Anónimo", this.wonTags ? "won" : this.mine.has(w) ? "me" : "plain"); } }
    let mineLeft = 0;
    for (const id of this.mine) if (this.fall[id] > T) mineLeft++;
    this.mineLeft = mineLeft; this.hot = -1; this.heat = 0; this.flying = -1;
    const marker = mineLeft > 5 ? 1 : 2;
    for (let j = 0; j < this.shown.length; j++) {
      const id = this.shown[j], me = this.mine.has(id), ph = (id * 0.6180339) % 1, since = T - this.fall[id], seat = this.seat[j], tag = this.tagged.has(id) ? TAGGED : 0;
      if (since >= 0 && seat) {
        const big = this.seatSize * (me ? 1.15 : 1);
        if (since >= FLIGHT) {
          // In the stands: they flinch with every hit and jump with every fall.
          const land = since - FLIGHT, age = hit ? ms - hit.t - 90 - ph * 260 : -1, pop = hit && age > 0 && age < 620 ? Math.sin((age / 620) * Math.PI) * hit.power : 0;
          const bounce = land < 700 ? Math.exp(-land / 130) * Math.cos(land / 60) : 0;
          people.put(j, seat.x, seat.y + pop * 0.3 * big, seat.z, big, 0, 1 - 0.3 * bounce, pop, 0, 0, 0, 0, SEATED | (small ? tag : 0), 0, 0, me ? 1 : 0);
          continue;
        }
        // In the air: an arc from where they were hit to their seat, tumbling.
        const from = this.plays[this.fallStage[id]], k = since / FLIGHT, e = 1 - (1 - k) * (1 - k) * (1 - 0.35 * k);
        from.at(id, this.fall[id] - this.tl.stages[this.fallStage[id]].start, a);
        const far = Math.hypot(seat.x - a.x, seat.z - a.z), high = 2.6 + far * 0.16, turns = far > 9 ? 3 : 2;
        people.put(j, lerp(a.x, seat.x, e), lerp(0, seat.y, e) + high * 4 * e * (1 - e), lerp(a.z, seat.z, e), lerp(from.size, big, k), (id % 2 ? 1 : -1) * Math.PI * 2 * turns * k, 1 + 0.3 * (1 - ramp(0, 0.25, k)), 1, 0, 0, 0, 0, FLYING | (small ? tag : 0), 0.25 * (1 - k), 0, me ? marker : 0);
        if (me) this.flying = j;
        continue;
      }
      if (since >= 0) { people.put(j, 0, -50, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0); continue; }
      const speed = this.where(id, now, a), rank = P >= 0 ? this.rank.get(id) : undefined;
      let x = a.x, y = 0, z = a.z, s = size, tumble = 0, squash = 1, arms = 0, gait = sat(speed / 0.12), step = play.kind === "disc" && !now.gap ? (Math.max(0, ms) / 1000) * speed * (17 / Math.sqrt(size)) : (a.x + a.z * 0.7) * (17 / Math.sqrt(size)), flags = small || finalOn ? tag : 0, glow = 0;
      const danger = now.gap || P >= 0 ? 0 : play.danger(id, ms);
      if (play.kind === "wheel") gait = 0;
      if (T < 0) {
        // Warming up: jumping jacks, each at their own pace, and a crouch on each of the last three seconds.
        const beat = amb * (2.6 + ph) + ph * 9, tick = T > -3000 ? Math.exp(-((1000 - (-T % 1000)) % 1000) / 140) : 0;
        arms = 0.5 + 0.5 * Math.sin(beat * 2); y = Math.max(0, Math.sin(beat * 2)) * 0.13 * s * (now.calm ? 0.3 : 1); squash = 1 - 0.16 * tick;
      } else if (rank !== undefined) {
        // Won: over to the podium with a jump, then up there for good.
        const k = inOut((P - PARTY.walk) / (PARTY.landed - PARTY.walk)), beat = Math.abs(Math.sin(amb * 3.2 + rank));
        podiumOf(rank, this.winners.length, pod);
        x = lerp(a.x, pod.x, k); z = lerp(a.z, pod.z, k); s = lerp(size, pod.size, k); y = pod.y * k + Math.sin(k * Math.PI) * 1.5 + (k >= 1 ? beat * 0.12 * s * (now.calm ? 0.3 : 1) : 0);
        arms = Math.max(ramp(0, 300, P), 0); squash = 1 + 0.12 * Math.sin(k * Math.PI) - (P > PARTY.landed && P < PARTY.landed + 500 ? 0.25 * Math.exp(-(P - PARTY.landed) / 110) * Math.cos((P - PARTY.landed) / 50) : 0);
        gait = 0; glow = 0.2 * k; flags = (this.tagged.has(id) ? TAGGED : 0) | (P > PARTY.walk ? WON : 0);
      } else if (hit) {
        // A hit nearby: duck as the wave passes, then cheer for being still here.
        const age = ms - hit.t - Math.hypot(a.x - hit.x, a.z - hit.z) * 45, duck = age > 0 && age < 320 ? Math.sin((age / 320) * Math.PI) : 0, cheer = ramp(380, 520, age) * (1 - ramp(1250, 1800, age)) * hit.power;
        squash = 1 - 0.36 * duck * hit.power; arms = cheer; y = Math.abs(Math.sin(age * 0.0105)) * 0.24 * s * cheer; gait *= 1 - duck;
      }
      if (wheel?.shot && wheel.shot.sh.aimed === id && P < 0) {
        // In front of the cannon: cower while it aims; if it only clicks, a little dance.
        if (wheel.part === "aim") { squash = 1 - 0.14 * wheel.k; s *= 1 + 0.1 * wheel.k; }
        if (wheel.part === "result") s *= 1 + 0.1 * (1 - wheel.k);
        if (wheel.part === "result" && !wheel.shot.sh.hit) { arms = 1; y = Math.abs(Math.sin(wheel.k * Math.PI * 3)) * 0.32 * s; tumble = Math.sin(wheel.k * Math.PI * 4) * 0.22; }
      }
      if (me && danger > this.heat) { this.heat = danger; this.hot = j; }
      people.put(j, x, y, z, s, tumble, squash, arms, step, gait, danger, danger, flags, glow, danger > 0.3 ? 1 : 0, me ? marker : 0);
    }
    // The rest of a huge raffle: a dot on the floor each, while they're in.
    for (let k = 0; k < this.rest.length; k++) { const id = this.rest[k], on = P < 0 && this.fall[id] > T; if (on) this.where(id, now, a); this.dots[k * 2] = on ? a.x : 1e6; this.dots[k * 2 + 1] = a.z; }
  }
}
