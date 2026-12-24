// The confetti cannon of the final. A drum of six chambers behind the barrel:
// it swings open, the charges go in for all to see, it closes and whirls so
// nobody knows where they ended up. Then, shot by shot, it turns one chamber
// on: a click and a puff of smoke, or a bang of confetti. Six lamps on the drum
// remember how each chamber went.
import { Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, BoxGeometry, Vector3, type ShaderMaterial } from "three";
import { at, inOut, lerp, outBack, outCubic, ramp, rgb, sat, solid, Weld, type Shared } from "../../hall/scene/kit";
import type { Glows } from "../../hall/scene/sprites";
import { ROULETTE } from "../timeline";
import type { Now } from "./clock";
import { CONFETTI, SMOKE, SPARKS, type Fx } from "./fx";
import type { Play } from "./plays";

const AXLE = 0.98, DRUM_Z = -0.42, SOCKET = 0.27, TILT = -0.2, STEP = Math.PI / 3;
const AMBER = rgb("#ffb020"), BANG = rgb("#ff2d6f"), BLANK = rgb("#8fb6ff"), WHITE = new Color(1, 1, 1), GOLD = rgb("#ffd76a");
/** Where the cannon stands for a wheel of radius R, and what it aims at: whoever stops at the front. */
export const cannonAt = (R: number, out: Vector3): Vector3 => out.set(1.9, 0, R + 2.05);

export class Cannon {
  readonly group = new Group();
  /** The mouth of the barrel on this frame. */
  readonly mouth = new Vector3();
  private gun = new Group(); private barrel: Mesh; private drum: Mesh; private charges: InstancedMesh; private carriage: Mesh; private paint: ShaderMaterial;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private c = new Color();

  constructor(shared: Shared) {
    this.paint = solid(shared);
    const GREEN = "#0a9e6e", GOLDC = "#f5b301", STEEL = "#26323c", CREAM = "#fff3d2";
    // The carriage: a low cart on small wheels, with two cheeks that hold the gun up where its drum can be seen.
    const car = new Weld().add(new BoxGeometry(0.95, 0.2, 1.5), at(0, 0.42, -0.25), "#7a4a21").add(new BoxGeometry(0.24, 0.14, 0.5), at(0, 0.25, -1.1, { rx: -0.5 }), "#5e3817").add(new CylinderGeometry(0.05, 0.05, 1.4, 8), at(0, 0.3, 0.2, { rz: Math.PI / 2 }), STEEL);
    for (const side of [-1, 1]) {
      car.add(new BoxGeometry(0.1, 0.62, 0.34), at(side * 0.45, 0.8, 0.05), GOLDC).add(new TorusGeometry(0.24, 0.07, 6, 20), at(side * 0.66, 0.31, 0.2, { ry: Math.PI / 2 }), GOLDC).add(new CylinderGeometry(0.08, 0.08, 0.14, 10), at(side * 0.66, 0.31, 0.2, { rz: Math.PI / 2 }), CREAM);
      for (let k = 0; k < 3; k++) car.add(new BoxGeometry(0.05, 0.46, 0.05), at(side * 0.66, 0.31, 0.2, { rx: (k / 3) * Math.PI }), CREAM);
    }
    this.carriage = new Mesh(car.build(), this.paint);
    // The barrel points along +z: green, banded in gold, flaring at the mouth.
    const along = (g: CylinderGeometry, z: number, color: string, glow = 0) => bar.add(g, at(0, 0, z, { rx: Math.PI / 2 }), color, glow), bar = new Weld();
    along(new CylinderGeometry(0.3, 0.36, 1.6, 20), 0.75, GREEN); along(new CylinderGeometry(0.44, 0.3, 0.28, 20), 1.68, GOLDC); along(new CylinderGeometry(0.36, 0.36, 0.05, 20), 1.8, "#101418");
    for (const z of [0.15, 0.7, 1.2]) along(new CylinderGeometry(0.375 - z * 0.035, 0.375 - z * 0.035, 0.09, 20), z, GOLDC);
    this.barrel = new Mesh(bar.build(), this.paint);
    // The drum, seen from behind: six sockets around a gold hub.
    const dr = new Weld().add(new CylinderGeometry(0.5, 0.5, 0.4, 24), at(0, 0, 0, { rx: Math.PI / 2 }), STEEL).add(new TorusGeometry(0.5, 0.04, 6, 24), at(0, 0, -0.2), GOLDC).add(new CylinderGeometry(0.1, 0.1, 0.46, 10), at(0, 0, 0, { rx: Math.PI / 2 }), GOLDC);
    for (let k = 0; k < 6; k++) dr.add(new CylinderGeometry(0.105, 0.105, 0.05, 12), at(Math.sin(k * STEP) * SOCKET, Math.cos(k * STEP) * SOCKET, -0.2, { rx: Math.PI / 2 }), "#0b0f12");
    this.drum = new Mesh(dr.build(), this.paint);
    // A charge: a fat cartridge of confetti with a gold cap.
    const ch = new Weld().add(new CylinderGeometry(0.085, 0.085, 0.3, 10), at(0, 0, 0.08, { rx: Math.PI / 2 }), "#ff4fa3", 0.2).add(new CylinderGeometry(0.095, 0.095, 0.07, 10), at(0, 0, -0.1, { rx: Math.PI / 2 }), GOLDC, 0.3).add(new SphereGeometry(0.085, 8, 6), at(0, 0, 0.23), "#38c6f4", 0.2);
    this.charges = new InstancedMesh(ch.build(), this.paint, 6); this.charges.instanceMatrix.setUsage(DynamicDrawUsage);
    this.gun.position.y = AXLE; this.gun.rotation.x = TILT;
    this.gun.add(this.barrel, this.drum, this.charges); this.group.add(this.carriage, this.gun);
    this.group.visible = false;
    this.group.traverse((o) => { o.frustumCulled = false; });
  }

  /** `play`: the round on stage; `next`: the one coming, during the pause; `eye`: where the camera is. */
  update(now: Now, play: Play, next: Play | null, eye: Vector3, glows: Glows, fx: Fx): void {
    // No shots to fire (a raffle of one ticket): no cannon.
    const mine = play.wheel?.plan.items.length ? play : next?.wheel?.plan.items.length ? next : null;
    this.group.visible = !!mine && now.party < 600;
    if (!mine || !this.group.visible) return;
    const { w } = mine.wheel!, ms = mine === play ? now.at : -1, R = mine.R, size = Math.max(1, mine.size), calm = now.calm ? 0.3 : 1;
    // It rolls in while the floor changes, and bows out when somebody has won.
    const enter = mine === play ? 1 : outBack(sat((now.gap - 0.55) / 0.4), 1.2), leave = now.party > 0 ? 1 - ramp(100, 600, now.party) : 1;
    cannonAt(R, this.group.position); this.group.position.x += (1 - enter) * 7;
    this.group.rotation.y = Math.atan2(-this.group.position.x, R - this.group.position.z); this.group.scale.setScalar(size * 0.64 * leave);
    const st = w.now(Math.max(0, ms)), shot = st.shot, k = st.k, n = shot?.sh.shot ?? 0;
    // The drum: out to the side to be loaded, back in, a long whirl, then one chamber per shot.
    const open = st.part === "open" ? inOut(k) : st.part === "load" ? 1 : st.part === "close" ? 1 - inOut(k) : 0;
    let turn = n * STEP;
    if (st.part === "whirl") turn = (1 - outCubic(k)) * Math.PI * 9;
    else if (st.part === "turn" && n > 0) turn = (n - 1 + outBack(sat(k * 2.2), 2.5)) * STEP;
    else if (st.part === "wait" || open > 0) turn = 0;
    // To be loaded it comes out, up and towards the audience, bigger, its sockets facing the camera.
    this.drum.position.set(1.1 * open, 1.0 * open, DRUM_Z - 0.3 * open); this.drum.scale.setScalar(1 + 0.9 * open);
    this.drum.rotation.set(0, 0, -turn);
    if (open > 0) {
      this.gun.updateWorldMatrix(true, false);
      this.q.copy(this.drum.quaternion);
      this.drum.lookAt(this.p.copy(this.drum.position).applyMatrix4(this.gun.matrixWorld).multiplyScalar(2).sub(eye));
      this.drum.quaternion.slerp(this.q, 1 - open);
    }
    // The barrel: it trembles while it aims, kicks back on a bang, just nods on a click.
    const since = shot && ms >= shot.fireAt ? ms - shot.fireAt : -1, hit = !!shot?.sh.hit, aim = st.part === "aim" ? k : 0;
    const kick = since >= 0 ? Math.exp(-since / 130) * (hit ? 1 : 0.15) : 0;
    this.barrel.position.set(Math.sin(ms * 0.07) * 0.012 * aim * calm, Math.sin(ms * 0.09) * 0.012 * aim * calm, -0.42 * kick);
    this.barrel.scale.set(1 + 0.12 * kick, 1 + 0.12 * kick, 1 - 0.1 * kick);
    this.gun.rotation.x = TILT - 0.07 * aim - 0.16 * kick * (hit ? 1 : 0.3);
    this.group.updateMatrixWorld(true);

    // Charges fly in one by one, each into its socket, and stay in sight until the drum closes.
    let shown = 0;
    if (shot && shot.openAt >= 0 && ms >= shot.insAt && ms < shot.whirlAt) {
      for (let i = 0; i < shot.sh.bullets; i++) {
        const f = sat((ms - shot.insAt - i * ROULETTE.INS_EACH) / (ROULETTE.INS_EACH * 0.9));
        if (f <= 0) continue;
        const e = inOut(f), sx = Math.sin(i * STEP) * SOCKET, sy = Math.cos(i * STEP) * SOCKET;
        // Worked out in the drum's own space, so they follow it as it swings shut.
        this.p.set(lerp(sx + 0.3, sx, e), lerp(sy + 0.9, sy, e) + Math.sin(e * Math.PI) * 0.3, lerp(-1.1, -0.16, e)).applyMatrix4(this.drum.matrix);
        this.m.compose(this.p, this.q.copy(this.drum.quaternion), this.s.setScalar(this.drum.scale.x)).toArray(this.charges.instanceMatrix.array, shown++ * 16);
      }
    }
    this.charges.count = shown; this.charges.visible = shown > 0; this.charges.instanceMatrix.needsUpdate = true;

    // The six lamps: amber while nobody knows, the one about to fire pulsing; then pink for a bang, pale blue for a blank.
    const fired = shot ? w.chambers(shot, ms) : null, lit = leave * enter;
    for (let c = 0; c < 6; c++) {
      this.p.set(Math.sin(c * STEP) * SOCKET, Math.cos(c * STEP) * SOCKET, -0.24).applyMatrix4(this.drum.matrixWorld);
      const state = fired?.[c] ?? null, me = shot && c === n && (st.part === "aim" || st.part === "turn");
      if (state === null) glows.add(this.p, size * (me ? 0.42 + 0.1 * Math.sin(ms * 0.03) : 0.3 + 0.2 * open), me ? WHITE : AMBER, lit * (me ? 0.9 : open > 0 || st.part === "whirl" ? 0.15 : 0.4));
      else glows.add(this.p, size * (state ? 0.5 : 0.3), state ? BANG : BLANK, lit * (state ? 1.1 : 0.55), state ? 0.5 : 0);
    }
    this.mouth.set(0, 0, 1.85).applyMatrix4(this.barrel.matrixWorld);
    if (since >= 0 && since < 2600) {
      // Out of the mouth, towards whoever stood in front: confetti and a flash, or a sad little cloud.
      const dir = this.p.set(0, 0, 1).transformDirection(this.barrel.matrixWorld), age = since / 1000;
      if (hit) {
        fx.add(CONFETTI, this.mouth.x, this.mouth.y, this.mouth.z, age, GOLD, 1.25, dir.x, dir.y + 0.35, dir.z, 0.3);
        fx.add(SPARKS, this.mouth.x, this.mouth.y, this.mouth.z, age, GOLD, 0.9, dir.x, dir.y, dir.z, 0.45);
        glows.add(this.mouth, size * 2.2, this.c.setRGB(1, 0.9, 0.6), Math.exp(-since / 100) * (now.calm ? 0.4 : 0.9), 0.8);
      } else fx.add(SMOKE, this.mouth.x, this.mouth.y, this.mouth.z, age, this.c.setRGB(0.8, 0.82, 0.85), 0.5, dir.x, dir.y + 0.6, dir.z, 0.5);
    }
  }
  dispose(): void { for (const o of [this.barrel, this.drum, this.charges, this.carriage]) o.geometry.dispose(); this.paint.dispose(); }
}
