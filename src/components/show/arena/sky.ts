// What comes down on the round stage: the meteor of the meteor shower, with its
// glint in the sky before and its tail on the way, and, for the games of old
// raffles, the spring that pops under whoever the light picked.
import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, Mesh, TorusGeometry, Vector3, Vector4, type IUniform, type ShaderMaterial } from "three";
import { at, outBack, ramp, rgb, sat, shader, solid, Weld, type Shared } from "../../hall/scene/kit";
import type { Glows } from "../../hall/scene/sprites";
import type { Now } from "./clock";
import type { Focus, Play } from "./plays";

/** Where meteors come from, relative to where they land: high, from the audience's left and from behind the stands. */
const FROM = new Vector3(-6.5, 15, -5);
const HOT = rgb("#ff8a2a"), WHITE = new Color(1, 1, 1), SPRING_MS = 700;

export class Sky {
  readonly group = new Group();
  /** The meteor on this frame, for whoever lights the hall with it: where it is and how close to landing (0 to 1; -1: none). */
  readonly rock = new Vector3(); fallK = -1;
  private meteor: Mesh; private spring: Mesh; private beam: Mesh<CylinderGeometry, ShaderMaterial>; private tone: IUniform<Vector4> = { value: new Vector4() }; private paint: ShaderMaterial; private p = new Vector3();

  constructor(shared: Shared) {
    this.paint = solid(shared);
    // A lump of rock, glowing: the icosahedron's corners pushed in and out.
    const g = new IcosahedronGeometry(1, 1), pos = g.getAttribute("position");
    for (let i = 0; i < pos.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(pos.getX(i) * 12.9 + pos.getY(i) * 78.2 + pos.getZ(i) * 37.7)); pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k); }
    g.computeVertexNormals();
    const rock = new Weld().add(g, null, "#4a2412", 0.12);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 1 - (k + 0.5) / 4.5, r = Math.sqrt(1 - y * y); rock.add(new IcosahedronGeometry(0.2 + 0.12 * (k % 3), 0), at(Math.cos(a) * r * 0.9, y * 0.9, Math.sin(a) * r * 0.9), "#ffa53c", 1); }
    this.meteor = new Mesh(rock.build(), this.paint);
    // The column of light that hunts: a hollow cylinder that fades upwards, so who's inside shows through.
    this.beam = new Mesh(new CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), shader(shared, /* glsl */ `varying float vY; void main() { vY = position.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
      /* glsl */ `uniform vec4 uTone; varying float vY; void main() { gl_FragColor = vec4(uTone.rgb * uTone.a * (pow(1.0 - vY, 2.5) + 0.07 * (1.0 - vY)), 1.0); }`, { uTone: this.tone }, { transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
    this.beam.renderOrder = 3; this.beam.visible = false; this.beam.frustumCulled = false; this.group.add(this.beam);
    const coil = new Weld();
    for (let k = 0; k < 5; k++) coil.add(new TorusGeometry(0.3, 0.035, 6, 20), at(0, 0.1 + k * 0.2, 0, { rx: Math.PI / 2 + 0.12 }), "#d7dde4", 0.15);
    coil.add(new CylinderGeometry(0.36, 0.36, 0.06, 20), at(0, 1.05, 0), "#f5b301").add(new CylinderGeometry(0.4, 0.44, 0.08, 20), at(0, 0.04, 0), "#3a4650");
    this.spring = new Mesh(coil.build(), this.paint);
    for (const m of [this.meteor, this.spring]) { m.visible = false; m.frustumCulled = false; this.group.add(m); }
  }

  /** `f`: where the hunt is on this frame, if it's on. */
  update(now: Now, play: Play, f: Focus | null, glows: Glows): void {
    const ms = now.at, on = now.party < 0 && !now.gap;
    this.meteor.visible = this.spring.visible = false; this.fallK = -1;
    this.beam.visible = on && !!f && play.kind === "disc";
    if (this.beam.visible && f) {
      const red = ramp(0, 0.4, f.heat);
      this.beam.position.set(f.x, 0.02, f.z); this.beam.scale.set(f.r, 5.5, f.r);
      this.tone.value.set(1, 0.95 - 0.8 * red, 0.85 - 0.78 * red, (0.14 + 0.38 * red) * (now.calm ? 0.8 : 0.85 + 0.15 * Math.sin(now.amb * (6 + 12 * f.heat))));
    }
    if (on && play.meteors) {
      const { m, plan } = play.meteors, a = m.aim(ms);
      if (a && a.part !== "roam") {
        const z = m.zones[a.wave], w = plan.waves[a.wave], size = Math.max(0.3, z.r * play.R * 0.5), land = this.p.set(z.x * play.R, size * 0.5, z.z * play.R);
        this.rock.copy(land).add(FROM);
        if (a.part === "lock") {
          // A star that wasn't there, growing: it's coming.
          glows.add(this.rock, 1.2 + 2.2 * a.k, HOT, 0.25 + 0.9 * a.k, 0.7);
        } else {
          // It speeds up on the way down, dragging a tail of light.
          const k = a.k * a.k, turn = (ms - w.meteorAt) * 0.012;
          this.rock.copy(land).addScaledVector(FROM, 1 - k);
          this.meteor.visible = true; this.meteor.position.copy(this.rock); this.meteor.scale.setScalar(size); this.meteor.rotation.set(turn, turn * 0.7, 0);
          for (let j = 0; j < 9; j++) { const back = (j + 0.4) * 0.035 * (0.4 + k); this.p.copy(this.rock).addScaledVector(FROM, back); glows.add(this.p, size * (2.6 - j * 0.22), j < 1 ? WHITE : HOT, (j ? 0.42 : 0.8) * (1 - j / 10)); }
          this.fallK = a.k;
        }
      }
    }
    if (on && play.springs) {
      // The spring: flat under the floor until its moment, then it jumps out and wobbles.
      for (let i = play.hits.length - 1; i >= 0; i--) {
        const h = play.hits[i], age = ms - h.t;
        if (age < 0 || age > SPRING_MS) continue;
        const up = outBack(age / 160, 3) * (1 - sat((age - 450) / 250));
        this.spring.visible = true; this.spring.position.set(h.x, 0, h.z); this.spring.scale.set(play.size, Math.max(0.02, up * 1.5) * play.size, play.size);
        break;
      }
    }
  }
  dispose(): void { for (const m of [this.meteor, this.spring, this.beam]) m.geometry.dispose(); this.paint.dispose(); this.beam.material.dispose(); }
}
