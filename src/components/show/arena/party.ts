// The end: whoever is left takes the podium. The first three stand on steps of
// their place (the first one, crowned); the rest of the winners gather round.
// A function of the ms since everybody could see who won, in step with the
// fanfare: its two opening hits, then fireworks at 1.6, 2.4 and 3.2 s.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Group, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3, type CanvasTexture, type ShaderMaterial } from "three";
import { at, canvasTexture, LIGHT, ramp, sat, shader, solid, Weld, type Shared } from "../../hall/scene/kit";
import { DISPLAY, fitText, type Fonts } from "../../hall/scene/text";
import type { Now } from "./clock";
import type { People } from "./people";

export const PARTY = { dark: 200, walk: 480, landed: 1500, crownFalls: 1600, crown: 2400, volley: 3200, settle: 12000 };
export interface Podium { x: number; y: number; z: number; size: number; }
const STEPS = 3, Y = new Vector3(0, 1, 0);
const ALONE: number[][] = [[0, 0.85, 0.4, 2.1]], PAIR = [[-1.2, 0.9, 0.4, 1.75], [1.3, 0.55, 0.6, 1.5]], THREE = [[0, 0.95, 0.2, 1.7], [-2.05, 0.62, 0.55, 1.45], [2.05, 0.4, 0.75, 1.35]];

/** Where the winner in place `rank` (0 is first) stands, of `count`. */
export function podiumOf(rank: number, count: number, out: Podium): Podium {
  const top = count === 1 ? ALONE : count === 2 ? PAIR : THREE;
  if (rank < top.length) { [out.x, out.y, out.z, out.size] = top[rank]; return out; }
  // The others: a horseshoe behind and beside the podium, open to the audience; a second one further out if they're many.
  const rest = count - STEPS, inner = Math.min(rest, 13), k = rank - STEPS, back = k >= inner, n = back ? rest - inner : inner, f = ((back ? k - inner : k) + 0.5) / n, ang = (62 + 236 * f) * (Math.PI / 180), r = back ? 4.25 : 3.25;
  out.x = Math.sin(ang) * r; out.z = Math.cos(ang) * r * 0.85 - 0.3; out.y = 0; out.size = back ? 0.95 : 1.05;
  return out;
}

export class Party {
  readonly group = new Group();
  /** Where to look, and how far the winners are on their way up (0 to 1). */
  readonly focus = new Vector3(0, 1.7, 0.4); lift = 0;
  private podium: InstancedMesh; private crown: InstancedMesh; private plates: InstancedMesh; private mats: ShaderMaterial[]; private tex: CanvasTexture;
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private pod: Podium = { x: 0, y: 0, z: 0, size: 1 };

  constructor(shared: Shared, fonts: Fonts) {
    // A deep gold: under three follow spots a brighter one burns out to lemon.
    const paint = solid(shared), GOLD = "#c98a00", CREAM = "#fff3d2";
    // A step one unit tall and wide: it's stretched to each place's height.
    const podium = new Weld().add(new CylinderGeometry(0.5, 0.56, 1, 32), at(0, 0.5, 0), GOLD).add(new CylinderGeometry(0.44, 0.44, 0.02, 32), at(0, 1.005, 0), "#0a7f5a").add(new TorusGeometry(0.535, 0.022, 6, 32), at(0, 0.82, 0, { rx: Math.PI / 2 }), CREAM, 0.8).build();
    const crown = new Weld().add(new CylinderGeometry(0.31, 0.27, 0.15, 20, 1, true), at(0, 0.075, 0), GOLD, 0.1);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; crown.add(new CylinderGeometry(0, 0.085, 0.22, 6), at(Math.sin(a) * 0.27, 0.25, Math.cos(a) * 0.27), GOLD, 0.1).add(new SphereGeometry(0.045, 8, 6), at(Math.sin(a) * 0.27, 0.38, Math.cos(a) * 0.27), CREAM, 0.6); }
    crown.add(new SphereGeometry(0.055, 8, 6), at(0, 0.08, 0.29), "#ef4444", 0.5);
    // The place, on the front of each step.
    const sheet = canvasTexture(STEPS * 128, 128); this.tex = sheet.tex;
    fonts.paint(() => {
      const c = sheet.c;
      c.clearRect(0, 0, STEPS * 128, 128);
      for (let k = 0; k < STEPS; k++) { c.beginPath(); c.arc(k * 128 + 64, 64, 58, 0, Math.PI * 2); c.fillStyle = "#fff3d2"; c.fill(); c.lineWidth = 7; c.strokeStyle = "#7a5200"; c.stroke(); c.fillStyle = "#3a2500"; fitText(c, String(k + 1), k * 128 + 64, 64, 800, 84, DISPLAY, 90); }
      sheet.tex.needsUpdate = true;
    });
    const quad = new BufferGeometry();
    quad.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    const plate = shader(shared, /* glsl */ `varying vec2 vUv; varying vec3 vW;
void main() { vUv = (vec2(float(gl_InstanceID), 0.0) + position.xy * 0.5 + 0.5) / vec2(${STEPS}.0, 1.0); vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `${LIGHT} uniform sampler2D uMap; varying vec2 vUv; varying vec3 vW;
void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.5) discard; gl_FragColor = vec4(t.rgb * (0.35 + 0.65 * min(vec3(1.3), hallLight(vW))), 1.0); }`, { uMap: { value: this.tex } });
    this.mats = [paint, plate];
    this.podium = new InstancedMesh(podium, paint, STEPS); this.crown = new InstancedMesh(crown.build(), paint, 1); this.plates = new InstancedMesh(quad, plate, STEPS);
    for (const mesh of [this.podium, this.crown, this.plates]) { mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); }
  }

  /** `first`: the person who came first (-1 if they aren't drawn); `count`: how many won. */
  update(now: Now, count: number, first: number, people: People): void {
    const P = now.party, on = P > PARTY.walk - 120 && count > 0, n = Math.min(STEPS, count);
    this.podium.visible = this.plates.visible = on; this.crown.visible = on && first >= 0 && P > PARTY.crownFalls;
    this.lift = P >= 0 ? ramp(PARTY.walk, PARTY.landed, P) : 0;
    if (!on) return;
    const rise = ramp(PARTY.walk - 120, PARTY.walk + 520, P);
    for (let k = 0; k < n; k++) {
      const d = podiumOf(k, count, this.pod), w = d.size * 1.22, h = Math.max(0.001, d.y * rise);
      this.m.compose(this.p.set(d.x, 0, d.z), this.q.identity(), this.s.set(w, h, w)).toArray(this.podium.instanceMatrix.array, k * 16);
      const r = Math.min(0.24 * d.size, d.y * 0.42);
      this.m.compose(this.p.set(d.x, h * 0.5, d.z + w * 0.568), this.q.identity(), this.s.set(r * rise, r * rise, 1)).toArray(this.plates.instanceMatrix.array, k * 16);
    }
    this.podium.count = this.plates.count = n;
    this.podium.instanceMatrix.needsUpdate = this.plates.instanceMatrix.needsUpdate = true;
    if (first >= 0) {
      // The crown comes down from above and lands with a bounce; then it rides the winner's little hops.
      const size = people.sizeOf(first), d = sat((P - PARTY.crownFalls) / (PARTY.crown - PARTY.crownFalls)), late = P - PARTY.crown;
      const fall = (1 - d) * (1 - d) * 5 + (late > 0 && late < 500 ? Math.abs(Math.sin((late / 500) * Math.PI * 2)) * 0.12 * (1 - late / 500) : 0);
      people.head(first, this.p);
      this.m.compose(this.p.set(this.p.x, this.p.y + (-0.37 + fall) * size, this.p.z + 0.3 * size), this.q.setFromAxisAngle(Y, now.amb * 0.7), this.s.setScalar(size * 1.05)).toArray(this.crown.instanceMatrix.array, 0);
      this.crown.instanceMatrix.needsUpdate = true;
    }
  }
  dispose(): void { for (const m of [this.podium, this.crown, this.plates]) m.geometry.dispose(); for (const m of this.mats) m.dispose(); this.tex.dispose(); }
}
