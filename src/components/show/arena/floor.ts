// The stage's floor. One painted surface that is, by turns, a round track with
// lanes (meteors), a board of tiles (minefield) and a wheel of fortune (the
// final), and that changes from one to the next with a wipe from the middle. It
// also carries what happens on it: the light that hunts, craters, the lines of
// the cross, the fire, the shock of every hit.
import { DataTexture, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, Vector2, Vector4, type IUniform, type ShaderMaterial } from "three";
import { LIGHT, ramp, rgb, shader, type Shared } from "../../hall/scene/kit";
import type { Look } from "../../hall/scene/look";
import { BOMBS, ROCKETS } from "../timeline";
import type { Now } from "./clock";
import type { Focus, Play } from "./plays";

const DATA_W = 64, DATA_H = 128, CRATERS = 3, KIND = { disc: 0, board: 1, wheel: 2 };

const FRAG = /* glsl */ `
${LIGHT}
uniform vec3 uA; uniform vec3 uB; uniform vec3 uGold; uniform vec2 uKind; uniform float uWipe;
uniform vec4 uDisc; uniform vec4 uAim; uniform vec4 uCrater[${CRATERS}]; uniform vec4 uShock; uniform vec4 uFront;
uniform vec4 uBoard; uniform float uFade; uniform vec4 uWheel; uniform sampler2D uData;
varying vec3 vW;
const float TAU = 6.2831853;
float line(float d, float w) { float px = fwidth(d) + 0.001; return 1.0 - smoothstep(w - px, w + px, abs(d)); }
vec4 cell(vec2 at) { return texture2D(uData, (at + 0.5) / vec2(${DATA_W}.0, ${DATA_H}.0)); }

// Each floor returns its lit colour and how much of the pixel it covers; what glows by itself goes to em.
vec4 disc(vec2 p, out vec3 em) {
  float r = length(p), R = uDisc.x, a = atan(p.x, p.y), px = fwidth(r) + 0.001;
  vec3 c = mix(uA, uB, smoothstep(-0.04, 0.04, sin(a * 10.0) * r)) * (0.75 + 0.5 * exp(-r * r / 14.0));
  // Lanes to jog in, a rim of gold.
  c += uGold * 0.1 * line((fract(r / uDisc.y + 0.5) - 0.5) * uDisc.y, 0.018) * step(r, R);
  em = uGold * (line(r - R - 0.14, 0.055) * 0.85 + line(r - R - 0.3, 0.015) * 0.5);
  for (int i = 0; i < ${CRATERS}; i++) {
    // A crater: molten in the middle, cracked around, cooling and closing.
    vec4 k = uCrater[i]; if (k.w < 0.0) continue;
    vec2 q = p - k.xy; float d = length(q) / k.z, shut = 1.0 - smoothstep(2.6, 4.2, k.w), heat = exp(-k.w * 1.1), an = atan(q.x, q.y);
    float edge = 1.0 + 0.1 * sin(an * 7.0 + k.x * 9.0) + 0.06 * sin(an * 13.0 + k.y * 5.0), inside = 1.0 - smoothstep(shut * edge - 0.06, shut * edge, d);
    float crack = pow(abs(sin(an * 5.0 + d * 4.0 + k.x * 3.0)), 14.0) * smoothstep(0.2, 0.9, d);
    c = mix(c, vec3(0.03, 0.02, 0.025), inside * 0.92);
    em += inside * (vec3(1.0, 0.32, 0.05) * (1.0 - d * d * 0.8) * heat * 0.8 + vec3(1.0, 0.6, 0.2) * crack * (0.25 + heat) * 0.7) + vec3(1.0, 0.5, 0.15) * line(d - shut * edge, 0.05) * (0.25 + heat) * shut;
  }
  // The blast on its way out: a ring of fire that reaches each of them in turn.
  if (uFront.w > 0.0) { float d = length(p - uFront.xy); em += (vec3(1.0, 0.55, 0.12) * line(d - uFront.z, 0.09) * 1.5 + vec3(1.0, 0.3, 0.05) * smoothstep(uFront.z - 0.7, uFront.z, d) * step(d, uFront.z) * 0.5) * uFront.w; }
  if (uAim.w >= 0.0) {
    // The light that hunts: a white ring while it roams, red and hatched once it has locked.
    vec2 q = p - uAim.xy; float d = length(q), hot = uAim.w, beat = 0.6 + 0.4 * sin(uTime * (8.0 + 10.0 * hot));
    vec3 tone = mix(vec3(1.0, 0.96, 0.85), vec3(1.0, 0.16, 0.1), smoothstep(0.0, 0.4, hot));
    float ring = line(d - uAim.z, 0.035 + 0.03 * hot), hatch = step(0.5, fract((q.x + q.y) * 3.0 - uTime * 1.5)) * step(d, uAim.z) * smoothstep(0.0, 0.4, hot);
    float cross = (line(q.x, 0.02) + line(q.y, 0.02)) * step(abs(d - uAim.z), 0.22);
    em += tone * (ring * 1.3 + cross * 0.9 + hatch * 0.22 * beat + step(d, uAim.z) * 0.1);
  }
  return vec4(c, 1.0 - smoothstep(R + 0.42 - px, R + 0.42, r));
}
vec4 board(vec2 p, out vec3 em) {
  vec2 dims = uBoard.xy, g = p / uBoard.z + dims * 0.5, id = floor(g), f = fract(g) - 0.5;
  em = vec3(0.0);
  if (g.x < 0.0 || g.y < 0.0 || g.x >= dims.x || g.y >= dims.y) return vec4(0.0);
  vec4 d = cell(uBoard.w > 0.5 ? id.yx : id.xy);
  float sd = length(max(abs(f) - 0.37, 0.0)) - 0.085, px = fwidth(g.x) + 0.001, tile = 1.0 - smoothstep(-px, px, sd), whole = step(0.75, d.r);
  vec3 c = mix(uA * 1.5, uB * 1.9, mod(id.x + id.y, 2.0)) * (1.0 + 0.45 * smoothstep(-0.12, 0.0, sd));
  // A tile whose owner is gone: a dark hole with embers on its edge.
  c = mix(vec3(0.02, 0.015, 0.02), c, whole);
  float beat = 0.55 + 0.45 * sin(uTime * 9.0);
  em = vec3(1.0, 0.2, 0.08) * d.g * (0.35 + 0.5 * beat + 0.6 * smoothstep(-0.1, 0.0, sd)) + vec3(1.0, 0.72, 0.3) * d.b * 2.2 + uGold * d.a * line(length(f) - 0.3, 0.035) * 1.2;
  em += (1.0 - whole) * vec3(1.0, 0.35, 0.08) * smoothstep(-0.07, 0.0, sd) * 0.5;
  return vec4(c, tile * step(0.25, d.r) * uFade);
}
vec4 wheel(vec2 p, out vec3 em) {
  float r = length(p), R = uWheel.x, n = uWheel.y, px = fwidth(r) + 0.001, outer = R + 0.72, inner = max(0.35, R - 0.8);
  float s = (atan(p.x, p.y) - uWheel.z) / (TAU / n), slot = mod(floor(s + 0.5), n), fr = fract(s + 0.5) - 0.5, arc = abs(fr) * (TAU / n) * r;
  float alive = cell(vec2(slot, ${DATA_H - 1}.0)).r;
  // Wedges in two tones, with a gold line between them; whoever is out leaves theirs dark.
  vec3 wedge = mix(uA * 1.25, uB * 2.3, mod(slot, 2.0)) * mix(0.22, 1.0, alive);
  vec3 hub = uA * 0.7 * (0.8 + 0.4 * smoothstep(-0.05, 0.05, sin((atan(p.x, p.y) - uWheel.z) * 8.0) * r));
  vec3 c = mix(hub, wedge, smoothstep(inner - px, inner + px, r));
  em = uGold * (step(inner, r) * (1.0 - smoothstep(0.012, 0.012 + px, arc)) * 0.7 + line(r - inner, 0.03) * 0.8 + line(r - outer + 0.07, 0.05) * 0.9);
  // The wedge that has stopped in front of the cannon lights up while it aims.
  float front = abs(mod(atan(p.x, p.y) + 3.14159, TAU) - 3.14159) / (TAU / n);
  em += vec3(1.0, 0.9, 0.7) * uWheel.w * step(front, 0.5) * step(inner, r) * (0.25 + 0.2 * sin(uTime * 14.0));
  // Bulbs around the rim, turning with it.
  float bulb = 1.0 - smoothstep(0.045, 0.07, length(vec2((fract(s * 3.0) - 0.5) * (TAU / n / 3.0) * r, r - outer + 0.25)));
  em += vec3(1.0, 0.9, 0.6) * bulb * (0.5 + 0.5 * sin(uTime * 3.0 + floor(s * 3.0) * 2.1));
  float cover = 1.0 - smoothstep(outer - px, outer, r);
  // The mark on the floor, in front: whoever stops here faces the cannon.
  vec2 q = vec2(abs(p.x), p.y - outer - 0.12);
  float mark = step(0.0, q.y) * step(q.y, 0.42) * step(q.x, (0.42 - q.y) * 0.75);
  em += uGold * mark * (1.0 - cover) * 1.3;
  return vec4(c, max(cover, mark));
}
vec4 kind(float k, vec2 p, out vec3 em) { if (k < 0.5) return disc(p, em); if (k < 1.5) return board(p, em); return wheel(p, em); }
void main() {
  vec2 p = vW.xz; float r = length(p);
  vec3 em; vec4 c = kind(uKind.x, p, em);
  if (uWipe > 0.0) {
    // The next floor opens from the middle, behind a ring of light.
    vec3 em2; vec4 c2 = kind(uKind.y, p, em2); float edge = uWipe * 7.5, t = 1.0 - smoothstep(edge - 0.05, edge + 0.05, r);
    c = mix(c, c2, t); em = mix(em, em2, t) + uGold * line(r - edge, 0.12) * 2.0 * (1.0 - uWipe);
    c.a = max(c.a, line(r - edge, 0.12) * step(uWipe, 0.999));
  }
  if (c.a < 0.03) discard;
  // The shock of a hit runs across the floor.
  float sr = uShock.z * 9.0, shock = uShock.z >= 0.0 ? line(length(p - uShock.xy) - sr, 0.1 + sr * 0.04) * exp(-uShock.z * 3.2) * uShock.w : 0.0;
  // A sheen towards the audience, like a polished deck.
  vec3 v = normalize(cameraPosition - vW); float sheen = pow(1.0 - v.y, 3.0) * 0.35;
  gl_FragColor = vec4(c.rgb * (hallLight(vW) + sheen) + em * (0.45 + 0.55 * min(1.0, dot(uHall, vec3(0.4)))) + vec3(1.0, 0.85, 0.6) * shock * 1.6, c.a);
}`;

export class Floor {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private u: { uKind: IUniform<Vector2>; uWipe: IUniform<number>; uDisc: IUniform<Vector4>; uAim: IUniform<Vector4>; uCrater: IUniform<Vector4[]>; uShock: IUniform<Vector4>; uFront: IUniform<Vector4>; uBoard: IUniform<Vector4>; uFade: IUniform<number>; uWheel: IUniform<Vector4> };
  private data = new Uint8Array(DATA_W * DATA_H * 4); private tex: DataTexture; private focus: Focus = { x: 0, z: 0, r: 1, heat: 0 };

  constructor(shared: Shared, look: Look) {
    this.tex = new DataTexture(this.data, DATA_W, DATA_H, RGBAFormat);
    this.tex.minFilter = this.tex.magFilter = NearestFilter;
    this.u = { uKind: { value: new Vector2() }, uWipe: { value: 0 }, uDisc: { value: new Vector4(4, 1, 0, 0) }, uAim: { value: new Vector4(0, 0, 1, -1) }, uCrater: { value: Array.from({ length: CRATERS }, () => new Vector4(0, 0, 1, -1)) }, uShock: { value: new Vector4(0, 0, -1, 0) }, uFront: { value: new Vector4() }, uBoard: { value: new Vector4(1, 1, 1, 0) }, uFade: { value: 1 }, uWheel: { value: new Vector4(2, 10, 0, 0) } };
    // Lighter than the studio's floor around it: this is where to look.
    const a = rgb(look.floor[1]).multiplyScalar(1.7), b = rgb(look.step).lerp(rgb(look.floor[1]), 0.35).multiplyScalar(1.5);
    const g = new PlaneGeometry(15, 15); g.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(g, shader(shared, /* glsl */ `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, FRAG,
      { ...this.u, uA: { value: a }, uB: { value: b }, uGold: { value: rgb(look.ring) }, uData: { value: this.tex } }, { alphaToCoverage: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
    this.mesh.position.y = 0.006; this.mesh.frustumCulled = false; this.mesh.renderOrder = -5;
  }

  update(now: Now, plays: Play[]): void {
    const u = this.u, play = plays[now.stage], next = now.gap > 0 ? plays[now.stage + 1] : null, ms = now.at, same = !!next && next.kind === play.kind;
    u.uKind.value.set(KIND[play.kind], KIND[(next ?? play).kind]);
    const open = next ? ramp(0.16, 0.74, now.gap) : 0;
    u.uWipe.value = same ? 0 : open;
    this.data.fill(0);
    for (const [p, t] of [[play, ms], [next, 0]] as [Play | null, number][]) {
      if (!p || (p === next && same)) continue;
      if (p.kind === "disc") u.uDisc.value.set(p.R, (p.meteors?.m ?? p.springs!).pitch * p.R, 0, 0);
      if (p.mines) this.board(p, t);
      if (p.wheel) { const { w, plan } = p.wheel; u.uWheel.value.set(p.R, w.slots.length, w.angle(0, t), p === play && now.party < 0 && w.now(t).part === "aim" ? w.now(t).k : 0); w.slots.forEach((_, s) => { this.data[((DATA_H - 1) * DATA_W + s) * 4] = (plan.elimAt.get(s) ?? Infinity) <= t ? 0 : 255; }); }
    }
    // Two rounds on the same kind of floor: it just changes size.
    if (same && play.kind === "disc") u.uDisc.value.x = play.R + (next!.R - play.R) * open;
    this.tex.needsUpdate = true;

    const aim = play.kind === "disc" && !now.gap && now.party < 0 && play.focus(ms, this.focus);
    u.uAim.value.set(this.focus.x, this.focus.z, this.focus.r, aim ? this.focus.heat : -1);
    const m = play.meteors;
    for (let k = 0; k < CRATERS; k++) u.uCrater.value[k].w = -1;
    u.uFront.value.w = 0;
    if (m) {
      let k = 0;
      for (let i = m.plan.waves.length - 1; i >= 0 && k < CRATERS; i--) {
        const w = m.plan.waves[i], z = m.m.zones[i], n = (ms - w.impactAt) / ROCKETS.POP_EACH;
        if (ms < w.impactAt) continue;
        // The victims fall from the nearest out: the front is as far as the one falling now.
        if (!k && n < w.victims.length) u.uFront.value.set(z.x * play.R, z.z * play.R, z.r * play.R * Math.sqrt((n + 0.5) / w.victims.length), now.party < 0 ? 1 : 0);
        u.uCrater.value[k++].set(z.x * play.R, z.z * play.R, z.r * play.R, (ms - w.impactAt) / 1000);
      }
    }
    let hit = null; for (const h of play.hits) { if (h.t > ms) break; hit = h; }
    if (hit && ms - hit.t < 1500 && !now.calm) u.uShock.value.set(hit.x, hit.z, (ms - hit.t) / 1000, hit.power); else u.uShock.value.z = -1;
  }

  /** One texel per tile: there or gone, in danger, on fire, the one everything turns around. */
  private board(p: Play, ms: number): void {
    const { m, plan, turned } = p.mines!, e = m.epochAt(ms), ep = plan.epochs[e], size = m.size(e), now = m.event(ms), d = this.data;
    this.u.uBoard.value.set(size.wide, size.deep, p.R, turned ? 1 : 0);
    ep.ids.forEach((id, slot) => {
      const k = (Math.floor(slot / plan.cols) * DATA_W + (slot % plan.cols)) * 4, t = plan.elimAt.get(id), gone = t !== undefined && ms >= t;
      d[k] = gone ? 128 : 255; d[k + 1] = gone ? 0 : p.danger(id, ms) * 255; d[k + 2] = gone ? Math.max(0, 1 - (ms - t!) / 480) * 255 : 0;
      d[k + 3] = now && !now.announcing && ms < now.ev.detAt && (now.ev.type === "pine" ? now.ev.host : now.ev.type === "cross" ? m.cross(now.i, ms).over : -1) === id ? 255 : 0;
    });
    // The board blinks out and comes back smaller when the survivors close ranks.
    const next = plan.epochs[e + 1];
    this.u.uFade.value = (e ? 0.2 + 0.8 * ramp(0, BOMBS.RELERP, ms - ep.t) : 1) * (next ? 1 - 0.8 * ramp(next.t - 160, next.t, ms) : 1);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}
