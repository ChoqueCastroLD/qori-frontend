// What every part of the hall shares: a little maths, the uniforms that light
// everything at once, the GLSL they are read with and a way to weld many small
// shapes into one draw call.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, ShaderMaterial, SRGBColorSpace, Vector3, Vector4, type IUniform, type ShaderMaterialParameters } from "three";

export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 at `a`, 1 at `b`, smooth in between (works with a > b too). */
export const ramp = (a: number, b: number, x: number): number => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const outCubic = (t: number): number => 1 - (1 - sat(t)) ** 3;
export const inOut = (t: number): number => { const x = sat(t); return x * x * (3 - 2 * x); };
export const outBack = (t: number, s = 1.7): number => { const x = sat(t) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
/** Eases `cur` towards `to` at `rate` per second, whatever the frame rate. */
export const damp = (cur: number, to: number, rate: number, dt: number): number => to + (cur - to) * Math.exp(-rate * dt);
export function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** A repeatable stream of numbers in [0, 1). */
export function rng(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A hex colour as linear rgb, the space the shaders work in. */
export const rgb = (hex: string | number): Color => new Color(hex);

export const SPOTS = 4;
/** The light of the whole hall. One object: every material reads the same values. */
export interface Shared {
  /** Seconds of ambient life: it never stops, whatever the game does. */
  uTime: IUniform<number>;
  /** How lit the hall is, and in which colour. */
  uHall: IUniform<Color>;
  /** The colour of the letter being called, and how much of it is in the air. */
  uTint: IUniform<Vector4>;
  /** Follow spots: where they land (xyz, radius) and their colour times strength. */
  uSpotPos: IUniform<Vector4[]>; uSpotCol: IUniform<Vector4[]>;
  /** Device pixels that one unit takes at distance 1: the size of point sprites. */
  uScale: IUniform<number>;
}
export const makeShared = (): Shared => ({
  uTime: { value: 0 }, uScale: { value: 800 }, uHall: { value: new Color(1, 1, 1) }, uTint: { value: new Vector4(1, 1, 1, 0) },
  uSpotPos: { value: Array.from({ length: SPOTS }, () => new Vector4(0, -50, 0, 1)) }, uSpotCol: { value: Array.from({ length: SPOTS }, () => new Vector4()) },
});

/** Declarations and the one function that applies the hall's light to a lit colour. */
export const LIGHT = /* glsl */ `
uniform float uTime; uniform float uScale; uniform vec3 uHall; uniform vec4 uTint; uniform vec4 uSpotPos[${SPOTS}]; uniform vec4 uSpotCol[${SPOTS}];
const vec3 KEY = vec3(0.3162, 0.7906, 0.5270);
vec3 spots(vec3 w) { vec3 s = vec3(0.0); for (int i = 0; i < ${SPOTS}; i++) { vec3 d = w - uSpotPos[i].xyz; d.y *= 0.3; s += uSpotCol[i].rgb * (1.0 - smoothstep(uSpotPos[i].w * 0.45, uSpotPos[i].w, length(d))); } return s; }
vec3 hallLight(vec3 w) { return uHall * mix(vec3(1.0), uTint.rgb * 1.5, uTint.a) + spots(w); }
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
`;
const HEAD = "precision highp float;\n";
/** A material of ours: no lights of three, colours out in sRGB. */
export function shader(shared: Shared, vertex: string, fragment: string, uniforms: Record<string, IUniform> = {}, extra: ShaderMaterialParameters = {}): ShaderMaterial {
  return new ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: HEAD + vertex, fragmentShader: HEAD + fragment.replace(/\}\s*$/, "\n#include <colorspace_fragment>\n}"), ...extra });
}

/** The toon look of everything solid: two tones, a rim, a glint, and the hall's
 * light on top. `aCol.a` is how much the surface glows by itself. */
export const solid = (shared: Shared, extra: ShaderMaterialParameters = {}): ShaderMaterial => shader(shared, /* glsl */ `
attribute vec4 aCol; varying vec4 vCol; varying vec3 vN; varying vec3 vW;
void main() {
  #ifdef USE_INSTANCING
  mat4 m = modelMatrix * instanceMatrix;
  #else
  mat4 m = modelMatrix;
  #endif
  vCol = aCol; vec4 w = m * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w;
}`, /* glsl */ `
${LIGHT} varying vec4 vCol; varying vec3 vN; varying vec3 vW;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float lit = 0.4 + 0.6 * smoothstep(-0.2, 0.4, dot(n, KEY));
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float glint = smoothstep(0.9, 0.96, dot(reflect(-KEY, n), v));
  vec3 c = (vCol.rgb * lit + vCol.rgb * rim * 0.5 + glint * 0.22) * hallLight(vW);
  gl_FragColor = vec4(mix(c, vCol.rgb * 1.35, vCol.a), 1.0);
}`, {}, extra);

/** Welds shapes into one geometry with a colour (and glow) per shape. */
export class Weld {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = [];
  private v = new Vector3(); private n3 = new Matrix3();
  add(g: BufferGeometry, m: Matrix4 | null, color: string | number, glow = 0): this {
    const src = g.index ? g.toNonIndexed() : g, p = src.getAttribute("position"), n = src.getAttribute("normal"), c = rgb(color);
    if (m) this.n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      this.v.fromBufferAttribute(p, i); if (m) this.v.applyMatrix4(m); this.pos.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(n, i); if (m) this.v.applyMatrix3(this.n3).normalize(); this.nor.push(this.v.x, this.v.y, this.v.z);
      this.col.push(c.r, c.g, c.b, glow);
    }
    if (src !== g) src.dispose();
    g.dispose();
    return this;
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nor), 3)); g.setAttribute("aCol", new BufferAttribute(new Float32Array(this.col), 4));
    g.computeBoundingSphere();
    return g;
  }
}
const M = new Matrix4();
/** A placement for Weld.add: move, then optionally turn (radians) and stretch. */
export function at(x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number; s?: number | [number, number, number] } = {}): Matrix4 {
  const m = new Matrix4().makeTranslation(x, y, z);
  if (o.ry) m.multiply(M.makeRotationY(o.ry)); if (o.rx) m.multiply(M.makeRotationX(o.rx)); if (o.rz) m.multiply(M.makeRotationZ(o.rz));
  if (o.s !== undefined) { const s = typeof o.s === "number" ? [o.s, o.s, o.s] : o.s; m.multiply(M.makeScale(s[0], s[1], s[2])); }
  return m;
}

/** A canvas to paint on and its texture, in sRGB with mipmaps. */
export function canvasTexture(w: number, h: number, mips = true): { c: CanvasRenderingContext2D; tex: CanvasTexture } {
  const el = document.createElement("canvas"); el.width = w; el.height = h;
  const tex = new CanvasTexture(el);
  tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = mips; tex.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter; tex.anisotropy = 4;
  return { c: el.getContext("2d")!, tex };
}
/** A soft round glow, for additive sprites. */
export function glowTexture(): CanvasTexture {
  const { c, tex } = canvasTexture(64, 64), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.55)"); g.addColorStop(0.6, "rgba(255,255,255,0.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return tex;
}
