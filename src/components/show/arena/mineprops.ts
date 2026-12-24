// The three things that land on the minefield: the cross bomb that hops from
// head to head until it finds its place, the piñata that bursts into sweets,
// and the hot potato that nobody wants to be holding.
import { Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Object3D, type ShaderMaterial } from "three";
import { at, lerp, ramp, rgb, sat, solid, Weld, type Shared } from "../../hall/scene/kit";
import type { Countdown, Glows } from "../../hall/scene/sprites";
import { BOMBS } from "../timeline";
import type { Spot } from "./blocking";
import type { Now } from "./clock";
import { HEAD_Y } from "./people";
import type { Play } from "./plays";

const SWEETS = 8, SPARK = rgb("#ffd76a"), RED = rgb("#ff3b1f"), a: Spot = { x: 0, z: 0 }, b: Spot = { x: 0, z: 0 };
const PARTY = ["#ff4fa3", "#ffd23f", "#38c6f4", "#7c5cff", "#2ff0a8", "#ff7a1a", "#ffffff"];

function fuse(w: Weld, y: number): Weld { return w.add(new CylinderGeometry(0.11, 0.13, 0.12, 10), at(0, y, 0), "#aab4bd").add(new CylinderGeometry(0.025, 0.025, 0.26, 5), at(0.05, y + 0.17, 0, { rz: -0.4 }), "#e8d9b0"); }

export class MineProps {
  readonly group = new Group();
  /** What is about to go off on this frame, for the lights: where, and how close (0 to 1; -1: nothing). */
  readonly hot = new Vector3(); heat = -1;
  private bomb: Mesh; private pinata: Mesh; private potato: Mesh; private sweets: InstancedMesh; private paint: ShaderMaterial;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private c = new Color();

  constructor(shared: Shared) {
    this.paint = solid(shared);
    // The cross bomb: black, round, with the cross it draws painted around it.
    const bomb = fuse(new Weld().add(new SphereGeometry(0.42, 18, 12), null, "#1b2026").add(new SphereGeometry(0.1, 8, 6), at(-0.17, 0.22, 0.3), "#9aa7b3", 0.4), 0.44);
    bomb.add(new TorusGeometry(0.425, 0.035, 5, 24), null, "#ff3b1f", 0.6).add(new TorusGeometry(0.425, 0.035, 5, 24), at(0, 0, 0, { ry: Math.PI / 2 }), "#ff3b1f", 0.6);
    // The piñata: a ball with seven paper cones, a ribbon at the tip of each.
    const pin = new Weld().add(new SphereGeometry(0.34, 14, 10), null, "#ff4fa3");
    for (let k = 0; k < 7; k++) {
      const up = k === 6, ang = (k / 6) * Math.PI * 2, rz = up ? 0 : -Math.PI / 2 + (k % 2 ? 0.35 : -0.25), m = at(0, 0, 0, { ry: ang, rz });
      pin.add(new ConeGeometry(0.2, 0.62, 10), m.clone().multiply(at(0, 0.52, 0)), PARTY[(k + 1) % 6]).add(new ConeGeometry(0.205, 0.2, 10, 1, true), m.clone().multiply(at(0, 0.36, 0)), "#ffffff").add(new SphereGeometry(0.06, 6, 5), m.clone().multiply(at(0, 0.86, 0)), "#ffd23f", 0.5);
    }
    // The hot potato: lumpy, with eyes, and a fuse of its own.
    const pot = fuse(new Weld().add(new SphereGeometry(0.34, 12, 9), at(0, 0, 0, { s: [1.25, 0.86, 0.95] }), "#c08a4e").add(new SphereGeometry(0.2, 8, 6), at(0.26, 0.06, 0.05), "#b57f45").add(new SphereGeometry(0.17, 8, 6), at(-0.3, -0.03, 0.04), "#c9935a"), 0.28);
    for (const [x, y, z] of [[0.12, 0.1, 0.3], [-0.16, 0.02, 0.3], [0.3, -0.08, 0.2], [-0.02, -0.14, 0.3]]) pot.add(new SphereGeometry(0.035, 5, 4), at(x, y, z), "#6b4423");
    const sweet = new Weld().add(new SphereGeometry(0.13, 10, 8), at(0, 0, 0, { s: [1.25, 1, 1] }), "#ff4fa3", 0.3).add(new TorusGeometry(0.1, 0.035, 5, 12), at(0, 0, 0, { ry: Math.PI / 2 }), "#ffffff", 0.3);
    for (const side of [-1, 1]) sweet.add(new ConeGeometry(0.1, 0.16, 6), at(side * 0.23, 0, 0, { rz: side * Math.PI / 2 }), "#ffd23f", 0.3);
    this.bomb = new Mesh(bomb.build(), this.paint); this.pinata = new Mesh(pin.build(), this.paint); this.potato = new Mesh(pot.build(), this.paint);
    this.sweets = new InstancedMesh(sweet.build(), this.paint, SWEETS); this.sweets.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const o of [this.bomb, this.pinata, this.potato, this.sweets] as Object3D[]) { o.visible = false; o.frustumCulled = false; this.group.add(o); }
  }

  update(now: Now, play: Play, glows: Glows, count: Countdown): void {
    const ms = now.at, on = !!play.mines && now.party < 0, calm = now.calm ? 0.3 : 1;
    this.bomb.visible = this.pinata.visible = this.potato.visible = this.sweets.visible = false; this.heat = -1;
    if (!on) return;
    const { m, plan } = play.mines!, cur = m.event(ms);
    if (!cur) return;
    const { ev, i } = cur, u = play.R, head = play.size * HEAD_Y, big = Math.max(0.75, play.size);
    if (ev.type === "cross" && ms < ev.detAt) {
      // It drops in while it's announced, hops from head to head, and sits down on one: 3, 2, 1.
      const c = m.cross(i, Math.max(ms, ev.annEnd)), drop = 1 - ramp(ev.t0 + 500, ev.annEnd, ms), counting = c.settled ? sat((ev.detAt - ms) / (BOMBS.COUNT_EACH * 3)) : 1;
      const into = ((ev.detAt - ms) % BOMBS.COUNT_EACH) / BOMBS.COUNT_EACH, beat = c.settled && counting < 1 ? Math.exp(-(1 - into) * 5) : 0, squash = c.settled ? 1 : 1 - 0.25 * Math.exp(-c.hop * 9) - 0.2 * Math.exp(-(1 - c.hop) * 9);
      this.bomb.visible = true;
      this.bomb.position.set(c.x * u, head + 0.4 * big + (c.settled ? 0 : Math.sin(c.hop * Math.PI) * 1.5 * u) + drop * drop * 9, c.z * u);
      this.bomb.scale.set(big * (1 + 0.18 * beat) / Math.sqrt(squash), big * (1 + 0.18 * beat) * squash, big * (1 + 0.18 * beat) / Math.sqrt(squash));
      this.bomb.rotation.set(0, now.amb * 0.9, c.settled ? Math.sin(ms * 0.03) * 0.05 * (1 - counting) * calm : Math.sin(c.hop * Math.PI * 2) * 0.3);
      this.spark(glows, this.bomb, 0.72 * big, now.amb, 0.5 + 0.5 * (1 - counting));
      // The countdown floats over it; each number hits like the lobby's.
      count.mesh.position.copy(this.bomb.position); count.mesh.position.y += 1.25 * big;
      if (counting < 1) count.update(((ev.detAt - ms) / BOMBS.COUNT_EACH) * 1000);
      this.hot.copy(this.bomb.position); this.heat = c.settled ? 1 - counting : 0;
    } else if (ev.type === "pine" && ms >= ev.annEnd - 300 && ms < ev.detAt + BOMBS.MINI_BASE + ev.victims.length * BOMBS.MINI_EACH) {
      play.at(ev.host, ms, a);
      if (ms < ev.detAt) {
        // Down onto somebody's head, a bounce, another smaller one, and then it starts to shake.
        const fall = sat((ms - ev.annEnd + 300) / (BOMBS.DROP + 300)), t = (ms - ev.annEnd - BOMBS.DROP) / BOMBS.BOUNCE, sit = sat((ms - ev.detAt + BOMBS.SIT) / BOMBS.SIT);
        const hop = t < 0 ? 0 : t < 0.62 ? Math.sin((t / 0.62) * Math.PI) * 1.1 : t < 1 ? Math.sin(((t - 0.62) / 0.38) * Math.PI) * 0.4 : 0, swell = 1 + 0.3 * sit * sit;
        this.pinata.visible = true;
        this.pinata.position.set(a.x + Math.sin(ms * 0.09) * 0.06 * sit * calm, head + 0.75 * big + (1 - fall * fall) * 9 + hop * big, a.z);
        this.pinata.scale.setScalar(big * swell); this.pinata.rotation.set(Math.sin(ms * 0.07) * 0.2 * sit * calm, ms * 0.002 + sit * sit * 3, Math.sin(ms * 0.11) * 0.25 * sit * calm);
        this.hot.copy(this.pinata.position); this.heat = sit;
      } else {
        // Burst: one sweet for each neighbour, in an arc, landing exactly when they fall.
        this.sweets.visible = true;
        ev.victims.slice(0, SWEETS).forEach((id, k) => {
          const end = ev.elimAt.get(id)!, f = sat((ms - ev.detAt) / (end - ev.detAt));
          play.at(id, ms, b);
          this.p.set(lerp(a.x, b.x, f), head * lerp(1.3, 0.6, f) + Math.sin(f * Math.PI) * 1.6, lerp(a.z, b.z, f));
          this.m.compose(this.p, this.q.setFromAxisAngle(this.s.set(0.3, 1, 0.5).normalize(), ms * 0.02 + k), this.s.setScalar(f < 1 ? big * 1.5 : 0)).toArray(this.sweets.instanceMatrix.array, k * 16);
        });
        this.sweets.count = Math.min(SWEETS, ev.victims.length); this.sweets.instanceMatrix.needsUpdate = true;
      }
    } else if (ev.type === "jump" && ms >= ev.annEnd && ms < ev.detAt) {
      // From head to head, a little rest on each; redder and quicker to tremble the fewer hops it has left.
      const h = m.hop(i, ms), entry = sat((ms - ev.annEnd) / BOMBS.ENTRY), urge = 1 / (1 + h.left);
      play.at(h.from, ms, a); play.at(h.to, ms, b);
      this.potato.visible = true;
      this.potato.position.set(lerp(a.x, b.x, h.k), head + 0.3 * big + Math.sin(h.k * Math.PI) * 1.25 * u + (1 - entry * entry) * 8, lerp(a.z, b.z, h.k));
      this.potato.scale.setScalar(big * (1 + 0.12 * Math.sin(ms * 0.03) * urge * calm)); this.potato.rotation.set(0, 0, h.k * Math.PI * 2 + Math.sin(ms * 0.06) * 0.2 * urge * calm);
      this.spark(glows, this.potato, 0.55 * big, now.amb, 0.5 + 0.5 * urge);
      glows.add(this.potato.position, big * 1.3, RED, 0.25 * urge + 0.2 * urge * Math.sin(ms * 0.02));
      this.hot.copy(this.potato.position); this.heat = urge * ramp(ev.annEnd, ev.detAt, ms);
    }
  }
  /** The lit end of a fuse: a flare that spits. */
  private spark(glows: Glows, on: Mesh, up: number, amb: number, k: number): void {
    this.p.copy(on.position); this.p.y += up; this.p.x += 0.1;
    glows.add(this.p, 0.5 + 0.25 * Math.sin(amb * 31), SPARK, 0.9 * k, 0.8); glows.add(this.p, 1.1, this.c.copy(RED), 0.3 * k);
  }
  dispose(): void { for (const o of [this.bomb, this.pinata, this.potato, this.sweets]) o.geometry.dispose(); this.paint.dispose(); }
}
