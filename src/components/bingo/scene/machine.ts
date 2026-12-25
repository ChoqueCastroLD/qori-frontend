// The hero: a toon gumball machine full of bingo balls. The balls inside are the
// ones that haven't come out; they pile up, and air makes them jump. The one
// that comes out flies to the camera, shows its letter, turns to show its
// number and rolls onto the rail in front, all as a function of the clock.
import { CircleGeometry, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, AdditiveBlending, BackSide, BoxGeometry, type CanvasTexture, type IUniform, type ShaderMaterial } from "three";
import { REVEAL } from "../clock";
import { ballMaterial, ballSheet } from "./balls";
import { at, canvasTexture, inOut, lerp, LIGHT, outBack, outCubic, ramp, rng, sat, shader, solid, Weld, type Shared } from "../../hall/scene/kit";
import type { Now } from "./now";
import type { Fonts } from "../../hall/scene/text";

const CX = 0, CY = 3.3, GLOBE = 1.32, BR = 0.19, WALL = GLOBE - 0.04 - BR;
/** Where the ball leaves the machine. */
export const OUTLET = new Vector3(0, 5.0, 0);
const RAIL = { radius: 2.7, y: 0.84, r: 0.34, slots: 6, step: (15 * Math.PI) / 180 };
/** Where the balls on the rail look: at the usual place of the camera. */
const AUDIENCE = new Vector3(0, 5, 14);
/** The flight beat follows the sound: air and rattle while the ball is sucked up through the pile (CLIMB),
 * then the pop as it leaves the machine, at 80% of the beat, and a short dash to the camera. */
const CLIMB = 1000;
export const POP = 1080;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

/** What the reveal needs from the camera: where it holds the ball up, and how. */
export interface Lens { quaternion: Quaternion; anchor: Vector3; anchorR: number; }

const GLASS_V = /* glsl */ `varying vec3 vN; varying vec3 vW; varying vec3 vO;
void main() { vO = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
/** The front of the globe: a rim, a window's reflection and a small glint. */
const GLASS_F = /* glsl */ `${LIGHT} varying vec3 vN; varying vec3 vW; varying vec3 vO;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float f = pow(1.0 - max(dot(n, v), 0.0), 2.6);
  vec3 h = normalize(KEY + v);
  float win = smoothstep(0.93, 0.95, dot(n, normalize(vec3(-0.45, 0.55, 0.7)))) * 0.2 + smoothstep(0.988, 0.994, dot(n, h)) * 0.8;
  float k = 0.45 + 0.55 * min(1.0, dot(uHall, vec3(0.34)));
  vec3 c = (vec3(0.75, 1.0, 0.92) * f * 0.5 + win) * k + uTint.rgb * uTint.a * f * 0.9;
  gl_FragColor = vec4(c, 1.0);
}`;
/** The back of the globe: darkens what is behind so the balls read, and shows the air when it blows. */
const BACK_F = /* glsl */ `${LIGHT} uniform float uAir; varying vec3 vN; varying vec3 vW; varying vec3 vO;
void main() {
  float streak = smoothstep(0.75, 1.0, sin(atan(vO.x, vO.z) * 9.0 + vO.y * 3.0) * sin(vO.y * 7.0 - uTime * 16.0)) * uAir;
  gl_FragColor = vec4(mix(vec3(0.02, 0.09, 0.075), vec3(0.6, 1.0, 0.9), streak * 0.5) * (0.6 + 0.4 * min(1.0, dot(uHall, vec3(0.34)))), 0.62);
}`;

/** The qori clover on its cream badge. */
function badge(): CanvasTexture {
  const { c, tex } = canvasTexture(256, 256);
  c.fillStyle = "#fff6dc"; c.fillRect(0, 0, 256, 256);
  c.translate(128, 128);
  c.strokeStyle = "#0a7f5a"; c.lineWidth = 9; c.lineCap = "round";
  c.beginPath(); c.moveTo(4, 8); c.quadraticCurveTo(22, 58, 52, 78); c.stroke();
  for (let i = 0; i < 4; i++) {
    c.save(); c.rotate((i * Math.PI) / 2 + Math.PI / 4);
    // A heart, point at the centre.
    c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(-58, -34, -42, -92, 0, -62); c.bezierCurveTo(42, -92, 58, -34, 0, -4); c.closePath();
    c.fillStyle = "#10b981"; c.fill();
    c.beginPath(); c.moveTo(0, -12); c.lineTo(0, -54); c.strokeStyle = "#0a7f5a"; c.lineWidth = 4; c.stroke();
    c.restore();
  }
  return tex;
}

export class Machine {
  readonly group = new Group();
  /** The ball being revealed: where it is, how big, and how hard the light hits it (fx and the sign read it). */
  readonly hero = { pos: new Vector3(), r: 0, on: false };
  /** How hard the air blows, 0 to 1. */
  air = 0;
  private body = new Group();
  private lid: Mesh; private balls: InstancedMesh; private heroMesh: Mesh<SphereGeometry, ReturnType<typeof ballMaterial>>;
  private back: IUniform<number> = { value: 0 };
  private mats: ShaderMaterial[] = []; private sheet: CanvasTexture; private badgeTex: CanvasTexture;
  // The pile: positions, speeds and turns of the 75 balls.
  private p = new Float32Array(75 * 3); private v = new Float32Array(75 * 3); private q = new Float32Array(75 * 4);
  private inside = new Uint8Array(75).fill(1); private outAt = new Int16Array(76).fill(-1);
  private seenN = -1; private seenLast = -1;
  /** Where the ball being drawn was in the pile when it was called. */
  private from = new Vector3(CX, CY - 0.5, 0);
  private rand = rng(75);
  private m = new Matrix4(); private pos = new Vector3(); private quat = new Quaternion(); private quat2 = new Quaternion(); private scl = new Vector3(); private a = new Vector3(); private b = new Vector3(); private c = new Vector3();

  constructor(shared: Shared, fonts: Fonts) {
    const paint = solid(shared); this.mats.push(paint);
    const lathe = (pts: number[][], seg = 40) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);
    const GREEN = "#12b07c", DARK = "#0a7f5a", GOLD = "#f5b301", CREAM = "#fff3d2";
    const w = new Weld()
      .add(lathe([[0, 0], [1.46, 0], [1.52, 0.06], [1.52, 0.2], [1.4, 0.34], [1.24, 0.4], [0, 0.4]]), null, DARK)
      .add(lathe([[1.22, 0.38], [1.2, 0.7], [1.13, 1.2], [1.04, 1.62], [0.98, 1.9]]), null, GREEN)
      .add(lathe([[0.98, 1.88], [1.14, 1.93], [1.19, 2.06], [1.13, 2.2], [0.94, 2.28], [0.8, 2.24]]), null, GOLD)
      .add(lathe([[0.62, 4.42], [0.6, 4.56], [0.46, 4.74], [0.34, 4.82], [0.34, 4.98], [0.27, 4.98], [0.27, 4.6]]), null, GOLD)
      // The chute at the foot, with a gold frame.
      .add(new BoxGeometry(0.72, 0.5, 0.12), at(0, 0.72, 1.19, { rx: -0.16 }), GOLD)
      .add(new BoxGeometry(0.54, 0.34, 0.14), at(0, 0.72, 1.2, { rx: -0.16 }), "#06231b")
      .add(new TorusGeometry(0.46, 0.05, 8, 32), at(0, 1.42, 1.1, { rx: -0.16 }), GOLD);
    this.body.add(new Mesh(w.build(), paint));
    this.badgeTex = badge();
    const badgeMat = shader(shared, /* glsl */ `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      /* glsl */ `${LIGHT} uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW; void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb * (0.35 + 0.65 * hallLight(vW)), 1.0); }`, { uMap: { value: this.badgeTex } });
    this.mats.push(badgeMat);
    const disc = new Mesh(new CircleGeometry(0.44, 40), badgeMat);
    disc.position.set(0, 1.42, 1.11); disc.rotation.x = -0.16;
    this.body.add(disc);

    this.lid = new Mesh(new Weld().add(new CylinderGeometry(0.4, 0.36, 0.1, 24), at(0, 0.05, 0), GOLD).add(new SphereGeometry(0.15, 16, 10), at(0, 0.2, 0), CREAM).build(), paint);
    this.lid.position.copy(OUTLET);
    this.body.add(this.lid);

    this.sheet = ballSheet(fonts);
    const inner = ballMaterial(shared, this.sheet, false); this.mats.push(inner);
    this.balls = new InstancedMesh(new SphereGeometry(1, 14, 10), inner, 75);
    this.balls.geometry.setAttribute("aBall", new InstancedBufferAttribute(Float32Array.from({ length: 75 }, (_, i) => i + 1), 1));
    this.balls.instanceMatrix.setUsage(DynamicDrawUsage); this.balls.frustumCulled = false;
    const hero = ballMaterial(shared, this.sheet, true); this.mats.push(hero);
    this.heroMesh = new Mesh(new SphereGeometry(1, 40, 28), hero);
    this.heroMesh.frustumCulled = false; this.heroMesh.visible = false;

    const globe = new SphereGeometry(GLOBE, 40, 28);
    const backMat = shader(shared, GLASS_V, BACK_F, { uAir: this.back }, { side: BackSide, transparent: true, depthWrite: false });
    const glassMat = shader(shared, GLASS_V, GLASS_F, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending });
    this.mats.push(backMat, glassMat);
    const back = new Mesh(globe, backMat), glass = new Mesh(globe, glassMat);
    back.position.set(CX, CY, 0); glass.position.set(CX, CY, 0); back.renderOrder = 1; glass.renderOrder = 3;
    this.body.add(back, glass);

    // The rail where the last balls rest: two gold tubes on little posts.
    const arc = RAIL.step * (RAIL.slots + 0.4), rail = new Weld();
    for (const dr of [-0.17, 0.17]) rail.add(new TorusGeometry(RAIL.radius + dr, 0.04, 6, 40, arc), at(0, RAIL.y - RAIL.r + 0.02, 0, { rx: -Math.PI / 2, rz: -Math.PI / 2 - arc / 2 }), "#f5b301");
    for (let k = 0; k <= 3; k++) { const a = -arc / 2 + (arc * k) / 3; rail.add(new CylinderGeometry(0.05, 0.07, RAIL.y - RAIL.r, 8), at(Math.sin(a) * RAIL.radius, (RAIL.y - RAIL.r) / 2, Math.cos(a) * RAIL.radius), "#c98f00"); }
    for (const s of [-1, 1]) rail.add(new SphereGeometry(0.11, 10, 8), at(Math.sin((s * arc) / 2) * RAIL.radius, RAIL.y - RAIL.r + 0.03, Math.cos((s * arc) / 2) * RAIL.radius), "#fff3d2", 0.5);
    this.group.add(this.body, new Mesh(rail.build(), paint), this.balls, this.heroMesh);

    // A pile to start with: dropped in and left to settle.
    for (let i = 0; i < 75; i++) this.drop(i, true);
    for (let k = 0; k < 140; k++) this.step(1 / 60, 0, 0);
  }

  private drop(i: number, anywhere: boolean): void {
    const r = this.rand, k = i * 3;
    this.p[k] = CX + (r() - 0.5) * 1.5; this.p[k + 1] = CY + (anywhere ? (r() - 0.5) * 1.4 : 0.5 + r() * 0.3); this.p[k + 2] = (r() - 0.5) * 1.5;
    this.v[k] = this.v[k + 1] = this.v[k + 2] = 0;
    this.quat.setFromAxisAngle(this.a.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * 6.28);
    this.q[i * 4] = this.quat.x; this.q[i * 4 + 1] = this.quat.y; this.q[i * 4 + 2] = this.quat.z; this.q[i * 4 + 3] = this.quat.w;
  }

  /** Cheap physics: gravity, a column of air up the middle, balls and glass pushing back. */
  private step(h: number, air: number, t: number): void {
    const { p, v, inside } = this, r = this.rand, D = BR * 2, D2 = D * D;
    for (let i = 0; i < 75; i++) {
      if (!inside[i]) continue;
      const k = i * 3, x = p[k] - CX, z = p[k + 2], y = p[k + 1] - CY;
      let ax = 0, ay = -15, az = 0;
      if (air > 0) {
        const col = Math.exp(-(x * x + z * z) / 0.4), low = y < 0.55 ? 1 : 0;
        ay += air * (34 + 8 * Math.sin(t * 9 + i)) * col * low;
        ax += air * (-z * 7 - x * 3 * low + (r() - 0.5) * 16); az += air * (x * 7 - z * 3 * low + (r() - 0.5) * 16);
        ay += air * (r() - 0.3) * 10;
      }
      v[k] += ax * h; v[k + 1] += ay * h; v[k + 2] += az * h;
      const drag = 1 - 0.6 * h; v[k] *= drag; v[k + 1] *= drag; v[k + 2] *= drag;
      p[k] += v[k] * h; p[k + 1] += v[k + 1] * h; p[k + 2] += v[k + 2] * h;
    }
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < 75; i++) {
        if (!inside[i]) continue;
        const k = i * 3;
        for (let j = i + 1; j < 75; j++) {
          if (!inside[j]) continue;
          const l = j * 3, dx = p[l] - p[k], dy = p[l + 1] - p[k + 1], dz = p[l + 2] - p[k + 2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= D2 || d2 < 1e-8) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, push = (D - d) * 0.5;
          p[k] -= nx * push; p[k + 1] -= ny * push; p[k + 2] -= nz * push; p[l] += nx * push; p[l + 1] += ny * push; p[l + 2] += nz * push;
          const vn = (v[l] - v[k]) * nx + (v[l + 1] - v[k + 1]) * ny + (v[l + 2] - v[k + 2]) * nz;
          if (vn < 0) { const imp = -0.62 * vn; v[k] -= nx * imp; v[k + 1] -= ny * imp; v[k + 2] -= nz * imp; v[l] += nx * imp; v[l + 1] += ny * imp; v[l + 2] += nz * imp; }
        }
        const x = p[k] - CX, y = p[k + 1] - CY, z = p[k + 2], d = Math.sqrt(x * x + y * y + z * z);
        if (d > WALL) {
          const nx = x / d, ny = y / d, nz = z / d;
          p[k] = CX + nx * WALL; p[k + 1] = CY + ny * WALL; p[k + 2] = nz * WALL;
          const vn = v[k] * nx + v[k + 1] * ny + v[k + 2] * nz;
          if (vn > 0) { v[k] -= 1.4 * vn * nx; v[k + 1] -= 1.4 * vn * ny; v[k + 2] -= 1.4 * vn * nz; }
          v[k] *= 0.97; v[k + 1] *= 0.97; v[k + 2] *= 0.97;
        }
      }
    }
    // Rolling, and rest: a pile that is left alone goes still.
    for (let i = 0; i < 75; i++) {
      if (!inside[i]) continue;
      const k = i * 3, s2 = v[k] * v[k] + v[k + 1] * v[k + 1] + v[k + 2] * v[k + 2];
      if (s2 < 0.012 && air === 0) { v[k] *= 0.8; v[k + 1] *= 0.8; v[k + 2] *= 0.8; continue; }
      const s = Math.sqrt(s2), m = i * 4;
      this.quat2.setFromAxisAngle(this.a.set(v[k + 2], 0.001, -v[k]).normalize(), Math.min(0.5, (s * h) / BR) * 0.7);
      this.quat.set(this.q[m], this.q[m + 1], this.q[m + 2], this.q[m + 3]).premultiply(this.quat2);
      this.q[m] = this.quat.x; this.q[m + 1] = this.quat.y; this.q[m + 2] = this.quat.z; this.q[m + 3] = this.quat.w;
    }
  }

  /** Place `k` on the rail (0 is the newest; it can be a fraction while they shift). */
  slot(k: number, pos: Vector3, quat: Quaternion | null): void {
    const a = RAIL.step * ((RAIL.slots - 1) / 2 - k);
    pos.set(Math.sin(a) * RAIL.radius, RAIL.y, Math.cos(a) * RAIL.radius);
    // The number looks at the audience; a full turn of rolling per place keeps it upright at rest.
    if (quat) quat.setFromRotationMatrix(this.m.lookAt(pos, AUDIENCE, Y)).multiply(this.quat2.setFromAxisAngle(Z, k * Math.PI * 2));
  }

  update(now: Now, lens: Lens): void {
    const { n, balls, t } = now, last = n ? balls[n - 1] : 0, revealing = t < REVEAL.end;
    // Who is out: only worked out again when the list changes.
    if (n !== this.seenN || last !== this.seenLast) {
      const was = this.outAt.slice();
      this.outAt.fill(-1);
      for (let i = 0; i < n; i++) this.outAt[balls[i]] = i;
      for (let b = 1; b <= 75; b++) {
        const out = this.outAt[b] >= 0;
        if (out && was[b] < 0 && b === last && now.fresh) this.from.set(this.p[(b - 1) * 3], this.p[(b - 1) * 3 + 1], this.p[(b - 1) * 3 + 2]);
        else if (out && was[b] < 0 && b === last) this.from.set(CX, CY - 0.45, 0);
        if (!out && !this.inside[b - 1] && this.seenN >= 0) this.drop(b - 1, false);
        this.inside[b - 1] = out ? 0 : 1;
      }
      this.seenN = n; this.seenLast = last;
    }

    // The air: before a draw, while the ball climbs, a lazy puff now and then, and a dance at the party.
    const due = now.stage === "playing" && !now.over && Number.isFinite(now.left) ? ramp(1700, 500, now.left) : 0;
    const blow = revealing ? 1 - ramp(POP, POP + 350, t) : 0, puff = Math.max(0, Math.sin(now.amb * 0.7)) ** 24 * 0.5, dance = now.party > 1700 ? 0.42 + 0.2 * Math.sin(now.amb * 1.3) : 0;
    this.air = Math.max(due, blow, now.calm ? 0 : puff, now.calm ? 0 : dance);
    this.back.value = this.air;
    const h = Math.min(now.dt, 1 / 30) / 2;
    if (h > 0) for (let s = 0; s < 2; s++) this.step(h, this.air, now.amb);

    // The machine itself: it breathes, crouches before the shot and stretches with it.
    const crouch = revealing ? ramp(500, CLIMB, t) * (1 - ramp(POP - 30, POP + 30, t)) : 0, shot = revealing ? ramp(POP - 30, POP + 30, t) * (1 - ramp(POP + 40, POP + 380, t)) : 0;
    const sy = 1 + (now.calm ? 0 : Math.sin(now.amb * 1.6) * 0.004 + this.air * Math.sin(now.amb * 31) * 0.004) - crouch * 0.045 + shot * 0.05;
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
    this.lid.position.y = OUTLET.y + shot * 0.55; this.lid.rotation.z = shot * 0.7;

    const s = revealing ? ramp(4250, REVEAL.end, t) : 0;
    for (let b = 1; b <= 75; b++) {
      const i = b - 1, idx = this.outAt[b];
      if (idx < 0) {
        this.pos.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]).sub(this.a.set(CX, 0, 0));
        // Follows the body's squash so nothing pokes through the glass.
        this.pos.set(this.pos.x / Math.sqrt(sy) + CX, this.pos.y * sy, this.pos.z / Math.sqrt(sy));
        this.quat.set(this.q[i * 4], this.q[i * 4 + 1], this.q[i * 4 + 2], this.q[i * 4 + 3]); this.scl.setScalar(BR);
      } else {
        const k = n - 1 - idx, place = revealing ? k - 1 + s : k;
        if ((revealing && k === 0) || place >= RAIL.slots) this.scl.setScalar(0);
        else { this.slot(place, this.pos, this.quat); this.scl.setScalar(RAIL.r * (1 - sat(place - (RAIL.slots - 1)))); }
      }
      this.m.compose(this.pos, this.quat, this.scl).toArray(this.balls.instanceMatrix.array, i * 16);
    }
    this.balls.instanceMatrix.needsUpdate = true;

    this.hero.on = revealing;
    this.heroMesh.visible = revealing;
    if (revealing) this.reveal(now, lens, last);
  }

  /** The ball's whole journey as a function of `t`. */
  private reveal(now: Now, lens: Lens, ball: number): void {
    const t = now.t, { pos, quat } = this, R = lens.anchorR, u = this.heroMesh.material.uniforms;
    let r = R, turn = 0, spin = 0;
    if (t < POP) {
      // Caught by the air: it circles up the inside of the globe and into the neck.
      const k = t / CLIMB, up = sat(k) * sat(k), wide = Math.sin(sat(k) * Math.PI) * 0.62, turn = k * 9, neck = sat((t - CLIMB) / (POP - CLIMB));
      pos.lerpVectors(this.from, this.a.set(CX, CY + GLOBE - 0.42, 0), up);
      pos.x += Math.cos(turn) * wide * (1 - up * 0.5); pos.z += Math.sin(turn) * wide * (1 - up * 0.5);
      pos.y += neck * (OUTLET.y - CY - GLOBE + 0.42);
      r = BR; spin = -k * 12;
    } else if (t < REVEAL.letter) {
      // Popped out: a short dash up and over to the camera.
      const k = (t - POP) / (REVEAL.letter - POP), e = outCubic(k);
      this.a.copy(OUTLET); this.c.copy(lens.anchor); this.b.lerpVectors(this.a, this.c, 0.35); this.b.y = Math.max(this.a.y, this.c.y) + 2.2;
      const i = 1 - e;
      pos.set(i * i * this.a.x + 2 * i * e * this.b.x + e * e * this.c.x, i * i * this.a.y + 2 * i * e * this.b.y + e * e * this.c.y, i * i * this.a.z + 2 * i * e * this.b.z + e * e * this.c.z);
      r = lerp(BR, R, e * e); spin = -(1 - e) * (1 - e) * 9;
    } else if (t < REVEAL.call + 250) {
      // Held up: the letter, then a turn to the number.
      const land = (t - REVEAL.letter) / 1000, turned = outBack((t - REVEAL.number) / 340, 1.4);
      pos.copy(lens.anchor);
      if (!now.calm) pos.y += Math.sin(now.amb * 2.2) * R * 0.03;
      r = R * (1 + 0.16 * Math.exp(-land * 7) * Math.cos(land * 15) + 0.1 * Math.sin(sat((t - REVEAL.number) / 420) * Math.PI) + 0.06 * Math.sin(sat((t - REVEAL.call) / 250) * Math.PI));
      turn = t < REVEAL.number ? 0 : turned * Math.PI;
    } else {
      // Off to the rail.
      const k = (t - REVEAL.call - 250) / (REVEAL.end - REVEAL.call - 250), e = inOut(k), i = 1 - e;
      this.a.copy(lens.anchor); this.slot(0, this.c, null); this.b.lerpVectors(this.a, this.c, 0.55); this.b.y += 1.1;
      pos.set(i * i * this.a.x + 2 * i * e * this.b.x + e * e * this.c.x, i * i * this.a.y + 2 * i * e * this.b.y + e * e * this.c.y, i * i * this.a.z + 2 * i * e * this.b.z + e * e * this.c.z);
      pos.y += Math.abs(Math.sin(sat((k - 0.82) / 0.18) * Math.PI)) * 0.12;
      r = lerp(R, RAIL.r, e); turn = Math.PI;
    }
    quat.copy(lens.quaternion).multiply(this.quat2.setFromAxisAngle(Y, turn)).multiply(this.quat2.setFromAxisAngle(X, spin));
    if (t >= REVEAL.call + 250) { this.slot(0, this.c, this.quat2); quat.slerp(this.quat2, inOut((t - REVEAL.call - 250) / (REVEAL.end - REVEAL.call - 250))); }
    this.heroMesh.position.copy(pos); this.heroMesh.quaternion.copy(quat); this.heroMesh.scale.setScalar(r);
    u.uBall.value = ball;
    // The hit of light as the number shows: one soft swell, never a strobe.
    u.uOwn.value.y = (now.calm ? 0.04 : 0.1) * Math.sin(sat((t - REVEAL.number) / 380) * Math.PI) ** 2;
    this.hero.pos.copy(pos); this.hero.r = r;
  }

  dispose(): void {
    this.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
    for (const m of this.mats) m.dispose();
    this.sheet.dispose(); this.badgeTex.dispose();
  }
}
