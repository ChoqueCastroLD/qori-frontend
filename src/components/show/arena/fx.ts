// What a hit throws into the air: rubble, dust, confetti, smoke, sparks. Like
// the hall's own particles nothing is simulated: every bit's place comes from a
// few random numbers and the age of its burst, and that age is the show's
// clock, so a paused or rewound show has its debris exactly where it belongs.
import { BufferAttribute, BufferGeometry, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Points, Vector4, type Color, type ShaderMaterial } from "three";
import { LIGHT, rgb, rng, shader, type Shared } from "../../hall/scene/kit";
import type { Look } from "../../hall/scene/look";

const BURSTS = 8, PER = 56;
export const DEBRIS = 0, DUST = 1, CONFETTI = 2, SMOKE = 3, SPARKS = 4;

const VERT = /* glsl */ `${LIGHT}
attribute vec4 aS; attribute float aTag;
uniform vec4 uAt[${BURSTS}]; uniform vec4 uDir[${BURSTS}]; uniform vec4 uTone[${BURSTS}]; uniform float uKind[${BURSTS}]; uniform vec3 uPal[5];
varying vec4 vCol; varying vec3 vShape;
void main() {
  int e = int(aTag); float age = uAt[e].w, kind = uKind[e], power = uTone[e].w;
  float th = position.x * 6.2832, z = position.y * 2.0 - 1.0, s = sqrt(1.0 - z * z);
  vec3 any = vec3(s * cos(th), abs(z), s * sin(th)), dir = normalize(mix(uDir[e].xyz, any, uDir[e].w) + any * 0.02);
  // Per kind: how hard it's thrown, how the air brakes it, how it falls, how long it lasts, how big it is.
  float throwK = 6.0, drag = 0.7, fall = 9.0, life = 1.5, size = 0.15, alpha = 1.0, shape = 2.0; vec3 col = uTone[e].rgb;
  if (kind < 0.5) { col = mix(col * 1.6, vec3(0.1, 0.07, 0.07), smoothstep(0.05, 0.6, age + aS.y * 0.3)); size *= 0.6 + aS.w; }
  else if (kind < 1.5) { dir = normalize(vec3(any.x, 0.1 + 0.15 * aS.z, any.z)); throwK = 7.0; drag = 2.6; fall = -0.5; life = 1.1; size = 0.3 + 0.7 * min(1.0, age * 2.0); alpha = 0.1; shape = 0.0; }
  else if (kind < 2.5) { throwK = 11.0; drag = 2.4; fall = 2.6; life = 2.8; size = 0.11 + aS.w * 0.08; shape = 1.0; col = uPal[int(aS.y * 4.99)]; }
  else if (kind < 3.5) { throwK = 2.8; drag = 3.0; fall = -1.3; life = 1.25; size = 0.2 + 0.5 * min(1.0, age * 1.6); alpha = 0.16; shape = 0.0; }
  else { throwK = 7.5; drag = 2.6; fall = 3.5; life = 0.5 + 0.4 * aS.y; size = 0.09 + 0.07 * aS.w; alpha = 0.0; shape = 0.0; col = mix(col, vec3(1.0), aS.z * 0.5); }
  vec3 p = uAt[e].xyz + dir * power * (0.35 + aS.x) * throwK * (1.0 - exp(-drag * age)) / drag;
  p.y -= 0.5 * fall * age * age;
  if (kind > 1.5 && kind < 2.5) p.xz += vec2(sin(age * 3.1 + aS.w * 40.0), cos(age * 2.7 + aS.x * 40.0)) * 0.35 * smoothstep(0.3, 1.4, age);
  float fade = 1.0 - smoothstep(life * 0.55, life, age), on = age >= 0.0 && age < life && p.y > -0.02 ? 1.0 : 0.0;
  vec3 lit = kind > 3.5 ? vec3(1.0) : 0.3 + 0.7 * min(vec3(1.3), hallLight(p));
  vCol = vec4(col * lit * fade * (alpha > 0.0 ? alpha : 1.0), alpha * fade);
  vShape = vec3(shape, uTime * (2.0 + aS.x * 4.0) + aS.y * 6.28, uTime * (4.0 + aS.z * 5.0) + aS.w * 6.28);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = min(size * uScale / -mv.z, uScale * 0.09) * on; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `varying vec4 vCol; varying vec3 vShape;
void main() {
  vec2 q = gl_PointCoord - 0.5; float k = 1.0;
  if (vShape.x < 0.5) { k = pow(max(0.0, 1.0 - length(q) * 2.0), 1.6); }
  else {
    // Paper tumbles and flips edge-on; rubble is a rough chunk that just turns.
    float c = cos(vShape.y), s = sin(vShape.y); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
    if (vShape.x < 1.5) { float flip = cos(vShape.z); if (abs(q.x) > 0.34 || abs(q.y) > 0.04 + 0.2 * abs(flip)) discard; k = flip > 0.0 ? 1.0 : 0.62; }
    else if (abs(q.x) + abs(q.y) * 0.8 > 0.36) discard;
  }
  gl_FragColor = vec4(vCol.rgb * k, vCol.a * k);
}`;

export class Fx {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private at = Array.from({ length: BURSTS }, () => new Vector4(0, 0, 0, -1)); private dir = Array.from({ length: BURSTS }, () => new Vector4(0, 1, 0, 1)); private tone = Array.from({ length: BURSTS }, () => new Vector4(1, 1, 1, 1));
  private kind = new Array<number>(BURSTS).fill(0); private n = 0;

  constructor(shared: Shared, look: Look, private calm: boolean) {
    const r = rng(771), n = BURSTS * PER, pos = new Float32Array(n * 3).map(() => r()), s = new Float32Array(n * 4).map(() => r()), tag = new Float32Array(n).map((_, i) => Math.floor(i / PER));
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("aS", new BufferAttribute(s, 4)); g.setAttribute("aTag", new BufferAttribute(tag, 1));
    this.points = new Points(g, shader(shared, VERT, FRAG, { uAt: { value: this.at }, uDir: { value: this.dir }, uTone: { value: this.tone }, uKind: { value: this.kind }, uPal: { value: Array.from({ length: 5 }, (_, i) => rgb(look.confetti[i % look.confetti.length])) } },
      { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
  }
  begin(): void { this.n = 0; }
  /** A burst `age` seconds old. `spread`: 1 in every direction, 0 straight along (dx, dy, dz). Too old, or not yet: nothing. */
  add(kind: number, x: number, y: number, z: number, age: number, color: Color, power: number, dx = 0, dy = 1, dz = 0, spread = 1): void {
    if (age < 0 || age > 3 || this.n >= BURSTS) return;
    const e = this.n++;
    this.at[e].set(x, y, z, age); this.dir[e].set(dx, dy, dz, spread); this.tone[e].set(color.r, color.g, color.b, this.calm ? power * 0.6 : power); this.kind[e] = kind;
  }
  end(): void { for (let e = this.n; e < BURSTS; e++) this.at[e].w = -1; }
  dispose(): void { this.points.geometry.dispose(); this.points.material.dispose(); }
}
