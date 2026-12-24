// Everything small that flies: confetti, fireworks, what floats in the air,
// balloons and bursts of sparks. None of it is simulated: each particle's place
// is worked out in the vertex shader from a few random numbers and an age, so
// they cost one draw call each, can be paused and are never out of step.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, Vector2, Vector4, type IUniform, type ShaderMaterial } from "three";
import { LIGHT, rgb, rng, shader, type Shared } from "./kit";
import type { Look } from "./look";

const EMITTERS = 8, PER_EMITTER = 40, ROCKETS = 6, PER_ROCKET = 64;
/** Seconds into the party at which the music has a firework: ours go off with them. */
const CUES = [1.7, 2.6, 3.1, 4.3, 5.2];
const CANNON = 170, RAIN = 240, BALLOONS = 36;

/** `n` points with random numbers to tell them apart, and a colour from `palette`. */
function cloud(n: number, seed: number, palette: string[], tag?: (i: number) => number): BufferGeometry {
  const r = rng(seed), pos = new Float32Array(n * 3), s = new Float32Array(n * 4), col = new Float32Array(n * 3), t = new Float32Array(n), cols = palette.map((c) => rgb(c));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = r();
    for (let k = 0; k < 4; k++) s[i * 4 + k] = r();
    const c = cols[Math.floor(r() * cols.length)]; col.set([c.r, c.g, c.b], i * 3);
    t[i] = tag ? tag(i) : 0;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("aS", new BufferAttribute(s, 4)); g.setAttribute("aCol", new BufferAttribute(col, 3)); g.setAttribute("aTag", new BufferAttribute(t, 1));
  return g;
}
const ATTRS = `attribute vec4 aS; attribute vec3 aCol; attribute float aTag;`;

const CONFETTI_V = /* glsl */ `${LIGHT} ${ATTRS}
uniform vec2 uShot; uniform float uRain;
varying vec3 vCol; varying vec2 vTurn;
void main() {
  vec3 p; float alive;
  if (aTag < 1.5) {
    // Two volleys from cannons at the sides of the stage: out fast, then they flutter down.
    float age = aTag < 0.5 ? uShot.x : uShot.y, side = position.x < 0.5 ? -1.0 : 1.0;
    vec3 o = aTag < 0.5 ? vec3(side * 5.4, 0.5, 2.4) : vec3(side * 7.2, 2.6, -3.4);
    vec3 dir = normalize(vec3(-side * (0.2 + aS.x * 0.55), 1.0, (aS.y - 0.5) * 0.9));
    p = o + dir * (8.0 + aS.z * 10.0) * (1.0 - exp(-1.7 * age)) / 1.7;
    float fall = smoothstep(0.3, 1.6, age);
    p.y -= (0.9 + aS.w * 0.8) * age * fall;
    p.xz += vec2(sin(age * 2.1 + aS.w * 40.0), cos(age * 1.7 + aS.x * 40.0)) * 0.6 * fall;
    alive = step(0.0, age) * step(0.03, p.y);
  } else {
    // The party's slow rain over the whole hall, as thick as uRain.
    float T = 7.0 + aS.x * 5.0, f = fract(uTime / T + aS.y), a = position.x * 6.2832, r = sqrt(position.y) * 11.0;
    p = vec3(sin(a) * r + sin(uTime * 0.9 + aS.z * 30.0) * 0.5, 12.0 * (1.0 - f), cos(a) * r + cos(uTime * 0.8 + aS.w * 30.0) * 0.5);
    alive = step(aS.z, uRain) * smoothstep(0.0, 0.04, f);
  }
  vCol = aCol * (0.35 + 0.65 * min(vec3(1.2), hallLight(p)));
  vTurn = vec2(uTime * (1.5 + aS.x * 3.0) + aS.y * 6.28, uTime * (3.5 + aS.z * 5.0) + aS.w * 6.28);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.13 + aS.w * 0.09) * uScale / -mv.z * alive; gl_Position = projectionMatrix * mv;
}`;
const CONFETTI_F = /* glsl */ `varying vec3 vCol; varying vec2 vTurn;
void main() {
  // A paper rectangle tumbling: it spins flat and flips edge-on.
  vec2 q = gl_PointCoord - 0.5; float c = cos(vTurn.x), s = sin(vTurn.x); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  float flip = cos(vTurn.y);
  if (abs(q.x) > 0.34 || abs(q.y) > 0.04 + 0.2 * abs(flip)) discard;
  gl_FragColor = vec4(vCol * (flip > 0.0 ? 1.0 : 0.62), 1.0);
}`;

const FIRE_V = /* glsl */ `${LIGHT} ${ATTRS}
uniform float uAmount; uniform float uParty; uniform float uCues[5]; uniform vec3 uCols[5];
varying vec3 vCol;
void main() {
  // Each rocket goes off on its own clock; where and in which colour changes every time.
  float j = aTag, T = 2.3 + hash1(j) * 1.6, at = uTime / T + hash1(j + 9.0), n = floor(at), age = fract(at) * T;
  float h1 = hash1(n * 7.3 + j), h2 = hash1(n * 3.1 + j * 5.0), h3 = hash1(n + j * 11.0), amount = uAmount;
  if (j >= ${ROCKETS}.0) {
    // The party's own: one for each firework in the music, spread over the middle of the sky.
    float c = j - ${ROCKETS}.0; age = uParty - uCues[int(c)]; n = c;
    h1 = 0.5 + (mod(c * 2.0, 5.0) - 2.0) * 0.1; h2 = 0.35 + 0.1 * c; h3 = 0.25 + 0.12 * mod(c, 3.0); amount = age > 0.0 && uParty >= 0.0 ? 1.0 : 0.0;
  }
  float a = (h1 - 0.5) * 4.2, r = 13.0 + h2 * 9.0;
  vec3 o = vec3(sin(a) * r, 9.0 + h3 * 5.5, -cos(a) * r);
  float th = position.x * 6.2832, z = position.y * 2.0 - 1.0, s = sqrt(1.0 - z * z);
  vec3 dir = vec3(s * cos(th), z, s * sin(th));
  float sp = (2.2 + h2 * 2.2) * (0.75 + 0.25 * aS.x);
  vec3 p = o + dir * sp * (1.0 - exp(-2.6 * age)) / 2.6 * 2.4; p.y -= 0.35 * age * age;
  float life = 1.0 - smoothstep(0.7, 1.7, age), on = step(h3, amount);
  float tw = 0.6 + 0.4 * sin(uTime * 22.0 * (0.4 + aS.y) + aS.z * 40.0);
  vCol = mix(uCols[int(mod(n + j, 5.0))], vec3(1.0), smoothstep(0.25, 0.0, age) * 0.8) * life * on * mix(1.0, tw, smoothstep(0.4, 1.0, age));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = (0.2 + 0.25 * aS.w) * uScale / -mv.z * (0.5 + 0.5 * life) * on; gl_Position = projectionMatrix * mv;
}`;
const DOT_F = /* glsl */ `varying vec3 vCol;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.2); gl_FragColor = vec4(vCol * a, 1.0); }`;

const AIR_V = /* glsl */ `${LIGHT} ${ATTRS}
uniform float uKind; uniform vec3 uCol;
varying vec3 vCol;
void main() {
  // 0 dust drifting up through the lights, 1 snow, 2 falling glitter, 3 embers.
  float fall = uKind < 0.5 ? -0.12 : uKind < 1.5 ? 0.75 : uKind < 2.5 ? 0.35 : -0.5, H = 11.0;
  float f = fract(aS.y + uTime * fall * (0.6 + 0.8 * aS.x) / H), a = position.x * 6.2832, r = sqrt(position.y) * (uKind < 0.5 ? 9.0 : 15.0);
  vec3 p = vec3(sin(a) * r, H * (1.0 - f), cos(a) * r);
  p.xz += vec2(sin(uTime * (0.3 + aS.z) + aS.w * 30.0), cos(uTime * (0.25 + aS.w) + aS.z * 30.0)) * (uKind > 0.5 && uKind < 1.5 ? 0.6 : 0.35);
  float tw = uKind > 0.5 && uKind < 1.5 ? 0.85 : 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.0 + aS.x * 3.0) + aS.w * 50.0), uKind > 1.5 && uKind < 2.5 ? 6.0 : 2.0);
  vCol = uCol * tw * smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.9, f) * (0.3 + 0.7 * min(vec3(1.0), hallLight(p)));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = (uKind > 0.5 && uKind < 1.5 ? 0.16 : 0.1) * (0.6 + 0.8 * aS.z) * uScale / -mv.z; gl_Position = projectionMatrix * mv;
}`;

const BALLOON_V = /* glsl */ `${LIGHT} ${ATTRS}
uniform float uAmount;
varying vec3 vCol;
void main() {
  float H = 15.0, f = fract(aS.y + uTime * (0.045 + 0.03 * aS.x)), a = (position.x - 0.5) * 4.6, r = 6.5 + position.y * 9.0;
  vec3 p = vec3(sin(a) * r + sin(uTime * 0.6 + aS.z * 20.0) * 0.4, 1.0 + H * f, -cos(a) * r + cos(uTime * 0.5 + aS.w * 20.0) * 0.4);
  float on = step(aS.z, uAmount) * smoothstep(0.0, 0.05, f) * smoothstep(1.0, 0.92, f);
  vCol = aCol * (0.4 + 0.6 * min(vec3(1.2), hallLight(p)));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = 1.1 * uScale / -mv.z * on; gl_Position = projectionMatrix * mv;
}`;
const BALLOON_F = /* glsl */ `varying vec3 vCol;
void main() {
  // A balloon drawn on a square: the body, its shine, the knot and a bit of string.
  vec2 q = (gl_PointCoord - vec2(0.5, 0.36)) * vec2(2.9, 2.3); float r = length(q);
  vec2 s = gl_PointCoord - vec2(0.5, 0.0);
  float body = 1.0 - smoothstep(0.78, 0.82, r), knot = step(abs(s.x), (s.y - 0.7) * 0.5) * step(s.y, 0.78) * step(0.7, s.y), line = step(abs(s.x + sin(s.y * 22.0) * 0.012), 0.008) * step(0.78, s.y);
  float a = max(body, max(knot, line * 0.7));
  if (a < 0.3) discard;
  vec3 c = vCol * (0.72 + 0.4 * (1.0 - r)) + (1.0 - smoothstep(0.0, 0.22, length(q - vec2(-0.28, -0.32)))) * 0.55 * body;
  gl_FragColor = vec4(mix(vec3(0.85), c, max(body, knot)), 1.0);
}`;

const SPARK_V = /* glsl */ `${LIGHT} ${ATTRS}
uniform vec4 uAt[${EMITTERS}]; uniform vec4 uTone[${EMITTERS}];
varying vec3 vCol;
void main() {
  int e = int(aTag); float age = uAt[e].w, power = uTone[e].w;
  float th = position.x * 6.2832, z = position.y * 2.0 - 1.0, s = sqrt(1.0 - z * z);
  vec3 dir = vec3(s * cos(th), z * 0.8 + 0.25, s * sin(th));
  vec3 p = uAt[e].xyz + dir * power * (0.5 + aS.x) * (1.0 - exp(-4.0 * age)) / 4.0 * 3.2; p.y -= 1.6 * age * age * power * 0.4;
  float life = age < 0.0 ? 0.0 : 1.0 - smoothstep(0.35, 0.9 + 0.5 * aS.y, age);
  vCol = mix(uTone[e].rgb, vec3(1.0), aS.z * 0.5) * life * (0.6 + 0.4 * sin(uTime * 30.0 * aS.w + aS.z * 20.0));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = power * (0.07 + 0.1 * aS.w) * uScale / -mv.z * life; gl_Position = projectionMatrix * mv;
}`;

export class Particles {
  readonly list: Points[] = [];
  /** Confetti: seconds since each volley (negative: not yet) and how thick the rain is. */
  readonly shot: IUniform<Vector2> = { value: new Vector2(-1, -1) }; readonly rain: IUniform<number> = { value: 0 };
  readonly fireworks: IUniform<number> = { value: 0 }; /** Seconds of party, for the fireworks that go with the music. */ readonly partyAt: IUniform<number> = { value: -1 }; readonly balloons: IUniform<number> = { value: 0 };
  private at: Vector4[] = Array.from({ length: EMITTERS }, () => new Vector4(0, 0, 0, -1));
  private tone: Vector4[] = Array.from({ length: EMITTERS }, () => new Vector4(1, 1, 1, 1));
  private born = new Float32Array(EMITTERS).fill(-100); private next = 2;
  private confetti: Points; private air: Points; private fire: Points; private balloon: Points; private sparks: Points;

  /** `cues`: the five moments of the party (s) with a firework in its music. */
  constructor(shared: Shared, look: Look, private calm: boolean, cues: number[] = CUES) {
    const make = (g: BufferGeometry, v: string, f: string, u: Record<string, IUniform>, additive: boolean, order: number): Points => {
      const p = new Points(g, shader(shared, v, f, u, additive ? { transparent: true, depthWrite: false, blending: AdditiveBlending } : {}));
      p.frustumCulled = false; p.renderOrder = order; this.list.push(p);
      return p;
    };
    // The volleys first in the buffer, so drawing fewer points only thins the rain.
    this.confetti = make(cloud(CANNON * 2 + RAIN, 11, look.confetti, (i) => (i < CANNON ? 0 : i < CANNON * 2 ? 1 : 2)), CONFETTI_V, CONFETTI_F, { uShot: this.shot, uRain: this.rain }, false, 0);
    this.fire = make(cloud((CUES.length + ROCKETS) * PER_ROCKET, 23, ["#ffffff"], (i) => (i < CUES.length * PER_ROCKET ? ROCKETS + Math.floor(i / PER_ROCKET) : Math.floor(i / PER_ROCKET) - CUES.length)), FIRE_V, DOT_F, { uAmount: this.fireworks, uParty: this.partyAt, uCues: { value: cues }, uCols: { value: Array.from({ length: 5 }, (_, i) => rgb(look.sparkColors[i % look.sparkColors.length])) } }, true, 6);
    this.air = make(cloud(look.air.count, 37, ["#ffffff"]), AIR_V, DOT_F, { uKind: { value: ["dust", "snow", "gold", "ember"].indexOf(look.air.kind) }, uCol: { value: rgb(look.air.color) } }, true, 6);
    this.balloon = make(cloud(BALLOONS, 41, look.confetti.filter((c) => c !== "#ffffff" && c !== "#111111")), BALLOON_V, BALLOON_F, { uAmount: this.balloons }, false, 0);
    this.sparks = make(cloud(EMITTERS * PER_EMITTER, 53, ["#ffffff"], (i) => Math.floor(i / PER_EMITTER)), SPARK_V, DOT_F, { uAt: { value: this.at }, uTone: { value: this.tone } }, true, 7);
    this.setLevel(2);
  }

  /** Emitters 0 and 1 follow the game's clock: the caller sets their age every frame. */
  hold(slot: 0 | 1, x: number, y: number, z: number, age: number, color: Color, power: number): void { this.at[slot].set(x, y, z, age); this.tone[slot].set(color.r, color.g, color.b, power); }
  /** A burst of sparks right now, on the hall's own time. */
  burst(x: number, y: number, z: number, color: Color, power: number, amb: number): void {
    const e = this.next; this.next = this.next === EMITTERS - 1 ? 2 : this.next + 1;
    this.at[e].set(x, y, z, 0); this.tone[e].set(color.r, color.g, color.b, this.calm ? power * 0.5 : power); this.born[e] = amb;
  }
  update(amb: number): void { for (let e = 2; e < EMITTERS; e++) this.at[e].w = amb - this.born[e] < 3 ? amb - this.born[e] : -1; }
  /** Fewer of everything when the phone can't keep up or the visitor asked for calm. */
  setLevel(level: number): void {
    const k = this.calm ? 0.3 : level >= 2 ? 1 : level === 1 ? 0.6 : 0.35, cut = (p: Points, keep: number) => p.geometry.setDrawRange(0, Math.floor(keep));
    cut(this.confetti, CANNON * 2 + RAIN * k); cut(this.air, (this.air.geometry.getAttribute("position").count) * k);
    cut(this.fire, (CUES.length + Math.max(2, Math.round(ROCKETS * k))) * PER_ROCKET); cut(this.balloon, BALLOONS * Math.max(0.5, k));
    this.sparks.visible = !this.calm || level > 0;
  }
  dispose(): void { for (const p of this.list) { p.geometry.dispose(); (p.material as ShaderMaterial).dispose(); } }
}
