// The room: a glossy round stage, the steps of the stands, a velvet curtain
// behind them, the night above, the lighting rig with its beams, and a vignette
// that closes in when the game gets tense.
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, SphereGeometry, TorusGeometry, Vector2, BoxGeometry, type IUniform, type ShaderMaterial } from "three";
import { at, LIGHT, rgb, shader, solid, SPOTS, Weld, type Shared } from "./kit";
import type { Look } from "./look";
import { AISLE, ARC, rowHeight, rowRadius, STAGE, STEP } from "./seats";

/** Where the B-I-N-G-O sign hangs: the floor mirrors its light. */
export const SIGN = { z: -5.9, y: 6.95, size: 1.8, pitch: 2.1 };
export const RIG = { y: 9.7, radius: 9.2 };
const FREE_BEAMS = 8, BEAM_SEG = 24, CURTAIN = { radius: 17.2, height: 8.2 };

const FLOOR_F = /* glsl */ `
${LIGHT}
uniform vec3 uA; uniform vec3 uB; uniform vec3 uRing; uniform vec3 uGlow; uniform vec3 uSign[5]; uniform float uGloss;
varying vec3 vW;
float prof(float y) { return y < 0.4 ? 1.5 : y < 1.9 ? mix(1.22, 0.98, (y - 0.4) / 1.5) : y < 2.3 ? 1.16 : y < 4.6 ? sqrt(max(0.0, 1.74 - (y - 3.3) * (y - 3.3))) : y < 5.0 ? 0.5 : 0.0; }
void main() {
  vec2 p = vW.xz; float r = length(p), a = atan(p.x, p.y);
  // A sunburst on the stage, a gold ring at its edge, a darker floor beyond.
  float px = fwidth(r) + 0.002, wedge = smoothstep(-0.05, 0.05, sin(a * 12.0) * r);
  vec3 base = mix(uA, uB, wedge * (1.0 - smoothstep(${(STAGE - 0.5).toFixed(2)}, ${(STAGE - 0.3).toFixed(2)}, r)));
  float ring = (1.0 - smoothstep(0.07, 0.07 + px, abs(r - ${(STAGE - 0.38).toFixed(2)}))) + (1.0 - smoothstep(0.035, 0.035 + px, abs(r - 2.05)));
  base = mix(base, uA * 0.55, smoothstep(${(STAGE - 0.3).toFixed(2)}, ${(STAGE - 0.1).toFixed(2)}, r));
  vec3 c = base * (0.5 + 1.1 * exp(-r * r / 22.0)) * hallLight(vW);
  c = mix(c, uRing * (0.35 + 0.65 * uHall), min(1.0, ring) * 0.9);
  // Contact: the machine's foot darkens the floor around it.
  c *= 1.0 - 0.7 * (1.0 - smoothstep(1.45, 2.5, r));
  // The gloss: what a polished floor would mirror, kept soft. The sign's letters
  // become long streaks, the machine stands on its own reflection.
  vec3 v = normalize(vW - cameraPosition), rd = vec3(v.x, -v.y, v.z), refl = vec3(0.0);
  if (rd.z < -0.001) {
    vec3 h = vW + rd * ((${SIGN.z.toFixed(2)} - vW.z) / rd.z);
    float iy = 1.0 - smoothstep(0.0, 8.0, abs(h.y - ${SIGN.y.toFixed(2)}));
    for (int i = 0; i < 5; i++) refl += uSign[i] * (1.0 - smoothstep(0.5, 1.5, abs(h.x - (float(i) - 2.0) * ${SIGN.pitch.toFixed(2)}))) * iy * 0.7;
  }
  vec2 d = normalize(rd.xz); float tt = -dot(p, d), miss = length(p + d * tt), y = rd.y / max(1e-4, length(rd.xz)) * tt, w = prof(y);
  if (tt > 0.0 && w > 0.0) {
    float body = 1.0 - smoothstep(w - 0.12, w + 0.05, miss);
    vec3 col = y < 0.4 ? vec3(0.0, 0.2, 0.12) : y < 1.9 ? vec3(0.0, 0.42, 0.2) : y < 2.3 ? vec3(0.9, 0.45, 0.0) : y < 4.6 ? vec3(0.1, 0.32, 0.26) : vec3(0.9, 0.45, 0.0);
    refl = mix(refl, col * (0.5 + 0.5 * uHall), body * (1.0 - smoothstep(1.0, 5.0, y)));
  }
  refl += uGlow * (1.0 - smoothstep(0.0, 0.5, rd.y)) * 0.22 * uHall;
  float fres = 0.1 + 0.9 * pow(1.0 - abs(v.y), 3.0);
  c += refl * fres * uGloss;
  gl_FragColor = vec4(c, 1.0);
}`;

const CURTAIN_F = /* glsl */ `
${LIGHT}
uniform vec3 uCol; uniform vec3 uGlow; uniform vec3 uTrim; uniform float uSequins;
varying vec2 vUv; varying vec3 vW;
void main() {
  // Velvet in folds, lit from the foot; a trim with small bulbs along the top.
  float fold = sin(vUv.x * 520.0 + sin(vUv.y * 5.0) * 1.5), y = vUv.y;
  vec3 c = uCol * (0.55 + 0.45 * fold) * (0.35 + 0.65 * (1.0 - y));
  c += uGlow * pow(1.0 - y, 2.6) * 0.55;
  vec3 l = uHall * mix(vec3(1.0), uTint.rgb * 1.6, uTint.a * 0.8);
  c *= 0.25 + 0.75 * l;
  vec2 g = vec2(vUv.x * 300.0, y * 34.0), id = floor(g);
  float tw = step(0.93, hash1(id.x + id.y * 57.0)) * (0.5 + 0.5 * sin(uTime * (1.0 + hash1(id.x) * 3.0) + id.y)) * (1.0 - smoothstep(0.1, 0.4, length(fract(g) - 0.5)));
  c += uTrim * tw * uSequins * (0.4 + 0.6 * l);
  float trim = smoothstep(0.955, 0.96, y), bulb = 1.0 - smoothstep(0.2, 0.3, length(vec2(fract(vUv.x * 150.0) - 0.5, (y - 0.978) * 34.0)));
  c = mix(c, uTrim * 0.5 * (0.3 + 0.7 * l), trim);
  c += vec3(1.0, 0.85, 0.5) * bulb * trim * (0.55 + 0.45 * sin(uTime * 2.0 + floor(vUv.x * 150.0) * 2.1)) * (0.25 + 0.75 * min(vec3(1.0), l));
  gl_FragColor = vec4(c, 1.0);
}`;

const SKY_F = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform float uTime; uniform vec4 uMoon;
varying vec3 vDir;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float y = max(d.y, 0.0);
  vec3 c = mix(mix(uLow, uMid, smoothstep(0.0, 0.3, y)), uTop, smoothstep(0.25, 0.8, y));
  // Stars on a grid over the dome: each cell may hold one, and it twinkles.
  vec2 g = vec2(atan(d.x, d.z) * 30.0, d.y * 60.0), id = floor(g);
  float s = h2(id), star = step(0.9, s) * (1.0 - smoothstep(0.02, 0.2, length(fract(g) - 0.5 - (vec2(h2(id + 3.0), h2(id + 7.0)) - 0.5) * 0.5)));
  c += star * (0.45 + 0.55 * sin(uTime * (0.6 + s * 2.0) + s * 40.0)) * smoothstep(0.08, 0.3, d.y) * vec3(1.0, 0.95, 0.8);
  float m = dot(d, normalize(uMoon.xyz));
  c += uMoon.w * (smoothstep(0.9965, 0.9972, m) * vec3(1.0, 0.93, 0.7) + pow(max(m, 0.0), 60.0) * vec3(0.5, 0.35, 0.15));
  gl_FragColor = vec4(c, 1.0);
}`;

const BEAM_V = /* glsl */ `
${LIGHT}
attribute vec2 aBeam;
uniform float uPhase; uniform float uOn; uniform float uWide; uniform vec3 uCols[4];
varying float vL; varying vec3 vRad; varying vec3 vView; varying vec3 vCol;
void main() {
  float i = aBeam.x, k = aBeam.y;
  vec3 o, target, col; float amount, wide;
  if (i < ${SPOTS}.0) {
    // A follow spot: it comes from the front of the rig and lands where it's told.
    int n = int(i);
    o = vec3((i - 1.5) * 4.4, ${RIG.y.toFixed(1)}, 7.4); target = uSpotPos[n].xyz; col = uSpotCol[n].rgb * 1.1; amount = min(1.0, dot(col, vec3(1.0))); wide = uSpotPos[n].w * 0.55;
  } else {
    // A free beam: it hangs from the ring and sweeps the hall on its own.
    float j = i - ${SPOTS}.0, a = j / ${FREE_BEAMS}.0 * 6.2832 + 0.4, h = hash1(j + 3.0);
    o = vec3(sin(a) * ${RIG.radius.toFixed(1)}, ${RIG.y.toFixed(1)}, cos(a) * ${RIG.radius.toFixed(1)});
    float sw = uPhase * (0.5 + h * 0.5) + h * 6.2832, rr = 7.5 + 2.8 * sin(sw * 0.63 + j);
    target = vec3(sin(a + 3.1416 + sin(sw) * 0.9) * rr, 0.0, cos(a + 3.1416 + sin(sw) * 0.9) * rr);
    col = uCols[int(mod(j, 4.0))];
    amount = smoothstep(j / ${FREE_BEAMS}.0, j / ${FREE_BEAMS}.0 + 0.12, uOn * 1.12) * (0.75 + 0.25 * sin(uTime * 0.9 + j * 2.0)); wide = uWide;
  }
  vec3 axis = target - o; float len = length(axis); axis /= len;
  vec3 u = normalize(cross(axis, vec3(0.3, 0.0, 1.0))), v = cross(axis, u), radial = u * position.x + v * position.z;
  float l = position.y, rad = mix(0.1, wide, l);
  vec3 w = o + axis * (len * l) + radial * rad;
  // Soft at the silhouette: the cone is hollow, so it fades where we look along its skin.
  vRad = radial; vView = cameraPosition - w;
  vL = l; vCol = col * amount;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const BEAM_F = /* glsl */ `varying float vL; varying vec3 vRad; varying vec3 vView; varying vec3 vCol;
void main() { float edge = abs(dot(normalize(vRad), normalize(vView))), a = pow(edge, 2.2) * pow(1.0 - vL, 1.6) * smoothstep(0.0, 0.03, vL); gl_FragColor = vec4(vCol * a * 0.1, 1.0); }`;

export interface StageUniforms {
  uSign: IUniform<Color[]>; uGloss: IUniform<number>;
  /** Beams: how far along their sweep, how many are on (0 to 1), how wide they land. */
  uPhase: IUniform<number>; uOn: IUniform<number>; uWide: IUniform<number>;
  /** Vignette: how dark, and where the eye should stay (in clip space). */
  uVig: IUniform<number>; uCenter: IUniform<Vector2>;
}

export class Stage {
  readonly group = new Group();
  readonly u: StageUniforms = { uSign: { value: Array.from({ length: 5 }, () => new Color(0, 0, 0)) }, uGloss: { value: 1 }, uPhase: { value: 0 }, uOn: { value: 0 }, uWide: { value: 1.5 }, uVig: { value: 0.3 }, uCenter: { value: new Vector2() } };
  private paint: ShaderMaterial; private stands: Mesh | null = null; private rows = 0;
  private beams: Mesh; private vignette: Mesh; private mats: ShaderMaterial[] = [];

  constructor(private shared: Shared, private look: Look) {
    this.paint = solid(shared, { side: DoubleSide }); this.mats.push(this.paint);
    const world = /* glsl */ `varying vec3 vW; varying vec2 vUv; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

    const floor = new Mesh(new CircleGeometry(70, 72), this.keep(shader(shared, world, FLOOR_F, { uA: { value: rgb(look.floor[0]) }, uB: { value: rgb(look.floor[1]) }, uRing: { value: rgb(look.ring) }, uGlow: { value: rgb(look.curtainGlow) }, uSign: this.u.uSign, uGloss: this.u.uGloss })));
    floor.rotation.x = -Math.PI / 2;

    const curtain = new Mesh(new CylinderGeometry(CURTAIN.radius, CURTAIN.radius, CURTAIN.height, 72, 1, true, Math.PI - 2.75, 5.5),
      this.keep(shader(shared, world, CURTAIN_F, { uCol: { value: rgb(look.curtain) }, uGlow: { value: rgb(look.curtainGlow) }, uTrim: { value: rgb(look.trim) }, uSequins: { value: look.air.kind === "gold" ? 1 : 0.25 } }, { side: BackSide })));
    curtain.position.y = CURTAIN.height / 2;

    const sky = new Mesh(new SphereGeometry(90, 32, 16),
      this.keep(shader(shared, /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`, SKY_F,
        { uTop: { value: rgb(look.sky[0]) }, uMid: { value: rgb(look.sky[1]) }, uLow: { value: rgb(look.sky[2]) }, uMoon: { value: [-0.45, 0.36, -0.8, look.air.kind === "ember" ? 1 : 0] } }, { side: BackSide, depthWrite: false })));
    sky.renderOrder = -10;

    // The rig: a double ring of truss with a lamp over every beam.
    const rig = new Weld().add(new TorusGeometry(RIG.radius, 0.07, 6, 64), at(0, RIG.y, 0, { rx: Math.PI / 2 }), "#1c2a26").add(new TorusGeometry(RIG.radius, 0.07, 6, 64), at(0, RIG.y + 0.42, 0, { rx: Math.PI / 2 }), "#1c2a26");
    for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; rig.add(new CylinderGeometry(0.035, 0.035, 0.6, 5), at(Math.sin(a) * RIG.radius, RIG.y + 0.21, Math.cos(a) * RIG.radius, { ry: a, rx: k % 2 ? 0.75 : -0.75 }), "#1c2a26"); }
    for (let j = 0; j < FREE_BEAMS; j++) {
      const a = (j / FREE_BEAMS) * Math.PI * 2 + 0.4, x = Math.sin(a) * RIG.radius, z = Math.cos(a) * RIG.radius;
      rig.add(new CylinderGeometry(0.2, 0.28, 0.5, 12), at(x, RIG.y - 0.3, z), "#0d1614").add(new CircleGeometry(0.26, 12), at(x, RIG.y - 0.56, z, { rx: Math.PI / 2 }), look.beams[j % 4], 1);
    }
    const rigMesh = new Mesh(rig.build(), this.paint);

    // Beams: hollow cones, their aim worked out in the vertex shader.
    const pos: number[] = [], tag: number[] = [], SEG = BEAM_SEG;
    for (let i = 0; i < SPOTS + FREE_BEAMS; i++) for (let s = 0; s < SEG; s++) {
      const a0 = (s / SEG) * Math.PI * 2, a1 = ((s + 1) / SEG) * Math.PI * 2;
      for (const [a, l] of [[a0, 0], [a0, 1], [a1, 1], [a0, 0], [a1, 1], [a1, 0]]) { pos.push(Math.cos(a), l, Math.sin(a)); tag.push(i, s); }
    }
    const cones = new BufferGeometry();
    cones.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); cones.setAttribute("aBeam", new BufferAttribute(new Float32Array(tag), 2));
    this.beams = new Mesh(cones, this.keep(shader(shared, BEAM_V, BEAM_F, { uPhase: this.u.uPhase, uOn: this.u.uOn, uWide: this.u.uWide, uCols: { value: look.beams.map((c) => rgb(c)) } }, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide })));
    this.beams.frustumCulled = false; this.beams.renderOrder = 5;

    // The vignette: one triangle over everything.
    const tri = new BufferGeometry();
    tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.vignette = new Mesh(tri, this.keep(shader(shared, /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      /* glsl */ `uniform float uVig; uniform vec2 uCenter; uniform vec2 uAspect; varying vec2 vP; void main() { float d = length((vP - uCenter) * uAspect); gl_FragColor = vec4(0.0, 0.0, 0.0, uVig * smoothstep(0.45, 1.5, d)); }`,
      { uVig: this.u.uVig, uCenter: this.u.uCenter, uAspect: { value: new Vector2(1, 1) } }, { transparent: true, depthTest: false, depthWrite: false })));
    this.vignette.frustumCulled = false; this.vignette.renderOrder = 50;

    this.group.add(sky, floor, curtain, rigMesh, this.beams, this.vignette);
    this.setRows(3);
  }
  private keep(m: ShaderMaterial): ShaderMaterial { this.mats.push(m); return m; }

  /** The vignette is round on the screen whatever its shape. */
  resize(w: number, h: number): void { (this.vignette.material as ShaderMaterial).uniforms.uAspect.value.set(Math.max(1, w / h), Math.max(1, h / w)); }
  /** Extras that go first when the phone struggles. */
  setLevel(level: number): void { this.vignette.visible = level > 0; this.u.uGloss.value = level > 0 ? 1 : 0.6; this.beams.geometry.setDrawRange(0, level > 0 ? Infinity : (SPOTS + FREE_BEAMS / 2) * BEAM_SEG * 6); }

  /** Builds the steps: as many rows as people need, plus the stairs up the middle. */
  setRows(rows: number): void {
    if (rows === this.rows) return;
    this.rows = rows;
    const L = this.look, pos: number[] = [], nor: number[] = [], col: number[] = [], SEG = 60;
    const quad = (p: number[][], n: number[], c: Color, glow = 0) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(p[i][0], p[i][1], p[i][2]); nor.push(n[0], n[1], n[2]); col.push(c.r, c.g, c.b, glow); } };
    const P = (r: number, a: number, y: number) => [r * Math.sin(a), y, -r * Math.cos(a)];
    const step = rgb(L.step), edge = rgb(L.step).lerp(new Color(1, 1, 1), 0.16), riser = rgb(L.riser), strip = rgb(L.strip);
    for (let k = 0; k <= rows; k++) {
      // Row `rows` is the wall behind the last one.
      const wall = k === rows, rin = rowRadius(k) - STEP.lip, rout = rin + STEP.depth, y1 = wall ? rowHeight(k - 1) + 1.1 : rowHeight(k), y0 = k ? rowHeight(k - 1) : 0;
      for (let s = 0; s < SEG; s++) {
        const a0 = -ARC + (2 * ARC * s) / SEG, a1 = -ARC + (2 * ARC * (s + 1)) / SEG, am = (a0 + a1) / 2, n = [-Math.sin(am), 0, Math.cos(am)];
        if (wall) { quad([P(rin, a0, y0), P(rin, a1, y0), P(rin, a1, y1), P(rin, a0, y1)], n, riser); quad([P(rin, a0, y1), P(rin, a1, y1), P(rin + 0.3, a1, y1), P(rin + 0.3, a0, y1)], [0, 1, 0], riser); quad([P(rin + 0.3, a0, y1), P(rin + 0.3, a1, y1), P(rin + 0.3, a1, 0), P(rin + 0.3, a0, 0)], [-n[0], 0, -n[2]], riser); continue; }
        quad([P(rin, a0, y0), P(rin, a1, y0), P(rin, a1, y1 - 0.1), P(rin, a0, y1 - 0.1)], n, riser);
        quad([P(rin, a0, y1 - 0.1), P(rin, a1, y1 - 0.1), P(rin, a1, y1 - 0.035), P(rin, a0, y1 - 0.035)], n, strip, 1);
        quad([P(rin, a0, y1 - 0.035), P(rin, a1, y1 - 0.035), P(rin, a1, y1), P(rin, a0, y1)], n, riser);
        quad([P(rin, a0, y1), P(rin, a1, y1), P(rin + 0.16, a1, y1), P(rin + 0.16, a0, y1)], [0, 1, 0], edge);
        quad([P(rin + 0.16, a0, y1), P(rin + 0.16, a1, y1), P(rout, a1, y1), P(rout, a0, y1)], [0, 1, 0], step);
      }
      // The two ends of the stands.
      for (const s of [-1, 1]) { const a = s * ARC, n = [Math.cos(a) * s, 0, Math.sin(a) * s]; quad([P(rin, a, 0), P(wall ? rin + 0.3 : rout, a, 0), P(wall ? rin + 0.3 : rout, a, y1), P(rin, a, y1)], n, riser); }
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aCol", new BufferAttribute(new Float32Array(col), 4));
    // The stairs: a carpet of half steps between the rows, trimmed with light.
    const stairs = new Weld(), carpet = rgb(L.curtain).lerp(new Color(0, 0, 0), 0.25).getHex();
    for (let k = 0; k < rows; k++) {
      const rin = rowRadius(k) - STEP.lip, y0 = k ? rowHeight(k - 1) : 0, half = STEP.rise / 2;
      stairs.add(new BoxGeometry(AISLE * 2 - 0.3, half, STEP.depth / 2), at(0, y0 + half / 2, -(rin - STEP.depth / 4)), carpet);
      stairs.add(new BoxGeometry(AISLE * 2 - 0.3, 0.05, 0.05), at(0, y0 + half, -(rin - STEP.depth / 2 + 0.01)), L.strip, 1);
      stairs.add(new BoxGeometry(AISLE * 2 - 0.3, 0.012, STEP.depth - 0.02), at(0, rowHeight(k) + 0.008, -(rin + STEP.depth / 2)), carpet);
    }
    const extra = stairs.build();
    const merged = new BufferGeometry();
    for (const name of ["position", "normal", "aCol"]) {
      const a = g.getAttribute(name).array as Float32Array, b = extra.getAttribute(name).array as Float32Array, all = new Float32Array(a.length + b.length);
      all.set(a); all.set(b, a.length); merged.setAttribute(name, new BufferAttribute(all, name === "aCol" ? 4 : 3));
    }
    g.dispose(); extra.dispose();
    if (this.stands) { this.stands.geometry.dispose(); this.stands.geometry = merged; }
    else { this.stands = new Mesh(merged, this.paint); this.stands.frustumCulled = false; this.group.add(this.stands); }
  }

  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); }
}
