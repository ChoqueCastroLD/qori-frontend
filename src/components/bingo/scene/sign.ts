// B-I-N-G-O in lights: five marquee tiles hanging behind the machine, each with
// its letter's colour and a border of bulbs that chase. The letter being called
// blazes; the rest step back.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Mesh, Points, type CanvasTexture, type IUniform, type ShaderMaterial } from "three";
import { LETTERS, LETTER_COLORS } from "../types";
import { at, canvasTexture, LIGHT, rgb, shader, solid, Weld, type Shared } from "../../hall/scene/kit";
import { RIG, SIGN } from "../../hall/scene/stage";
import { DISPLAY, fitText, roundRect, type Fonts } from "../../hall/scene/text";

const PER_SIDE = 6;

function faces(fonts: Fonts): CanvasTexture {
  const { c, tex } = canvasTexture(5 * 256, 256);
  fonts.paint(() => {
    LETTERS.forEach((l, i) => {
      const x = i * 256, g = c.createLinearGradient(0, 0, 0, 256), col = new Color(LETTER_COLORS[l]);
      g.addColorStop(0, `#${col.clone().lerp(new Color("#ffffff"), 0.28).getHexString()}`); g.addColorStop(1, `#${col.clone().lerp(new Color("#000000"), 0.22).getHexString()}`);
      c.fillStyle = "#1a1206"; c.fillRect(x, 0, 256, 256);
      roundRect(c, x + 30, 30, 196, 196, 34); c.fillStyle = g; c.fill();
      c.lineWidth = 5; c.strokeStyle = "rgba(255,255,255,0.55)"; c.stroke();
      c.fillStyle = "rgba(0,0,0,0.28)"; fitText(c, l, x + 132, 136, 800, 176, DISPLAY, 170);
      c.fillStyle = "#ffffff"; fitText(c, l, x + 128, 130, 800, 176, DISPLAY, 170);
    });
    tex.needsUpdate = true;
  });
  return tex;
}

export class Sign {
  readonly group = new Group();
  /** How bright each letter is: around 1 is lit, 2 blazes, near 0 is off. */
  readonly glow: IUniform<number[]> = { value: [1, 1, 1, 1, 1] };
  /** Bulbs: how fast they chase, and whether they all burn (the party). */
  readonly chase: IUniform<number> = { value: 0 };
  private mats: ShaderMaterial[] = []; private tex: CanvasTexture;

  constructor(shared: Shared, fonts: Fonts, calm: boolean) {
    const S = SIGN.size, frame = new Weld(), pos: number[] = [], uv: number[] = [], idx: number[] = [], bulbs: number[] = [], bulbTag: number[] = [];
    LETTERS.forEach((_, i) => {
      const x = (i - 2) * SIGN.pitch, y = SIGN.y + (i % 2 ? -0.12 : 0.12), tilt = (i % 2 ? 1 : -1) * 0.045;
      frame.add(new BoxGeometry(S, S, 0.32), at(x, y, SIGN.z - 0.17, { rz: tilt }), "#c98f00");
      for (const dx of [-0.55, 0.55]) frame.add(new CylinderGeometry(0.02, 0.02, RIG.y - y - S / 2, 4), at(x + dx, (RIG.y + y + S / 2) / 2, SIGN.z - 0.17), "#1c2a26");
      const cs = Math.cos(tilt), sn = Math.sin(tilt), h = S / 2 - 0.04;
      const corner = (px: number, py: number) => [x + px * cs - py * sn, y + px * sn + py * cs, SIGN.z];
      for (const [px, py] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(...corner(px * h, py * h)); uv.push((i + (px * 0.5 + 0.5) * 0.997) / 5, py * 0.5 + 0.5); idx.push(i); }
      // Bulbs around the border, numbered along it so the chase runs round.
      for (let k = 0; k < PER_SIDE * 4; k++) {
        const side = Math.floor(k / PER_SIDE), f = ((k % PER_SIDE) + 0.5) / PER_SIDE * 2 - 1, e = S / 2 - 0.13;
        const [px, py] = side === 0 ? [f * e, e] : side === 1 ? [e, -f * e] : side === 2 ? [-f * e, -e] : [-e, f * e];
        const p = corner(px, py); bulbs.push(p[0], p[1], p[2] + 0.04); bulbTag.push(i, k);
      }
    });
    this.group.add(new Mesh(frame.build(), this.keep(solid(shared))));

    this.tex = faces(fonts);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2)); g.setAttribute("aI", new BufferAttribute(new Float32Array(idx), 1));
    this.group.add(new Mesh(g, this.keep(shader(shared, /* glsl */ `attribute float aI; uniform float uGlow[5]; varying vec2 vUv; varying float vG;
void main() { vUv = uv; vG = uGlow[int(aI)]; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`, /* glsl */ `uniform sampler2D uMap; varying vec2 vUv; varying float vG;
void main() { vec3 c = texture2D(uMap, vUv).rgb; float hot = max(0.0, vG - 1.0), white = min(c.r, min(c.g, c.b));
  // Blazing is more colour, not more white: the tile saturates and only the letter stays white.
  vec3 rich = mix(c * c * 1.6, c, smoothstep(0.55, 0.9, white));
  gl_FragColor = vec4(mix(c, rich, min(hot, 1.0)) * (0.16 + 0.9 * min(vG, 1.0) + 0.25 * hot), 1.0); }`, { uMap: { value: this.tex }, uGlow: this.glow }))));

    const b = new BufferGeometry();
    b.setAttribute("position", new BufferAttribute(new Float32Array(bulbs), 3)); b.setAttribute("aB", new BufferAttribute(new Float32Array(bulbTag), 2));
    const points = new Points(b, this.keep(shader(shared, /* glsl */ `${LIGHT} attribute vec2 aB; uniform float uGlow[5]; uniform float uChase; uniform float uCalm; varying float vOn;
void main() {
  float g = uGlow[int(aB.x)];
  // Every third bulb is lit and the pattern walks; a blazing letter burns them all.
  float walk = step(0.5, fract((aB.y - floor(uTime * 2.2 * (1.0 - uCalm))) / 3.0 + 0.17));
  vOn = min(g, 1.0) * mix(0.3 + 0.7 * walk, 1.0, clamp(max(g - 1.0, uChase), 0.0, 1.0));
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_PointSize = uScale * 0.34 / -mv.z; gl_Position = projectionMatrix * mv;
}`, /* glsl */ `varying float vOn;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float core = 1.0 - smoothstep(0.3, 0.42, r), halo = pow(max(0.0, 1.0 - r), 2.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.55) * (core * (0.25 + 0.9 * vOn) + halo * vOn * 0.7), 1.0); }`,
    { uGlow: this.glow, uChase: this.chase, uCalm: { value: calm ? 1 : 0 } }, { transparent: true, depthWrite: false, blending: AdditiveBlending })));
    points.frustumCulled = false;
    this.group.add(points);
  }
  private keep(m: ShaderMaterial): ShaderMaterial { this.mats.push(m); return m; }
  /** The colour of letter `i`, for whoever mirrors the sign's light. */
  static color(i: number): Color { return rgb(LETTER_COLORS[LETTERS[i]]); }
  dispose(): void { this.group.traverse((o) => { if (o instanceof Mesh || o instanceof Points) o.geometry.dispose(); }); for (const m of this.mats) m.dispose(); this.tex.dispose(); }
}
