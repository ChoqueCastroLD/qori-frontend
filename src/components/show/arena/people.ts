// The little people: one instanced mesh for every ticket, on stage, in the air
// or in the stands. Same bean, hands and round face as the bingo's crowd, plus
// what a show asks of them: feet that walk, a body that tumbles and squashes, a
// number on the chest and, over the visitor's own, a marker that never shrinks.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3, type CanvasTexture, type IUniform, type ShaderMaterial } from "three";
import { TAG_GRID, type Faces } from "../../hall/scene/faces";
import { canvasTexture, LIGHT, rgb, shader, type Shared } from "../../hall/scene/kit";
import { DISPLAY, fitText, type Fonts } from "../../hall/scene/text";

/** Height of the top of a head over the feet, for a person of size 1. */
export const HEAD_Y = 1.36, HEAD_R = 0.42;
const NUM_COLS = 16, NUM_W = 128, NUM_H = 64;
/** What a person is doing, as bits of `flags` in `put`. */
export const SEATED = 1, FLYING = 2, TAGGED = 4, WON = 8;

const VERT = /* glsl */ `
${LIGHT}
attribute vec2 aP; attribute vec4 aPos; attribute vec4 aPose; attribute vec4 aMood; attribute vec4 aWho; attribute vec4 aNum; attribute vec4 aAct; attribute vec3 aShirt;
uniform vec2 uWave[2]; uniform float uParty; uniform vec2 uHi; uniform float uMove; uniform float uGrid; uniform vec2 uTagGrid; uniform vec2 uNumGrid; uniform float uRatio;
varying vec3 vN; varying vec3 vCol; varying vec3 vLight; varying vec2 vUv; varying vec2 vTex; varying vec4 vInfo; varying float vPart; varying vec3 vEye;
const float PI = 3.14159265;
float bump(float age, float len) { return age > 0.0 && age < len ? sin(age / len * PI) : 0.0; }
float bit(float f, float n) { return mod(floor(f / n), 2.0); }
vec2 cellUv(vec2 cell, vec2 off, vec2 grid) { vec2 q = (cell + 0.5 + vec2(off.x, -off.y)) / grid; return vec2(q.x, 1.0 - q.y); }
void main() {
  float part = aP.x, side = aP.y, ph = aWho.w, t = uTime, size = aPos.w, sq = aPose.y, gp = aPose.w, gait = aMood.x;
  float isMe = bit(aWho.z, 1.0), lucky = bit(aWho.z, 2.0), seated = bit(aMood.w, 1.0), flying = bit(aMood.w, 2.0), tagged = bit(aMood.w, 4.0), won = bit(aMood.w, 8.0);
  vec3 base = aPos.xyz;
  // What the chat makes them do runs on the hall's own time; the show's moves come worked out from outside.
  float hop = bump(t - aAct.x, 0.62), chA = t - aAct.y, cheer = chA > 0.0 && chA < 2.6 ? 1.0 - smoothstep(1.9, 2.6, chA) : 0.0, say = bump(t - aAct.z, 0.9), hit = bump(t - aAct.w, 0.5);
  float ang = atan(base.x, -base.z), wave = 0.0;
  for (int i = 0; i < 2; i++) wave = max(wave, bump(t - uWave[i].y - abs(ang - uWave[i].x) * 0.8 - ph * 0.12, 0.85));
  wave *= seated;
  float party = uParty * seated * (0.55 + 0.45 * sin(t * 0.7 + ang * 2.0)) * abs(sin(t * 5.0 + ph * 6.283));
  float jump = (hop * 0.42 + cheer * abs(sin(chA * 8.5)) * 0.3 + say * 0.12 + hit * 0.2 + wave * 0.55 + party * 0.3 + sin(t * (1.5 + ph) + ph * 40.0) * 0.012) * uMove + abs(sin(gp)) * 0.07 * gait;
  float arms = clamp(max(max(aPose.z, cheer), max(max(wave, party * 1.2), hop)), 0.0, 1.0);
  float sway = (sin(t * (0.7 + ph * 0.5) + ph * 17.0) * 0.05 * (1.0 - flying) + say * sin(t * 14.0) * 0.12 + sin(t * 43.0 + ph * 50.0) * 0.06 * aMood.y) * uMove + sin(gp) * 0.06 * gait;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])), toCam = normalize(vec3(cameraPosition.x - base.x, 0.0, cameraPosition.z - base.z));
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  // Tumbling: the whole person turns around their middle, in the plane that faces the audience.
  float cs = cos(aPose.x), sn = sin(aPose.x);
  vec3 pivot = base + vec3(0.0, (0.45 * sq + jump) * size, 0.0);
  vec3 w, c; vec2 q = vec2(0.0); float turn = 0.0, billboard = 0.0;
  vN = vec3(0.0, 1.0, 0.0); vUv = position.xy; vTex = vec2(0.0);
  if (part < 0.5) { // body: squashed and stretched from the feet
    float st = sq * (1.0 + (hop + wave) * 0.1 * uMove);
    vec3 p = position * vec3(1.0 / sqrt(st), st, 1.0 / sqrt(st));
    c = base + (p + vec3(0.0, jump, 0.0)) * size + right * (sway * p.y * size);
    vN = normal;
  } else if (part < 1.5) { // hands: by the sides, swinging as they walk, or up in the air
    float up = side > 0.0 ? max(arms, say) : arms;
    c = base + (right * side * mix(0.37, 0.5, up) + vec3(0.0, mix(0.3, 1.0, up) * sq + jump + up * sin(t * 11.0 + ph * 20.0 + side) * 0.05 * uMove, 0.0) + toCam * (0.12 - sin(gp) * side * 0.13 * gait * (1.0 - up)) + right * up * sin(t * 9.0 + ph * 30.0) * 0.06 * uMove + position) * size;
    vN = normal;
  } else if (part > 6.5) { // feet: one forward and one back, lifted in turn
    float lift = max(0.0, cos(gp) * side) * 0.13 * gait, fore = sin(gp) * side * 0.15 * gait + seated * 0.12;
    c = base + (right * side * 0.16 + toCam * (0.06 + fore) + vec3(0.0, 0.055 + lift + jump * 0.9, 0.0) + position * vec3(1.0, 0.65, 1.0)) * size;
    vN = normal;
  } else if (part < 2.5) { // face
    c = base + vec3(0.0, (${(HEAD_Y - HEAD_R).toFixed(2)} * sq + jump + aNum.z * 0.06) * size, 0.0) + right * sway * size * 0.6 + toCam * 0.3 * size;
    turn = sway * 1.6; q = position.xy * vec2(1.0, 1.0 - 0.16 * aNum.z) * ${HEAD_R} * size * (1.0 + 0.12 * (isMe + lucky));
    vTex = cellUv(vec2(mod(aWho.x, uGrid), floor(aWho.x / uGrid)), position.xy * 0.66, vec2(uGrid)); billboard = 1.0;
  } else if (part < 3.5) { // name tag, low on the belly
    c = base + vec3(0.0, (0.1 * sq + jump * 0.5) * size, 0.0) + toCam * 0.4 * size;
    q = position.xy * vec2(0.46, 0.115) * size * (aWho.y >= 0.0 ? tagged : 0.0);
    vTex = cellUv(vec2(mod(aWho.y, uTagGrid.x), floor(aWho.y / uTagGrid.x)), position.xy * 0.5, uTagGrid); billboard = 1.0;
  } else if (part < 4.5) { // the ticket's number, on the chest
    c = base + vec3(0.0, (0.34 * sq + jump * 0.8) * size, 0.0) + toCam * 0.37 * size;
    q = position.xy * vec2(0.27, 0.135) * size;
    vTex = cellUv(vec2(mod(aNum.x, uNumGrid.x), floor(aNum.x / uNumGrid.x)), position.xy * 0.5, uNumGrid); billboard = 1.0;
  } else if (part < 5.5) { // the visitor's marker: the same size on screen however far they are
    c = base + vec3(0.0, (${HEAD_Y.toFixed(2)} * sq + jump + 0.12 + 0.12 * (isMe + lucky)) * size, 0.0) + toCam * 0.3 * size;
    vec3 d = c - pivot; float dx = dot(d, right);
    c = pivot + right * (dx * cs - d.y * sn) + vec3(0.0, dx * sn + d.y * cs, 0.0) + (d - right * dx - vec3(0.0, d.y, 0.0));
    float px = -(viewMatrix * vec4(c, 1.0)).z * uRatio / uScale, numbered = step(1.5, aNum.w);
    vec2 ext = mix(vec2(8.0, 9.0), vec2(21.0, 19.0), numbered) * (seated > 0.5 ? 0.8 : 1.0) * step(0.5, aNum.w);
    w = c + (camRight * position.x * ext.x + camUp * ((position.y + 1.0) * ext.y + 3.0 + 2.0 * sin(t * 4.0 + ph * 9.0) * uMove)) * px;
    vTex = cellUv(vec2(mod(aNum.x, uNumGrid.x), floor(aNum.x / uNumGrid.x)), vec2(position.x * 0.5, (position.y - 0.42) / 0.58 * 0.5), uNumGrid);
  } else { // the soft shadow under them
    float s = size * (1.0 - 0.3 * clamp(jump * 2.0, 0.0, 1.0)) * (1.0 - flying);
    w = base + vec3(position.x * 0.62 * s, 0.02, position.y * 0.62 * s);
  }
  if (part < 4.5 || part > 6.5) {
    vec3 d = c - pivot; float dx = dot(d, right);
    w = pivot + right * (dx * cs - d.y * sn) + vec3(0.0, dx * sn + d.y * cs, 0.0) + (d - right * dx - vec3(0.0, d.y, 0.0));
    if (billboard > 0.5) { float a = turn + aPose.x, c2 = cos(a), s2 = sin(a); w += camRight * (q.x * c2 - q.y * s2) + camUp * (q.x * s2 + q.y * c2); }
    else { float nx = dot(vN, right); vN = right * (nx * cs - vN.y * sn) + vec3(0.0, nx * sn + vN.y * cs, 0.0) + (vN - right * nx - vec3(0.0, vN.y, 0.0)); }
  }
  // Lit where they stand, so a whole person is under the spot or out of it.
  vec3 light = hallLight(base + vec3(0.0, 0.5, 0.0));
  light += vec3(1.0, 0.85, 0.5) * (max(cheer, hop) * 0.5 + aNum.y);
  float dim = uHi.y * (abs(float(gl_InstanceID) - uHi.x) < 0.5 ? -0.5 : 0.62);
  vLight = light * (1.0 - dim);
  vCol = part < 0.5 ? aShirt : part > 6.5 ? aShirt * 0.5 + 0.04 : mix(aShirt, vec3(1.0, 0.9, 0.8), 0.7);
  vInfo = vec4(isMe + lucky * 2.0 + won * 4.0, aNum.w, aMood.z * (0.6 + 0.4 * sin(t * 13.0 + ph * 6.0)), side);
  vPart = part; vEye = cameraPosition - w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  // The marker is never behind anything.
  if (part > 4.5 && part < 5.5) gl_Position.z = -0.96 * gl_Position.w;
}`;

const FRAG = /* glsl */ `
${LIGHT}
uniform sampler2D uFaces; uniform sampler2D uTags; uniform sampler2D uNums;
varying vec3 vN; varying vec3 vCol; varying vec3 vLight; varying vec2 vUv; varying vec2 vTex; varying vec4 vInfo; varying float vPart; varying vec3 vEye;
const vec3 GREEN = vec3(0.012, 0.52, 0.27), GOLD = vec3(1.0, 0.63, 0.01);
void main() {
  vec3 c; float a = 1.0;
  float isMe = mod(vInfo.x, 2.0), lucky = mod(floor(vInfo.x / 2.0), 2.0), won = mod(floor(vInfo.x / 4.0), 2.0);
  if (vPart < 1.5 || vPart > 6.5) {
    vec3 n = normalize(vN);
    // Two tones, darker towards the feet, and a rim of light that lifts them off the floor.
    float lit = (0.42 + 0.58 * smoothstep(-0.25, 0.35, dot(n, KEY))) * (vPart < 0.5 ? 0.62 + 0.6 * vUv.y : 1.0);
    float rim = pow(1.0 - max(dot(n, normalize(vEye)), 0.0), 2.5) * smoothstep(-0.2, 0.5, n.y + 0.3);
    c = (vCol * lit + (vCol * 0.5 + 0.25) * rim * 0.7) * min(vLight, vec3(1.35));
    // About to be hit: they glow red, whatever their shirt.
    c = mix(c, vec3(1.0, 0.16, 0.08) * (0.7 + 0.5 * lit), vInfo.z * 0.6);
  } else if (vPart < 2.5) {
    float r = length(vUv), px = fwidth(r);
    // From the centre out: photo, white rim, then the rings: green is yours, gold a Suertudo or a winner.
    float rings = isMe + lucky, edge = rings > 1.5 ? 1.0 : rings > 0.5 ? 0.9 : 0.8;
    a = 1.0 - smoothstep(edge - px, edge, r);
    vec3 first = isMe > 0.5 ? GREEN * 1.6 : GOLD * 1.3, second = GOLD * 1.3;
    if (won > 0.5) { first = GOLD * 1.5; second = GOLD * 1.5; }
    vec3 photo = texture2D(uFaces, vTex).rgb;
    c = r < 0.72 ? photo : r < 0.8 ? vec3(1.0) : r < 0.9 ? first : second;
    // Faces never go fully dark: they are who we came to see.
    c *= r < 0.8 ? 0.22 + 0.78 * min(vLight, vec3(1.5)) : 0.3 + 0.7 * min(vLight, vec3(1.6));
    c = mix(c, vec3(1.0, 0.2, 0.1), vInfo.z * (r < 0.72 ? 0.3 : 0.85));
  } else if (vPart < 3.5) {
    vec4 t = texture2D(uTags, vTex);
    a = t.a; c = t.rgb * (0.5 + 0.5 * min(vLight, vec3(1.3)));
  } else if (vPart < 4.5) {
    vec4 t = texture2D(uNums, vTex);
    a = t.a; c = t.rgb * (0.45 + 0.55 * min(vLight, vec3(1.3)));
  } else if (vPart < 5.5) {
    float tip = step(abs(vUv.x), (vUv.y + 1.0) * (vInfo.y > 1.5 ? 0.42 : 1.1)) * step(vUv.y, -0.1);
    if (vInfo.y > 1.5) {
      // A green pill with the number, on a pointer.
      vec2 d = abs(vUv - vec2(0.0, 0.42)) - vec2(1.0 - 0.56, 0.0); float sd = length(max(d, 0.0)) - 0.56, px = fwidth(sd);
      float pill = 1.0 - smoothstep(-px, 0.0, sd), text = texture2D(uNums, vTex).r * texture2D(uNums, vTex).a;
      a = max(pill, tip);
      c = mix(mix(vec3(1.0), GREEN * 1.25, smoothstep(0.0, px, -sd - 0.09)), vec3(1.0), text * step(sd, -0.1));
      if (pill < 0.5) c = vec3(1.0);
    } else { a = tip * step(-0.92, vUv.y); c = mix(vec3(1.0), GREEN * 1.7, step(abs(vUv.x) + 0.22, (vUv.y + 1.0) * 1.1) * step(vUv.y, -0.26)); }
  } else {
    float r = length(vUv);
    a = 0.8 * (1.0 - smoothstep(0.3, 1.0, r)); c = vec3(0.0);
  }
  if (a < 0.04) discard;
  gl_FragColor = vec4(c, a);
}`;

/** A person's shape: every part tagged so the shader knows what it is moving. */
function body(detail: boolean): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], tag: number[] = [], v = new Vector3();
  const put = (g: BufferGeometry, part: number, side: number) => {
    const s = g.index ? g.toNonIndexed() : g, p = s.getAttribute("position"), n = s.getAttribute("normal");
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); nor.push(v.x, v.y, v.z); tag.push(part, side); }
    if (s !== g) s.dispose(); g.dispose();
  };
  const quad = (part: number) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); nor.push(0, 0, 1); tag.push(part, 0); } };
  quad(6);
  for (const side of [-1, 1]) put(new SphereGeometry(0.1, detail ? 7 : 5, detail ? 5 : 3), 7, side);
  const profile = [[0, 0.03], [0.25, 0.03], [0.33, 0.1], [0.355, 0.26], [0.31, 0.44], [0.21, 0.58], [0.1, 0.66], [0, 0.68]].map(([x, y]) => new Vector2(x, y));
  put(new LatheGeometry(profile, detail ? 12 : 7), 0, 0);
  for (const side of [-1, 1]) put(new SphereGeometry(0.095, detail ? 8 : 5, detail ? 6 : 4), 1, side);
  quad(3); quad(4); quad(2); quad(5);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aP", new BufferAttribute(new Float32Array(tag), 2));
  return g;
}

export class People {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private pos: InstancedBufferAttribute; private pose: InstancedBufferAttribute; private mood: InstancedBufferAttribute; private who: InstancedBufferAttribute; private num: InstancedBufferAttribute; private act: InstancedBufferAttribute; private shirt: InstancedBufferAttribute;
  private shapes: [InstancedBufferGeometry, InstancedBufferGeometry];
  private u: { uWave: IUniform<Vector2[]>; uParty: IUniform<number>; uHi: IUniform<Vector2>; uMove: IUniform<number>; uGrid: IUniform<number>; uFaces: IUniform; uTags: IUniform; uNums: IUniform; uTagGrid: IUniform<Vector2>; uNumGrid: IUniform<Vector2>; uRatio: IUniform<number> };
  private nums: { c: CanvasRenderingContext2D; tex: CanvasTexture }; private labels: string[] = []; private wave = 0; private paint: () => void;

  constructor(shared: Shared, faces: Faces, fonts: Fonts, calm: boolean, readonly count: number) {
    const n = Math.max(1, count), rows = Math.ceil(n / NUM_COLS), attr = (size: number, fill = 0) => new InstancedBufferAttribute(new Float32Array(n * size).fill(fill), size).setUsage(DynamicDrawUsage);
    this.pos = attr(4); this.pose = attr(4); this.mood = attr(4); this.who = attr(4); this.num = attr(4); this.act = attr(4, -100); this.shirt = attr(3);
    this.nums = canvasTexture(NUM_W * NUM_COLS, NUM_H * rows);
    this.paint = () => {
      const { c, tex } = this.nums;
      c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.lineJoin = "round"; c.lineWidth = 9; c.strokeStyle = "rgba(4,16,12,0.85)"; c.fillStyle = "#ffffff";
      this.labels.forEach((s, i) => {
        const x = (i % NUM_COLS) * NUM_W + NUM_W / 2, y = Math.floor(i / NUM_COLS) * NUM_H + NUM_H / 2;
        c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 ${s.length > 4 ? 34 : s.length > 3 ? 40 : 48}px ${DISPLAY}`;
        c.strokeText(s, x, y + 2); fitText(c, s, x, y, 800, s.length > 4 ? 34 : s.length > 3 ? 40 : 48, DISPLAY, NUM_W - 12);
      });
      tex.needsUpdate = true;
    };
    fonts.paint(this.paint);
    this.u = {
      uWave: { value: [new Vector2(0, -100), new Vector2(0, -100)] }, uParty: { value: 0 }, uHi: { value: new Vector2(-1, 0) }, uMove: { value: calm ? 0.35 : 1 }, uGrid: { value: faces.grid },
      uFaces: { value: faces.faces.tex }, uTags: { value: faces.tags.tex }, uNums: { value: this.nums.tex }, uTagGrid: { value: new Vector2(TAG_GRID[0], TAG_GRID[1]) }, uNumGrid: { value: new Vector2(NUM_COLS, rows) }, uRatio: { value: 1 },
    };
    faces.onGrow = () => { this.u.uGrid.value = faces.grid; this.u.uFaces.value = faces.faces.tex; };
    this.shapes = [false, true].map((detail) => {
      const g = new InstancedBufferGeometry().copy(body(detail) as InstancedBufferGeometry);
      g.setAttribute("aPos", this.pos); g.setAttribute("aPose", this.pose); g.setAttribute("aMood", this.mood); g.setAttribute("aWho", this.who); g.setAttribute("aNum", this.num); g.setAttribute("aAct", this.act); g.setAttribute("aShirt", this.shirt);
      g.instanceCount = count;
      return g;
    }) as [InstancedBufferGeometry, InstancedBufferGeometry];
    this.mesh = new Mesh(this.shapes[1], shader(shared, VERT, FRAG, this.u, { alphaToCoverage: true }));
    this.mesh.frustumCulled = false;
  }

  /** Fewer triangles per person when there are many of them or the phone can't keep up. */
  setDetail(on: boolean): void { this.mesh.geometry = this.shapes[on ? 1 : 0]; }
  /** Who person `i` is. `face` and `tag` are cells of the faces' sheets (tag -1: none). */
  cast(i: number, o: { face: number; tag: number; me: boolean; lucky: boolean; phase: number; label: string; shirt: string }): void {
    const c = rgb(o.shirt);
    this.who.setXYZW(i, o.face, o.tag, (o.me ? 1 : 0) + (o.lucky ? 2 : 0), o.phase); this.shirt.setXYZ(i, c.r, c.g, c.b); this.num.setX(i, i); this.labels[i] = o.label;
    this.who.needsUpdate = this.shirt.needsUpdate = true;
  }
  /** Paints the numbers once everybody is cast. */
  ready(): void { this.paint(); }
  /** Where person `i` is on this frame and what they're doing. `marker`: 0 none, 1 a pointer, 2 a pointer with the number. */
  put(i: number, x: number, y: number, z: number, size: number, tumble: number, squash: number, arms: number, step: number, gait: number, shake: number, danger: number, flags: number, glow: number, up: number, marker: number): void {
    const k = i * 4, p = this.pos.array, q = this.pose.array, m = this.mood.array, n = this.num.array;
    p[k] = x; p[k + 1] = y; p[k + 2] = z; p[k + 3] = size; q[k] = tumble; q[k + 1] = squash; q[k + 2] = arms; q[k + 3] = step;
    m[k] = gait; m[k + 1] = shake; m[k + 2] = danger; m[k + 3] = flags; n[k + 1] = glow; n[k + 2] = up; n[k + 3] = marker;
  }
  /** Sends this frame's places to the card. */
  commit(ratio: number): void { this.pos.needsUpdate = this.pose.needsUpdate = this.mood.needsUpdate = this.num.needsUpdate = true; this.u.uRatio.value = ratio; }

  /** The point just over somebody's head, wherever they are right now. */
  head(i: number, out: Vector3): Vector3 { const s = this.pos.array, k = i * 4; return out.set(s[k], s[k + 1] + (HEAD_Y * this.pose.array[k + 1] + 0.12) * s[k + 3], s[k + 2]); }
  headRadius(i: number): number { return this.pos.array[i * 4 + 3] * HEAD_R; }
  feet(i: number, out: Vector3): Vector3 { const s = this.pos.array, k = i * 4; return out.set(s[k], s[k + 1], s[k + 2]); }
  sizeOf(i: number): number { return this.pos.array[i * 4 + 3]; }

  private touch(i: number, slot: 0 | 1 | 2 | 3, t: number): void { if (i < 0) return; this.act.array[i * 4 + slot] = t; this.act.needsUpdate = true; }
  hop(i: number, t: number): void { this.touch(i, 0, t); }
  cheer(i: number, t: number): void { this.touch(i, 1, t); }
  say(i: number, t: number): void { this.touch(i, 2, t); }
  /** Something thrown at them just landed. */
  hit(i: number, t: number): void { this.touch(i, 3, t); }
  /** A wave around the stands, from that angle (0 is straight behind the stage). */
  startWave(angle: number, t: number): void { this.u.uWave.value[this.wave].set(angle, t); this.wave = 1 - this.wave; }
  /** Per frame: how much the stands party, and who is pointed out (-1: nobody). */
  update(dt: number, party: number, pointed: number): void {
    const u = this.u, on = pointed >= 0 ? 1 : 0;
    if (on) u.uHi.value.x = pointed;
    u.uHi.value.y += (on - u.uHi.value.y) * Math.min(1, dt * 7);
    u.uParty.value = party;
  }
  dispose(): void { for (const g of this.shapes) g.dispose(); this.mesh.material.dispose(); this.nums.tex.dispose(); }
}
