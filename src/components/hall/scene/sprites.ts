// Flat things that face the camera: glows and flares that stand in for bloom,
// the emojis people throw from the chat, and the big number that counts the
// last seconds of the lobby.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, Vector4, type CanvasTexture, type IUniform, type ShaderMaterial, type Vector3 } from "three";
import { canvasTexture, shader, type Shared } from "./kit";
import { DISPLAY, type Fonts } from "./text";

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);
const MAX_GLOWS = 64;

/** Additive sprites, placed again every frame by whoever needs light somewhere. */
export class Glows {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private at = new InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 4), 4); private tone = new InstancedBufferAttribute(new Float32Array(MAX_GLOWS * 4), 4);
  private n = 0;
  /** `grounded`: they fade out as they reach the floor. A big one near it would be cut by it in a straight line. */
  constructor(shared: Shared, grounded = false) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(QUAD, 3)); g.setAttribute("aAt", this.at.setUsage(DynamicDrawUsage)); g.setAttribute("aTone", this.tone.setUsage(DynamicDrawUsage));
    this.mesh = new Mesh(g, shader(shared, /* glsl */ `attribute vec4 aAt; attribute vec4 aTone; varying vec2 vP; varying vec4 vTone; varying float vY;
void main() {
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vP = position.xy; vTone = aTone;
  vec3 w = aAt.xyz + (r * position.x + u * position.y) * aAt.w; vY = w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`, /* glsl */ `uniform float uTime; varying vec2 vP; varying vec4 vTone; varying float vY;
void main() {
  float k = max(0.0, 1.0 - length(vP));
#ifdef GROUNDED
  k *= smoothstep(-0.05, 1.1, vY);
#endif
  float soft = k * k * sqrt(k);
  // With a shape, the glow gets rays that turn slowly: a flare.
  if (vTone.a > 0.01) { float a = atan(vP.y, vP.x) + uTime * 0.25, c4 = cos(a * 4.0), c2 = cos(a * 2.0 + 0.6); c4 *= c4; c4 *= c4; c4 *= c4; c4 *= c4; c2 *= c2; c2 *= c2; c2 *= c2; c2 *= c2; c2 *= c2; soft += (c4 * c4 * k * sqrt(k) + c2 * c2 * k) * vTone.a; }
  gl_FragColor = vec4(vTone.rgb * soft, 1.0);
}`, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending, defines: grounded ? { GROUNDED: "" } : {} }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  begin(): void { this.n = 0; }
  /** `shape`: 0 a soft glow, up to 1 a flare with rays. */
  add(p: { x: number; y: number; z: number }, size: number, c: Color, strength: number, shape = 0): void {
    if (this.n >= MAX_GLOWS || strength <= 0.003 || size <= 0) return;
    this.at.setXYZW(this.n, p.x, p.y, p.z, size); this.tone.setXYZW(this.n, c.r * strength, c.g * strength, c.b * strength, shape); this.n++;
  }
  end(): void { this.mesh.geometry.instanceCount = this.n; this.at.needsUpdate = true; this.tone.needsUpdate = true; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** A ring of light that opens: a strip, so only the ring itself is drawn. */
export class Ring {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private u: { uAt: IUniform<Vector4>; uTone: IUniform<Color> } = { uAt: { value: new Vector4() }, uTone: { value: new Color(0, 0, 0) } };
  constructor(shared: Shared) {
    const pos: number[] = [], SEG = 48;
    for (let s = 0; s < SEG; s++) { const a = (s / SEG) * Math.PI * 2, b = ((s + 1) / SEG) * Math.PI * 2; for (const [t, e] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) pos.push(Math.cos(t), Math.sin(t), e); }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    this.mesh = new Mesh(g, shader(shared, /* glsl */ `uniform vec4 uAt; varying float vE;
void main() {
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vE = position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(uAt.xyz + (r * position.x + u * position.y) * uAt.w * (0.86 + 0.14 * position.z), 1.0);
}`, /* glsl */ `uniform vec3 uTone; varying float vE;
void main() { float k = 1.0 - abs(vE * 2.0 - 1.0); gl_FragColor = vec4(uTone * k * k, 1.0); }`, this.u, { transparent: true, depthWrite: false, blending: AdditiveBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  /** Shows it around `p` with this radius; a strength of 0 hides it. */
  set(p: Vector3, radius: number, c: Color, strength: number): void {
    this.mesh.visible = strength > 0.003;
    this.u.uAt.value.set(p.x, p.y, p.z, radius); this.u.uTone.value.copy(c).multiplyScalar(strength);
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

const THROWS = 48, CELLS = 4;
/** Seconds an emoji takes to get where it's going. */
export const THROW = 1.35;

/** The emojis from the chat: each one flies in an arc and pops where it lands. */
export class Emojis {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private from = new BufferAttribute(new Float32Array(THROWS * 3), 3); private to = new BufferAttribute(new Float32Array(THROWS * 3), 3); private info = new BufferAttribute(new Float32Array(THROWS * 3).fill(-100), 3);
  private sheet: { c: CanvasRenderingContext2D; tex: CanvasTexture }; private known: string[] = []; private next = 0;
  constructor(shared: Shared) {
    this.sheet = canvasTexture(CELLS * 96, CELLS * 96);
    const g = new BufferGeometry();
    g.setAttribute("position", this.from.setUsage(DynamicDrawUsage)); g.setAttribute("aTo", this.to.setUsage(DynamicDrawUsage)); g.setAttribute("aInfo", this.info.setUsage(DynamicDrawUsage));
    this.points = new Points(g, shader(shared, /* glsl */ `uniform float uTime; uniform float uScale; attribute vec3 aTo; attribute vec3 aInfo; varying vec3 vI;
void main() {
  float k = (uTime - aInfo.x) / ${THROW.toFixed(2)}, f = clamp(k, 0.0, 1.0), e = f * f * (3.0 - 2.0 * f);
  vec3 mid = mix(position, aTo, 0.5) + vec3(0.0, 2.2 + aInfo.z * 2.0, 0.0), p = mix(mix(position, mid, e), mix(mid, aTo, e), e);
  // It pops in, flies, and bursts a little bigger as it fades.
  float grow = min(1.0, k * 7.0), end = max(0.0, k - 1.0) / 0.25, alive = k > 0.0 && end < 1.0 ? 1.0 : 0.0;
  vI = vec3(aInfo.y, 1.0 - end, sin(uTime * 5.0 + aInfo.z * 30.0) * 0.25);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = min(160.0, 0.95 * uScale / -mv.z * grow * (1.0 + end * 0.8)) * alive; gl_Position = projectionMatrix * mv;
}`, /* glsl */ `uniform sampler2D uMap; varying vec3 vI;
void main() {
  vec2 q = gl_PointCoord - 0.5; float c = cos(vI.z), s = sin(vI.z); q = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * 1.3;
  if (abs(q.x) > 0.5 || abs(q.y) > 0.5) discard;
  vec4 t = texture2D(uMap, (vec2(mod(vI.x, ${CELLS}.0), floor(vI.x / ${CELLS}.0)) + q + 0.5) / ${CELLS}.0);
  gl_FragColor = vec4(t.rgb, t.a * vI.y);
}`, { uMap: { value: this.sheet.tex } }, { transparent: true, depthWrite: false, depthTest: false }));
    this.sheet.tex.flipY = false;
    this.points.frustumCulled = false; this.points.renderOrder = 20;
  }
  private cell(emoji: string): number {
    let i = this.known.indexOf(emoji);
    if (i >= 0) return i;
    // The sheet has room for sixteen different ones: after that the oldest gives up its place.
    i = this.known.length < CELLS * CELLS ? this.known.push(emoji) - 1 : (this.next++ % (CELLS * CELLS));
    this.known[i] = emoji;
    const { c, tex } = this.sheet, x = (i % CELLS) * 96, y = Math.floor(i / CELLS) * 96;
    c.clearRect(x, y, 96, 96); c.textAlign = "center"; c.textBaseline = "middle";
    c.font = '72px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    c.fillText(emoji, x + 48, y + 52);
    tex.needsUpdate = true;
    return i;
  }
  private slot = 0;
  fly(emoji: string, from: Vector3, to: Vector3, amb: number, seed: number): void {
    const i = this.slot; this.slot = (this.slot + 1) % THROWS;
    this.from.setXYZ(i, from.x, from.y, from.z); this.to.setXYZ(i, to.x, to.y, to.z); this.info.setXYZ(i, amb, this.cell(emoji), seed);
    this.from.needsUpdate = true; this.to.needsUpdate = true; this.info.needsUpdate = true;
  }
  dispose(): void { this.points.geometry.dispose(); this.points.material.dispose(); this.sheet.tex.dispose(); }
}

/** The last ten seconds before the draw, counted in the hall itself. */
export class Countdown {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private u: { uN: IUniform<number>; uSize: IUniform<number>; uShow: IUniform<number> } = { uN: { value: 0 }, uSize: { value: 1 }, uShow: { value: 0 } };
  private tex: CanvasTexture;
  constructor(shared: Shared, fonts: Fonts, at: Vector3, private calm: boolean) {
    const { c, tex } = canvasTexture(5 * 256, 2 * 256);
    this.tex = tex;
    fonts.paint(() => {
      c.clearRect(0, 0, 1280, 512);
      for (let n = 1; n <= 10; n++) {
        const x = ((n - 1) % 5) * 256 + 128, y = Math.floor((n - 1) / 5) * 256 + 128, g = c.createLinearGradient(0, -90, 0, 90);
        g.addColorStop(0, "#fff6c9"); g.addColorStop(0.5, "#ffd23f"); g.addColorStop(1, "#f59e0b");
        c.lineJoin = "round"; c.lineWidth = 22; c.strokeStyle = "#3a2500"; c.font = `800 200px ${DISPLAY}`; c.textAlign = "center"; c.textBaseline = "middle";
        const s = String(n), k = Math.min(1, 210 / c.measureText(s).width);
        c.save(); c.translate(x, y + 8); c.scale(k, 1); c.strokeText(s, 0, 0); c.fillStyle = g; c.fillText(s, 0, 0); c.restore();
      }
      tex.needsUpdate = true;
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(QUAD, 3));
    this.mesh = new Mesh(g, shader(shared, /* glsl */ `uniform float uSize; uniform float uN; varying vec2 vUv;
void main() {
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float i = uN - 1.0;
  vUv = (vec2(mod(i, 5.0), floor(i / 5.0)) + vec2(position.x, -position.y) * 0.5 + 0.5) / vec2(5.0, 2.0);
  gl_Position = projectionMatrix * viewMatrix * vec4((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + (r * position.x + u * position.y) * uSize, 1.0);
}`, /* glsl */ `uniform sampler2D uMap; uniform float uShow; varying vec2 vUv;
void main() { vec4 t = texture2D(uMap, vec2(vUv.x, 1.0 - vUv.y)); gl_FragColor = vec4(t.rgb * 1.1, t.a * uShow); }`, { ...this.u, uMap: { value: tex } }, { transparent: true, depthWrite: false }));
    this.mesh.position.copy(at); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  /** `left` is ms until the draw. Returns how hard this second just hit, 0 to 1, for whoever wants to pulse with it. */
  update(left: number): number {
    const on = left > 0 && left <= 10000;
    this.mesh.visible = on;
    if (!on) return 0;
    const n = Math.ceil(left / 1000), into = (n * 1000 - left) / 1000, hit = Math.exp(-into * 6);
    this.u.uN.value = n; this.u.uShow.value = Math.min(1, into * 8) * Math.min(1, (1 - into) * 6 + 0.2);
    this.u.uSize.value = 1.55 * (this.calm ? 1 : 1 + 0.35 * hit);
    return hit;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.tex.dispose(); }
}
