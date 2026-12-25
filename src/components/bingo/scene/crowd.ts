// The people in the stands: one instanced mesh, every movement in the vertex
// shader. A person is a bean-shaped body, two hands, a round face that looks at
// the camera, and (for those sitting close) a name tag, their B-I-N-G-O lights
// and, when they are 3, 2 or 1 away, a sign over the head.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Mesh, SphereGeometry, Vector2, Vector3, type IUniform, type ShaderMaterial } from "three";
import { LETTERS, LETTER_COLORS, type Participant } from "../types";
import { DIGITS_ROW, Faces, shirtOf, TAG_GRID, TAGS, type TagKind } from "../../hall/scene/faces";
import { hash, LIGHT, rgb, shader, type Shared } from "../../hall/scene/kit";
import { crowdSize, Seating, type Seat } from "../../hall/scene/seats";

export const CAPACITY = 384;
/** Height of the top of a head over the seat, for a person of size 1. */
const HEAD_Y = 1.36, HEAD_R = 0.42;
/** Tags kept back for winners who sit too far to have one. */
const SPARE_TAGS = 4;

interface Person { id: string; seat: Seat; me: boolean; marks: number; face: string; tag: number; won: boolean; }
/** What a new list changed: how many people the last ball helped, of how many, and who just arrived. */
export interface Change { helped: number; total: number; arrived: number[]; }

const VERT = /* glsl */ `
${LIGHT}
attribute vec2 aP; attribute vec4 aSeat; attribute vec4 aWho; attribute vec4 aGame; attribute vec4 aAct; attribute vec3 aShirt;
uniform vec2 uWave[2]; uniform float uParty; uniform vec2 uRoar; uniform vec2 uHi; uniform float uSigns; uniform float uTense; uniform float uMove; uniform float uGrid; uniform vec2 uTagGrid;
varying vec3 vN; varying vec3 vCol; varying vec3 vLight; varying vec2 vUv; varying vec2 vTex; varying vec4 vInfo; varying float vPart; varying vec3 vEye;
const float PI = 3.14159265;
float bump(float age, float len) { return age > 0.0 && age < len ? sin(age / len * PI) : 0.0; }
vec2 cellUv(vec2 cell, vec2 off, vec2 grid) { vec2 q = (cell + 0.5 + vec2(off.x, -off.y)) / grid; return vec2(q.x, 1.0 - q.y); }
float back(float x) { x = clamp(x, 0.0, 1.0) - 1.0; return 1.0 + 2.7 * x * x * x + 1.7 * x * x; }
void main() {
  float part = aP.x, side = aP.y, ph = aWho.w, t = uTime, miss = aGame.x, star = aGame.w;
  float flags = aWho.z, isMe = mod(flags, 2.0), lucky = mod(floor(flags / 2.0), 2.0), near = mod(floor(flags / 4.0), 2.0), won = mod(floor(flags / 8.0), 2.0);
  float size = aSeat.w * back((t - aGame.z) / 0.5);
  vec3 seat = aSeat.xyz;
  // How worked up they are: it starts at 5 missing.
  float ex = clamp((6.0 - miss) / 5.0, 0.0, 1.0) * uSigns;
  float hop = bump(t - aAct.x, 0.62), chA = t - aAct.y, cheer = chA > 0.0 && chA < 2.6 ? 1.0 - smoothstep(1.9, 2.6, chA) : 0.0, say = bump(t - aAct.z, 0.9), hit = bump(t - aAct.w, 0.5);
  float ang = atan(seat.x, -seat.z), wave = 0.0;
  for (int i = 0; i < 2; i++) wave = max(wave, bump(t - uWave[i].y - abs(ang - uWave[i].x) * 0.8 - ph * 0.12, 0.85));
  float roar = bump(t - uRoar.x - ph * 0.3, 0.6) * uRoar.y;
  float party = uParty * (0.55 + 0.45 * sin(t * 0.7 + ang * 2.0)) * abs(sin(t * 5.0 + ph * 6.283));
  float idle = sin(t * (1.5 + ph) + ph * 40.0) * 0.012 + ex * abs(sin(t * (2.6 + 2.4 * ex) + ph * 9.0)) * 0.085;
  float jump = (hop * 0.42 + cheer * abs(sin(chA * 8.5)) * 0.3 + say * 0.12 + hit * 0.2 + wave * 0.55 + roar * 0.34 + party * 0.3 * (1.0 - star) + star * abs(sin(t * 3.2)) * 0.1) * uMove + idle * uMove;
  float arms = clamp(max(max(cheer, wave), max(max(party * 1.2, hop), max(roar * 1.5, star))), 0.0, 1.0);
  float sway = (sin(t * (0.7 + ph * 0.5) + ph * 17.0) * 0.05 + say * sin(t * 14.0) * 0.12) * uMove;
  vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])), toCam = normalize(vec3(cameraPosition.x - seat.x, 0.0, cameraPosition.z - seat.z));
  vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 w; vN = vec3(0.0, 1.0, 0.0); vUv = position.xy; vTex = vec2(0.0);
  vec3 headC = seat + vec3(0.0, (${(HEAD_Y - HEAD_R).toFixed(2)} + jump) * size, 0.0) + right * sway * size * 0.6 + toCam * 0.3 * size;
  if (part < 0.5) { // body: stretches on the way up
    float st = 1.0 + (hop + wave) * 0.1 * uMove;
    vec3 p = position * vec3(1.0 / sqrt(st), st, 1.0 / sqrt(st));
    w = seat + (p + vec3(0.0, jump, 0.0)) * size + right * (sway * p.y * size);
    vN = normal;
  } else if (part < 1.5) { // hands: by the sides, or up in the air
    float up = side > 0.0 ? max(arms, say) : arms;
    vec3 c = right * side * mix(0.37, 0.5, up) + vec3(0.0, mix(0.3, 1.0, up) + jump + up * sin(t * 11.0 + ph * 20.0 + side) * 0.05 * uMove, 0.0) + toCam * 0.12 + right * up * sin(t * 9.0 + ph * 30.0) * 0.06 * uMove;
    w = seat + (c + position) * size;
    vN = normal;
  } else if (part < 2.5) { // face
    float tilt = sway * 1.6, cs = cos(tilt), sn = sin(tilt);
    vec2 q = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * ${HEAD_R} * size * (1.0 + 0.12 * (isMe + lucky));
    w = headC + camRight * q.x + camUp * q.y;
    float cell = aWho.x;
    vTex = cellUv(vec2(mod(cell, uGrid), floor(cell / uGrid)), position.xy * 0.66, vec2(uGrid));
  } else if (part < 3.5) { // name tag, on the chest
    float show = aWho.y >= 0.0 ? 1.0 : 0.0;
    vec3 c = seat + vec3(0.0, (0.22 + jump * 0.6) * size, 0.0) + toCam * 0.42 * size;
    w = c + (camRight * position.x * 0.5 + camUp * position.y * 0.125) * size * show;
    vTex = cellUv(vec2(mod(aWho.y, uTagGrid.x), floor(aWho.y / uTagGrid.x)), position.xy * 0.5, uTagGrid);
  } else if (part < 4.5) { // their B-I-N-G-O lights
    float show = max(near, step(miss, 5.5)) * uSigns * (1.0 - star);
    w = headC + camUp * 0.58 * size + (camRight * position.x * 0.36 + camUp * position.y * 0.072) * size * show;
  } else if (part < 5.5) { // the sign: 3, 2 or 1 to go
    float show = miss > 0.5 && miss < 3.5 ? uSigns * (1.0 - star) : 0.0;
    float beat = 1.0 + (miss < 1.5 ? 0.14 : 0.05) * sin(t * (miss < 1.5 ? 6.0 : 3.0) + ph * 6.0) * uMove;
    w = headC + camUp * ((miss < 1.5 ? 1.2 : miss < 2.5 ? 1.1 : 1.03) + 0.03 * sin(t * 2.0 + ph * 9.0)) * size + (camRight * position.x + camUp * position.y) * (miss < 1.5 ? 0.5 : miss < 2.5 ? 0.4 : 0.33) * size * show * beat;
    vTex = cellUv(vec2(miss - 1.0, ${DIGITS_ROW}.0), position.xy * 0.62, vec2(uTagGrid.x * 4.0, uTagGrid.y));
  } else { // the soft shadow they sit on
    float s = size * (1.0 - 0.3 * clamp(jump * 2.0, 0.0, 1.0)) * (1.0 - star);
    w = seat + vec3(position.x * 0.62 * s, 0.015, position.y * 0.62 * s);
  }
  // Lit where they sit, so a whole person is under the spot or out of it.
  vec3 light = hallLight(seat + vec3(0.0, 0.5, 0.0));
  light += vec3(1.0, 0.72, 0.35) * ex * ex * uTense * (0.55 + 0.25 * sin(t * 3.0 + ph * 6.0));
  light += vec3(1.0, 0.85, 0.5) * (max(cheer, hop) * 0.5 + star * 0.35 + bump(t - aGame.z, 1.8) * 0.9);
  float dim = uHi.y * (abs(float(gl_InstanceID) - uHi.x) < 0.5 ? -0.5 : 0.62);
  vLight = light * (1.0 - dim);
  vCol = part < 0.5 ? aShirt : mix(aShirt, vec3(1.0, 0.9, 0.8), 0.7);
  vInfo = vec4(isMe + lucky * 2.0 + won * 4.0, aGame.y, miss, side);
  vPart = part; vEye = cameraPosition - w;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const FRAG = /* glsl */ `
${LIGHT}
uniform sampler2D uFaces; uniform sampler2D uTags; uniform vec3 uLetters[5];
varying vec3 vN; varying vec3 vCol; varying vec3 vLight; varying vec2 vUv; varying vec2 vTex; varying vec4 vInfo; varying float vPart; varying vec3 vEye;
const vec3 GREEN = vec3(0.012, 0.52, 0.27), GOLD = vec3(1.0, 0.63, 0.01);
void main() {
  vec3 c; float a = 1.0;
  float isMe = mod(vInfo.x, 2.0), lucky = mod(floor(vInfo.x / 2.0), 2.0), won = mod(floor(vInfo.x / 4.0), 2.0);
  if (vPart < 1.5) {
    vec3 n = normalize(vN);
    // Two tones, darker towards the seat, and a rim of light that lifts them off the step.
    float lit = (0.42 + 0.58 * smoothstep(-0.25, 0.35, dot(n, KEY))) * (vPart < 0.5 ? 0.62 + 0.6 * vUv.y : 1.0);
    float rim = pow(1.0 - max(dot(n, normalize(vEye)), 0.0), 2.5) * smoothstep(-0.2, 0.5, n.y + 0.3);
    c = (vCol * lit + (vCol * 0.5 + 0.25) * rim * 0.7) * min(vLight, vec3(1.35));
  } else if (vPart < 2.5) {
    float r = length(vUv), px = fwidth(r);
    // From the centre out: photo, white rim, then the rings: green is you, gold a Suertudo.
    float rings = isMe + lucky, edge = rings > 1.5 ? 1.0 : rings > 0.5 ? 0.9 : 0.8;
    a = 1.0 - smoothstep(edge - px, edge, r);
    vec3 first = isMe > 0.5 ? GREEN * 1.5 : GOLD * 1.3, second = GOLD * 1.3;
    if (won > 0.5) { first = GOLD * 1.5; second = GOLD * 1.5; }
    vec3 photo = texture2D(uFaces, vTex).rgb;
    c = r < 0.72 ? photo : r < 0.8 ? vec3(1.0) : r < 0.9 ? first : second;
    // Faces never go fully dark: they are who we came to see.
    c *= r < 0.8 ? 0.22 + 0.78 * min(vLight, vec3(1.5)) : 0.3 + 0.7 * min(vLight, vec3(1.6));
  } else if (vPart < 3.5) {
    vec4 t = texture2D(uTags, vTex);
    a = t.a; c = t.rgb * (0.5 + 0.5 * min(vLight, vec3(1.3)));
  } else if (vPart < 4.5) {
    float x = (vUv.x * 0.5 + 0.5) * 5.0, i = floor(x), r = length(vec2((fract(x) - 0.5) * 2.0, vUv.y)) , px = fwidth(r);
    float on = mod(floor(vInfo.y / pow(2.0, i)), 2.0);
    a = 1.0 - smoothstep(mix(0.42, 0.86, on) - px, mix(0.42, 0.86, on), r);
    vec3 col = i < 0.5 ? uLetters[0] : i < 1.5 ? uLetters[1] : i < 2.5 ? uLetters[2] : i < 3.5 ? uLetters[3] : uLetters[4];
    c = mix(vec3(0.1, 0.16, 0.14), col * 1.5, on);
  } else if (vPart < 5.5) {
    float r = length(vUv), px = fwidth(r);
    a = 1.0 - smoothstep(1.0 - px, 1.0, r);
    vec3 col = vInfo.z < 1.5 ? vec3(1.0, 0.13, 0.2) : vInfo.z < 2.5 ? vec3(1.0, 0.42, 0.04) : vec3(1.0, 0.68, 0.02);
    float d = texture2D(uTags, vTex).a;
    c = mix(r < 0.82 ? col * 1.25 : vec3(1.0), vec3(1.0), d);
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
  const profile = [[0, 0], [0.25, 0], [0.33, 0.08], [0.355, 0.26], [0.31, 0.44], [0.21, 0.58], [0.1, 0.66], [0, 0.68]].map(([x, y]) => new Vector2(x, y));
  put(new LatheGeometry(profile, detail ? 12 : 7), 0, 0);
  for (const side of [-1, 1]) put(new SphereGeometry(0.095, detail ? 8 : 5, detail ? 6 : 4), 1, side);
  quad(3); quad(2); quad(4); quad(5);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aP", new BufferAttribute(new Float32Array(tag), 2));
  return g;
}

export class Crowd {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly seating = new Seating();
  private people: (Person | null)[] = [];
  private ids = new Map<string, number>();
  private seat = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  private who = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  private game = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
  private act = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4).fill(-100), 4);
  private shirt = new InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  private shapes: [InstancedBufferGeometry, InstancedBufferGeometry];
  private tags: (string | null)[] = Array.from({ length: TAGS }, () => null);
  private u: { uWave: IUniform<Vector2[]>; uParty: IUniform<number>; uRoar: IUniform<Vector2>; uHi: IUniform<Vector2>; uSigns: IUniform<number>; uTense: IUniform<number>; uMove: IUniform<number>; uGrid: IUniform<number>; uFaces: IUniform; uTags: IUniform; uTagGrid: IUniform<Vector2>; uLetters: IUniform };
  private wave = 0; private hi: string | null = null;
  private count = 0; private big = 1;

  constructor(shared: Shared, private faces: Faces, calm: boolean) {
    this.u = {
      uWave: { value: [new Vector2(0, -100), new Vector2(0, -100)] }, uParty: { value: 0 }, uRoar: { value: new Vector2(-100, 0) }, uHi: { value: new Vector2(-1, 0) },
      uSigns: { value: 0 }, uTense: { value: 0 }, uMove: { value: calm ? 0.35 : 1 }, uGrid: { value: faces.grid }, uFaces: { value: faces.faces.tex }, uTags: { value: faces.tags.tex },
      uTagGrid: { value: new Vector2(TAG_GRID[0], TAG_GRID[1]) }, uLetters: { value: LETTERS.map((l) => rgb(LETTER_COLORS[l])) },
    };
    faces.onGrow = () => { this.u.uGrid.value = faces.grid; this.u.uFaces.value = faces.faces.tex; };
    for (const a of [this.seat, this.who, this.game, this.act, this.shirt]) a.setUsage(DynamicDrawUsage);
    this.shapes = [false, true].map((detail) => {
      const g = new InstancedBufferGeometry().copy(body(detail) as InstancedBufferGeometry);
      g.setAttribute("aSeat", this.seat); g.setAttribute("aWho", this.who); g.setAttribute("aGame", this.game); g.setAttribute("aAct", this.act); g.setAttribute("aShirt", this.shirt);
      g.instanceCount = 0;
      return g;
    }) as [InstancedBufferGeometry, InstancedBufferGeometry];
    const mat = shader(shared, VERT, FRAG, this.u, { alphaToCoverage: true });
    this.mesh = new Mesh(this.shapes[1], mat);
    this.mesh.frustumCulled = false;
  }

  /** Fewer triangles per person when the phone can't keep up. */
  setDetail(on: boolean): void { const g = this.shapes[on ? 1 : 0]; g.instanceCount = this.count; this.mesh.geometry = g; }

  /** Takes a new list. `t` is the ambient time; `live` says the change is one ball's worth, so it is acted out. */
  setPlayers(players: Participant[], meId: string | null, t: number, live: boolean, change: Change): void {
    const first = this.ids.size === 0, seen = new Set<string>(), big = crowdSize(players.length);
    // Not while a winner is on their way to the stage: nobody arrives by then.
    if (big !== this.big) { this.big = big; this.people.forEach((p, i) => { if (p) this.home(i); }); }
    change.helped = 0; change.total = players.length; change.arrived.length = 0;
    for (const p of players) {
      seen.add(p.userId);
      const isMe = p.userId === meId;
      let i = this.ids.get(p.userId), who = i === undefined ? null : this.people[i];
      if (who && who.me !== isMe) { this.remove(i!); who = null; }
      if (!who) {
        const seat = this.seating.seat(p.userId, isMe);
        if (!seat) continue;
        i = this.people.indexOf(null); if (i < 0) i = this.people.length;
        if (i >= CAPACITY) { this.seating.leave(p.userId); continue; }
        who = this.people[i] = { id: p.userId, seat, me: isMe, marks: p.marks, face: "", tag: -1, won: false };
        this.ids.set(p.userId, i);
        if (isMe || this.seating.rank(p.userId) < TAGS - SPARE_TAGS - 1) who.tag = this.takeTag(p.userId);
        this.home(i);
        this.who.setW(i, (hash(p.userId) % 1000) / 1000);
        this.game.setZ(i, first ? -100 : t + (change.arrived.length % 8) * 0.12);
        this.act.setXYZW(i, -100, -100, -100, -100);
        const c = rgb(isMe ? "#10b981" : shirtOf(p.userId)); this.shirt.setXYZ(i, c.r, c.g, c.b);
        if (!first) change.arrived.push(i);
      }
      const n = i!, face = `${p.nickname}|${p.avatarUrl ?? ""}`;
      if (face !== who.face) { who.face = face; this.faces.set(n, p); }
      const won = !!p.won;
      if (won && who.tag < 0) who.tag = this.takeTag(p.userId);
      if (who.tag >= 0) this.faces.name(who.tag, p.nickname, (won ? "won" : isMe ? "me" : "plain") as TagKind);
      if (p.marks > who.marks && live) { change.helped++; this.act.setX(n, t + ((hash(p.userId) >> 4) % 100) / 400); }
      who.marks = p.marks; who.won = won;
      this.who.setXYZ(n, n, who.tag, (isMe ? 1 : 0) + (p.suertudo ? 2 : 0) + (who.tag >= 0 ? 4 : 0) + (won ? 8 : 0));
      this.game.setX(n, 25 - p.marks); this.game.setY(n, LETTERS.reduce((m, l, k) => m + (p.bestLetters.includes(l) ? 1 << k : 0), 0));
    }
    for (const [id, i] of this.ids) if (!seen.has(id)) this.remove(i);
    this.count = this.people.length;
    this.mesh.geometry.instanceCount = this.count;
    for (const a of [this.seat, this.who, this.game, this.act, this.shirt]) a.needsUpdate = true;
  }
  private takeTag(id: string): number { const k = this.tags.indexOf(null); if (k >= 0) this.tags[k] = id; return k; }
  private remove(i: number): void {
    const p = this.people[i];
    if (!p) return;
    this.ids.delete(p.id); this.seating.leave(p.id); this.faces.drop(i); this.people[i] = null;
    if (p.tag >= 0) this.tags[p.tag] = null;
    this.seat.setW(i, 0); this.seat.needsUpdate = true;
  }

  indexOf(id: string | null): number { return id === null ? -1 : this.ids.get(id) ?? -1; }
  get size(): number { return this.ids.size; }
  /** Where person `i` sits. */
  seatOf(i: number): Seat | null { return this.people[i]?.seat ?? null; }
  /** Somebody's seat, any: the `k`-th person going round. Null in an empty hall. */
  anySeat(k: number): Seat | null { const n = this.people.length; for (let j = 0; j < n; j++) { const p = this.people[(k + j) % n]; if (p) return p.seat; } return null; }
  /** Ids of those marked as winners, the visitor first. */
  winners(out: number[]): number[] { out.length = 0; this.people.forEach((p, i) => { if (p?.won) { if (p.me) out.unshift(i); else out.push(i); } }); return out; }
  isMe(i: number): boolean { return !!this.people[i]?.me; }
  /** The one with the fewest numbers missing, and how many that is. */
  closest(): { i: number; missing: number } { let i = -1, m = 0; this.people.forEach((p, k) => { if (p && p.marks > m) { m = p.marks; i = k; } }); return { i, missing: 25 - m }; }
  /** Puts a person somewhere else than their seat (the stage, for a winner), or back with `home`. */
  place(i: number, x: number, y: number, z: number, size: number, star: number): void { this.seat.setXYZW(i, x, y, z, size); this.game.setW(i, star); this.seat.needsUpdate = true; this.game.needsUpdate = true; }
  home(i: number): void { const p = this.people[i]; if (p) this.place(i, p.seat.x, p.seat.y, p.seat.z, this.big * (p.me ? 1.18 : 1), 0); }
  /** The point just over somebody's head, wherever they are right now. */
  head(i: number, out: Vector3): Vector3 { const s = this.seat.array, k = i * 4; return out.set(s[k], s[k + 1] + (HEAD_Y + 0.12) * s[k + 3], s[k + 2]); }
  headRadius(i: number): number { return this.seat.array[i * 4 + 3] * HEAD_R; }

  private touch(i: number, slot: 0 | 1 | 2 | 3, t: number): void { if (i < 0) return; this.act.array[i * 4 + slot] = t; this.act.needsUpdate = true; }
  hop(i: number, t: number): void { this.touch(i, 0, t); }
  cheer(i: number, t: number): void { this.touch(i, 1, t); }
  say(i: number, t: number): void { this.touch(i, 2, t); }
  /** Something thrown at them just landed. */
  hit(i: number, t: number): void { this.touch(i, 3, t); }
  /** A wave around the stands, from where `i` sits (or from the left end). */
  startWave(i: number, t: number): void {
    const s = this.seatOf(i), w = this.u.uWave.value[this.wave];
    this.wave = 1 - this.wave;
    w.set(s ? s.a : -2.2, t);
  }
  /** Everybody reacts at once, as loud as `amount` (0 to 1). */
  roar(t: number, amount: number): void { this.u.uRoar.value.set(t, amount); }
  highlight(id: string | null): void { this.hi = id; }
  /** Per frame: the mood of the stands. */
  update(dt: number, o: { party: number; signs: number; tense: number }): void {
    const u = this.u, i = this.indexOf(this.hi), on = i >= 0 ? 1 : 0;
    if (on) u.uHi.value.x = i;
    u.uHi.value.y += (on - u.uHi.value.y) * Math.min(1, dt * 7);
    u.uParty.value = o.party; u.uSigns.value = o.signs; u.uTense.value = o.tense;
  }
  forEach(fn: (i: number, id: string) => void): void { for (const [id, i] of this.ids) fn(i, id); }
  dispose(): void { for (const g of this.shapes) g.dispose(); this.mesh.material.dispose(); }
}
