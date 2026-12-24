// What the set says in words: the marquee over the stage, with the round being
// played, and the board at the foot of the stage that counts how many tickets
// are left. Both are part of the studio, so the panels don't have to say it.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Group, Mesh, Points, type CanvasTexture, type IUniform, type ShaderMaterial } from "three";
import type { ShowStage } from "../../../lib/fair/show";
import { GAME_LABEL } from "../../../lib/format";
import { at, canvasTexture, LIGHT, shader, solid, Weld, type Shared } from "../../hall/scene/kit";
import { RIG, SIGN } from "../../hall/scene/stage";
import { DISPLAY, fitText, roundRect, TEXT, type Fonts } from "../../hall/scene/text";
import type { Now } from "./clock";

const W = 8.4, H = 1.9, PX_W = 1024, PX_H = 232, BULBS_X = 26, BULBS_Y = 6;
const FACE_V = /* glsl */ `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** A lit screen: it shows its picture whatever the hall's light, a little dimmer in the dark. */
const FACE_F = /* glsl */ `${LIGHT} uniform sampler2D uMap; uniform float uGlow; varying vec2 vUv; varying vec3 vW;
void main() { vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb * (0.5 + 0.5 * min(1.0, dot(uHall, vec3(0.4)))) * uGlow, 1.0); }`;
const quad = (w: number, h: number): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-w, -h, 0, w, -h, 0, w, h, 0, -w, -h, 0, w, h, 0, -w, h, 0]), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
  return g;
};

/** The final's badge: a five-pointed star. */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let k = 0; k < 10; k++) { const d = k % 2 ? r * 0.43 : r, a = (k / 10) * Math.PI * 2 - Math.PI / 2; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  c.closePath(); c.fill();
}

/** The round on stage, in lights, where the bingo has its letters. */
export class Marquee {
  readonly group = new Group();
  /** How bright it burns (1 is lit) and how fast its bulbs chase. */
  readonly glow: IUniform<number> = { value: 1 }; readonly chase: IUniform<number> = { value: 0 };
  private panel = new Group(); private mats: ShaderMaterial[] = []; private sheet: { c: CanvasRenderingContext2D; tex: CanvasTexture }; private key = ""; private want = "";
  private pages = new Map<string, [string, string, string]>();

  constructor(shared: Shared, fonts: Fonts, stages: ShowStage[], calm: boolean) {
    stages.forEach((s, i) => this.pages.set(`s${i}`, [s.isFinale ? "star" : String(i + 1), s.isFinale ? "La final" : `Ronda ${i + 1} de ${stages.length}`, GAME_LABEL[s.game] ?? "Sorteo"]));
    this.pages.set("win", ["star", "Fin del sorteo", "¡Felicidades!"]);
    const keep = (m: ShaderMaterial) => { this.mats.push(m); return m; }, paint = keep(solid(shared));
    const frame = new Weld().add(new BoxGeometry(W + 0.36, H + 0.36, 0.3), at(0, 0, -0.17), "#c98f00").add(new BoxGeometry(W + 0.1, H + 0.1, 0.32), at(0, 0, -0.165), "#1a1206");
    this.panel.add(new Mesh(frame.build(), paint));
    const cables = new Weld();
    for (const dx of [-3.2, 3.2]) cables.add(new CylinderGeometry(0.022, 0.022, RIG.y - SIGN.y - H / 2, 4), at(dx, (RIG.y + SIGN.y + H / 2) / 2, SIGN.z - 0.17), "#1c2a26");
    this.group.add(new Mesh(cables.build(), paint));
    this.sheet = canvasTexture(PX_W, PX_H);
    fonts.paint(() => this.paint());
    const face = new Mesh(quad(W / 2, H / 2), keep(shader(shared, FACE_V, FACE_F, { uMap: { value: this.sheet.tex }, uGlow: this.glow })));
    this.panel.add(face);
    // Bulbs all around, numbered along the border so the chase runs round.
    const pos: number[] = [], tag: number[] = [], hw = W / 2 + 0.09, hh = H / 2 + 0.09;
    for (let k = 0; k < BULBS_X; k++) { const x = -hw + ((k + 0.5) / BULBS_X) * hw * 2; pos.push(x, hh, 0.02, -x, -hh, 0.02); tag.push(k, BULBS_X + BULBS_Y + k); }
    for (let k = 0; k < BULBS_Y; k++) { const y = hh - ((k + 0.5) / BULBS_Y) * hh * 2; pos.push(hw, y, 0.02, -hw, -y, 0.02); tag.push(BULBS_X + k, BULBS_X * 2 + BULBS_Y + k); }
    const b = new BufferGeometry();
    b.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); b.setAttribute("aB", new BufferAttribute(new Float32Array(tag), 1));
    const bulbs = new Points(b, keep(shader(shared, /* glsl */ `${LIGHT} attribute float aB; uniform float uGlow; uniform float uChase; uniform float uCalm; varying float vOn;
void main() {
  float walk = step(0.5, fract((aB - floor(uTime * 2.2 * (1.0 - uCalm))) / 3.0 + 0.17));
  vOn = min(uGlow, 1.0) * mix(0.3 + 0.7 * walk, 1.0, clamp(max(uGlow - 1.0, uChase), 0.0, 1.0));
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_PointSize = uScale * 0.3 / -mv.z; gl_Position = projectionMatrix * mv;
}`, /* glsl */ `varying float vOn;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float core = 1.0 - smoothstep(0.3, 0.42, r), halo = pow(max(0.0, 1.0 - r), 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * (core * (0.25 + 0.9 * vOn) + halo * vOn * 0.7), 1.0); }`,
      { uGlow: this.glow, uChase: this.chase, uCalm: { value: calm ? 1 : 0 } }, { transparent: true, depthWrite: false, blending: AdditiveBlending })));
    bulbs.frustumCulled = false;
    this.panel.add(bulbs);
    this.panel.position.set(0, SIGN.y, SIGN.z);
    this.group.add(this.panel);
  }

  private paint(): void {
    const page = this.pages.get(this.want);
    if (!page) return;
    const { c, tex } = this.sheet, [badge, small, big] = page, g = c.createLinearGradient(0, 0, 0, PX_H), gold = c.createLinearGradient(0, 40, 0, PX_H - 30);
    g.addColorStop(0, "#12241d"); g.addColorStop(1, "#06100c"); c.fillStyle = g; c.fillRect(0, 0, PX_W, PX_H);
    gold.addColorStop(0, "#fff6c9"); gold.addColorStop(0.5, "#ffd23f"); gold.addColorStop(1, "#f59e0b");
    // The round's number in a gold disc; a star for the final.
    c.beginPath(); c.arc(120, PX_H / 2, 78, 0, Math.PI * 2); c.fillStyle = gold; c.fill();
    c.fillStyle = "#3a2500";
    if (badge === "star") star(c, 120, PX_H / 2, 56);
    else fitText(c, badge, 120, PX_H / 2, 800, 120, DISPLAY, 110);
    const x = 228 + (PX_W - 228 - 30) / 2, room = PX_W - 228 - 44;
    c.fillStyle = "#ffd76a"; c.letterSpacing = "6px"; fitText(c, small.toUpperCase(), x, 62, 700, 40, TEXT, room); c.letterSpacing = "0px";
    c.fillStyle = "#ffffff"; fitText(c, big.toUpperCase(), x, 148, 800, 96, DISPLAY, room);
    tex.needsUpdate = true; this.key = this.want;
  }

  update(now: Now, rounds: number): void {
    // It flips to the next round halfway through the pause, and to the winners as the party starts.
    const turning = now.gap > 0 ? Math.min(1, Math.abs(now.gap - 0.5) / 0.1) : now.party >= 0 ? Math.min(1, Math.abs(now.party - 240) / 200) : 1;
    this.want = now.party >= 240 ? "win" : `s${Math.min(rounds - 1, now.stage + (now.gap > 0.5 ? 1 : 0))}`;
    if (this.want !== this.key) this.paint();
    this.panel.scale.y = now.calm ? 1 : 0.02 + 0.98 * turning;
  }
  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh || o instanceof Points) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); this.sheet.tex.dispose(); }
}

/** How many are left, on a lit board leaning back at the foot of the stage. */
export class Scoreboard {
  readonly group = new Group();
  private mats: ShaderMaterial[]; private sheet: { c: CanvasRenderingContext2D; tex: CanvasTexture }; private shownN = -1; private n = 0; private badge = "1"; private shownBadge = ""; private glow: IUniform<number> = { value: 1 }; private changed = -10;

  constructor(shared: Shared, fonts: Fonts) {
    const paint = solid(shared);
    this.sheet = canvasTexture(512, 144);
    fonts.paint(() => this.paint());
    const body = new Mesh(new Weld().add(new BoxGeometry(3.3, 0.94, 0.16), at(0, 0, -0.09), "#c98f00").add(new BoxGeometry(3.16, 0.8, 0.18), at(0, 0, -0.085), "#0b1512").add(new BoxGeometry(3.3, 0.1, 0.5), at(0, -0.44, -0.3), "#1a1206").build(), paint);
    const face = new Mesh(quad(1.56, 0.39), shader(shared, FACE_V, FACE_F, { uMap: { value: this.sheet.tex }, uGlow: this.glow }));
    face.position.z = 0.012;
    this.mats = [paint, face.material];
    const tilt = new Group(); tilt.add(body, face); tilt.rotation.x = -0.72; tilt.position.y = 0.42;
    this.group.add(tilt);
    this.group.traverse((o) => { o.frustumCulled = false; });
  }
  private paint(): void {
    const { c, tex } = this.sheet, n = this.n, gold = c.createLinearGradient(0, 20, 0, 124);
    c.fillStyle = "#07120e"; c.fillRect(0, 0, 512, 144);
    // The same badge as the marquee's: which round this is, for when the camera is too close to see up there.
    gold.addColorStop(0, "#fff6c9"); gold.addColorStop(0.5, "#ffd23f"); gold.addColorStop(1, "#f59e0b");
    c.beginPath(); c.arc(66, 72, 50, 0, Math.PI * 2); c.fillStyle = gold; c.fill(); c.fillStyle = "#3a2500";
    if (this.badge) fitText(c, this.badge, 66, 72, 800, 76, DISPLAY, 70); else star(c, 66, 72, 36);
    c.fillStyle = "#8fe6c4"; c.letterSpacing = "4px"; fitText(c, n === 1 ? "QUEDA" : "QUEDAN", 214, 74, 700, 40, TEXT, 176); c.letterSpacing = "0px";
    roundRect(c, 316, 16, 182, 112, 22); c.fillStyle = "#10b981"; c.fill();
    c.fillStyle = "#ffffff"; fitText(c, String(n), 407, 72, 800, 100, DISPLAY, 160);
    tex.needsUpdate = true; this.shownN = n; this.shownBadge = this.badge;
  }
  /** `left`: tickets still in; `round`: which one is on, from 1 (0: the final). `x`, `z`: where it stands, and how big, by the stage it's in front of. */
  update(now: Now, left: number, round: number, x: number, z: number, size: number): void {
    const was = this.shownN;
    this.n = left; this.badge = round ? String(round) : "";
    if (left !== was || this.badge !== this.shownBadge) this.paint();
    if (left !== was && was >= 0 && !now.jumped) this.changed = now.amb;
    // Every fall knocks it: a flash and a little jump.
    const pop = now.calm ? 0 : Math.exp(-(now.amb - this.changed) * 5);
    this.glow.value = 1 + 0.9 * pop;
    this.group.position.set(x, 0, z); this.group.rotation.y = Math.atan2(-x, 9 - z) * 0.6; this.group.scale.setScalar(size * (1 + 0.1 * pop));
  }
  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); this.sheet.tex.dispose(); }
}
