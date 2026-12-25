// What each date adds to the hall: strings of lights overhead for everybody,
// trees for Christmas, balloons and the new year in lights for New Year's Eve,
// pumpkins and bats for Halloween. A handful of shapes welded into one mesh and
// one set of points per kind.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Group, Mesh, Points, SphereGeometry, type CanvasTexture, type ShaderMaterial } from "three";
import type { Theme } from "../types";
import { at, canvasTexture, LIGHT, rgb, rng, shader, solid, Weld, type Shared } from "./kit";
import type { Look } from "./look";
import { RIG } from "./stage";
import { DISPLAY, type Fonts } from "./text";

const SWAGS = 8, PER_SWAG = 13, BATS = 16;
/** Either side of the machine, close behind it: further out they would hide the best seats, the visitor's among them. */
const SIDES: [number, number][] = [[-2.3, -3.5], [2.3, -3.5]];

const BULB_V = /* glsl */ `${LIGHT} attribute vec3 aCol; attribute float aSeed; varying vec3 vCol;
void main() {
  vCol = aCol * (0.45 + 0.55 * sin(uTime * (1.2 + aSeed * 2.0) + aSeed * 40.0)) * (0.35 + 0.65 * min(1.0, dot(uHall, vec3(0.34))));
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_PointSize = 0.42 * uScale / -mv.z; gl_Position = projectionMatrix * mv;
}`;
const BULB_F = /* glsl */ `varying vec3 vCol;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vCol * ((1.0 - smoothstep(0.2, 0.32, r)) + pow(max(0.0, 1.0 - r), 2.0) * 0.6), 1.0); }`;

const BAT_V = /* glsl */ `${LIGHT} attribute float aSeed; varying float vFlap;
void main() {
  // Round and round under the rig, each at its own height and pace.
  float a = uTime * (0.25 + aSeed * 0.3) * (position.x < 0.5 ? 1.0 : -1.0) + position.y * 6.2832, r = 4.5 + position.z * 6.0;
  vec3 p = vec3(sin(a) * r, 6.2 + aSeed * 3.4 + sin(uTime * 1.3 + aSeed * 30.0) * 0.4, cos(a) * r - 2.0);
  vFlap = sin(uTime * (9.0 + aSeed * 5.0) + aSeed * 20.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = 0.75 * uScale / -mv.z; gl_Position = projectionMatrix * mv;
}`;
const BAT_F = /* glsl */ `varying float vFlap;
void main() {
  // A body and two scalloped wings that beat.
  vec2 q = (gl_PointCoord - 0.5) * 2.0; q.y = -q.y; float x = abs(q.x);
  float wing = q.y - (0.25 - x * 0.2 + vFlap * x * 0.45), under = q.y - (-0.1 + abs(sin(x * 9.0)) * 0.16 + vFlap * x * 0.45 - x * 0.1);
  float bat = step(wing, 0.0) * step(0.0, under) * step(x, 0.95) + step(length(q * vec2(2.6, 1.6)), 0.4) + step(length((q - vec2(0.0, 0.3)) * vec2(3.0, 3.0)), 0.4) * step(0.09, x);
  if (bat < 0.5) discard;
  gl_FragColor = vec4(0.11, 0.04, 0.2, 1.0);
}`;

/** The year being welcomed, in gold lights. */
function yearBoard(fonts: Fonts, year: number): CanvasTexture {
  const { c, tex } = canvasTexture(512, 256);
  fonts.paint(() => {
    const g = c.createLinearGradient(0, 40, 0, 220), text = String(year);
    c.clearRect(0, 0, 512, 256);
    g.addColorStop(0, "#fff6c9"); g.addColorStop(0.5, "#ffd23f"); g.addColorStop(1, "#e89a06");
    c.font = `800 190px ${DISPLAY}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = 16; c.strokeStyle = "#5a3a00"; c.strokeText(text, 256, 136); c.fillStyle = g; c.fillText(text, 256, 136);
    tex.needsUpdate = true;
  });
  return tex;
}

export class Props {
  readonly group = new Group();
  private mats: ShaderMaterial[] = []; private texs: CanvasTexture[] = []; private extras: (Mesh | Points)[] = [];

  /** `sides`: where the two groups stand on the floor. */
  constructor(shared: Shared, look: Look, theme: Theme, fonts: Fonts, year: number, sides = SIDES) {
    const r = rng(theme.length * 977), keep = (m: ShaderMaterial) => { this.mats.push(m); return m; };
    // Strings of lights hanging in swags from the rig.
    const pos: number[] = [], col: number[] = [], seed: number[] = [], palette = [...look.beams, look.trim].map((c) => rgb(c));
    for (let s = 0; s < SWAGS; s++) for (let k = 0; k < PER_SWAG; k++) {
      const f = (k + 0.5) / PER_SWAG, a = ((s + f) / SWAGS) * Math.PI * 2 + 0.4, c = palette[(s * PER_SWAG + k) % palette.length];
      pos.push(Math.sin(a) * RIG.radius * 0.97, RIG.y - 0.3 - Math.sin(f * Math.PI) * 1.25, Math.cos(a) * RIG.radius * 0.97); col.push(c.r, c.g, c.b); seed.push(r());
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aCol", new BufferAttribute(new Float32Array(col), 3)); g.setAttribute("aSeed", new BufferAttribute(new Float32Array(seed), 1));
    const lights = new Points(g, keep(shader(shared, BULB_V, BULB_F, {}, { transparent: true, depthWrite: false, blending: AdditiveBlending })));
    lights.frustumCulled = false; this.extras.push(lights); this.group.add(lights);

    const w = new Weld();
    let any = false;
    if (theme === "navidad") {
      any = true;
      for (const [x, z] of sides) {
        w.add(new CylinderGeometry(0.16, 0.2, 0.5, 8), at(x, 0.25, z), "#6b3d1c");
        [[1.15, 1.3, 1.0], [0.9, 1.2, 1.75], [0.62, 1.1, 2.45]].forEach(([rad, h, y]) => w.add(new CylinderGeometry(0.05, rad, h, 12), at(x, y, z), "#0f8a4f"));
        w.add(new SphereGeometry(0.2, 8, 6), at(x, 3.15, z, { s: [1, 1.25, 0.6] }), "#ffd23f", 1);
        for (let k = 0; k < 16; k++) { const a = r() * 6.28, y = 0.55 + r() * 2.0, rad = 1.12 * (1 - (y - 0.4) / 2.75); w.add(new SphereGeometry(0.085, 6, 5), at(x + Math.sin(a) * rad, y, z + Math.cos(a) * rad), ["#ff3b3b", "#ffd23f", "#ffffff", "#49b6ff"][k % 4], 0.85); }
        for (const [dx, s, c] of [[-0.9, 0.42, "#e11d2f"], [0.85, 0.34, "#f5b301"]] as [number, number, string][]) w.add(new BoxGeometry(s, s, s), at(x + dx, s / 2, z + 0.75, { ry: 0.4 }), c).add(new BoxGeometry(s * 1.04, s * 1.04, s * 0.18), at(x + dx, s / 2, z + 0.75, { ry: 0.4 }), "#ffffff");
      }
    } else if (theme === "ano-nuevo") {
      any = true;
      const tones = ["#f5b301", "#fff2c2", "#2a1c66", "#ffd76a", "#c9a227"];
      for (const [x, z] of sides) {
        // A column of balloons, tied in fours, with a big gold one on top.
        for (let k = 0; k < 16; k++) { const a = (k % 4) * 1.5708 + Math.floor(k / 4) * 0.785, y = 0.5 + Math.floor(k / 4) * 0.66; w.add(new SphereGeometry(0.4, 12, 9), at(x + Math.sin(a) * 0.36, y, z + Math.cos(a) * 0.36, { s: [1, 1.12, 1] }), tones[(k + Math.floor(k / 4)) % tones.length], 0.06); }
        w.add(new SphereGeometry(0.62, 14, 10), at(x, 3.45, z, { s: [1, 1.1, 1] }), "#ffd23f", 0.2);
      }
      const tex = yearBoard(fonts, year); this.texs.push(tex);
      const board = keep(shader(shared, /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
        /* glsl */ `${LIGHT} uniform sampler2D uMap; varying vec2 vUv;
void main() { vec4 t = texture2D(uMap, vUv); float sh = 0.75 + 0.25 * sin(vUv.x * 30.0 - uTime * 2.0); gl_FragColor = vec4(t.rgb * sh * (0.4 + 0.6 * min(1.0, dot(uHall, vec3(0.4)))), t.a); }`, { uMap: { value: tex } }, { transparent: true, depthWrite: false }));
      // The year, big, on the curtain at both sides of the sign.
      for (const s of [-1, 1]) {
        const q = new BufferGeometry(), a = s * 0.62, R = 16.6, hw = 2.9, hh = 1.45, y = 5.6, cx = Math.sin(a) * R, cz = -Math.cos(a) * R, tx = Math.cos(a), tz = Math.sin(a);
        q.setAttribute("position", new BufferAttribute(new Float32Array([cx - tx * hw, y - hh, cz - tz * hw, cx + tx * hw, y - hh, cz + tz * hw, cx + tx * hw, y + hh, cz + tz * hw, cx - tx * hw, y - hh, cz - tz * hw, cx + tx * hw, y + hh, cz + tz * hw, cx - tx * hw, y + hh, cz - tz * hw]), 3));
        q.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
        const m = new Mesh(q, board); m.frustumCulled = false; m.renderOrder = 2; this.group.add(m);
      }
    } else if (theme === "halloween") {
      any = true;
      for (const [x, z] of sides) for (const [dx, dz, s] of [[0, 0, 0.78], [0.95 * Math.sign(x), 0.55, 0.52], [-0.6 * Math.sign(x), 0.75, 0.4]]) {
        const px = x + dx, pz = z + dz;
        w.add(new SphereGeometry(s, 14, 10), at(px, s * 0.8, pz, { s: [1, 0.8, 1] }), "#f97316");
        w.add(new CylinderGeometry(s * 0.07, s * 0.12, s * 0.35, 6), at(px, s * 1.68, pz, { rz: 0.2 }), "#3f6212");
        // The face: two eyes and a grin, lit from inside.
        for (const e of [-1, 1]) w.add(new CylinderGeometry(0, s * 0.16, s * 0.05, 3), at(px + e * s * 0.34, s * 0.98, pz + s * 0.9, { rx: Math.PI / 2 }), "#ffd23f", 1);
        w.add(new BoxGeometry(s * 0.8, s * 0.13, s * 0.05), at(px, s * 0.58, pz + s * 0.93), "#ffd23f", 1);
      }
      const b = new BufferGeometry(), bp = new Float32Array(BATS * 3).map(() => r());
      b.setAttribute("position", new BufferAttribute(bp, 3)); b.setAttribute("aSeed", new BufferAttribute(new Float32Array(BATS).map(() => r()), 1));
      const bats = new Points(b, keep(shader(shared, BAT_V, BAT_F)));
      bats.frustumCulled = false; this.extras.push(bats); this.group.add(bats);
    }
    if (any) this.group.add(new Mesh(w.build(), keep(solid(shared))));
  }
  /** The lights overhead and the bats are the first to go on a slow phone. */
  setLevel(level: number): void { for (const e of this.extras) e.visible = level > 0; }
  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh || o instanceof Points) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); for (const t of this.texs) t.dispose(); }
}
