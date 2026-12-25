// A raffle of thousands: only some tickets get a body. The rest are still on
// the floor, each a small coloured dot that moves with its round and goes out
// when it falls.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, type IUniform, type ShaderMaterial } from "three";
import { LIGHT, rgb, shader, type Shared } from "../../hall/scene/kit";
import { SHIRTS } from "../../hall/scene/faces";

export class Extras {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private at: BufferAttribute; private size: IUniform<number> = { value: 0.3 };
  /** `spots`: x, z per dot, rewritten by the cast on every frame. */
  constructor(shared: Shared, spots: Float32Array) {
    const n = spots.length / 2, col = new Float32Array(n * 3), tones = SHIRTS.map((c) => rgb(c));
    for (let i = 0; i < n; i++) { const c = tones[(i * 7) % tones.length]; col.set([c.r, c.g, c.b], i * 3); }
    this.at = new BufferAttribute(spots, 2).setUsage(DynamicDrawUsage);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aAt", this.at); g.setAttribute("aCol", new BufferAttribute(col, 3));
    this.points = new Points(g, shader(shared, /* glsl */ `${LIGHT} attribute vec2 aAt; attribute vec3 aCol; uniform float uSize; varying vec3 vCol;
void main() {
  vec3 p = vec3(aAt.x, uSize * 0.5, aAt.y);
  vCol = aCol * (0.3 + 0.7 * min(vec3(1.3), hallLight(p)));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = uSize * uScale / -mv.z; gl_Position = projectionMatrix * mv;
}`, /* glsl */ `varying vec3 vCol;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(mix(vCol, vec3(1.0), smoothstep(0.62, 0.7, r) * 0.8), 1.0); }`, { uSize: this.size }));
    this.points.frustumCulled = false;
  }
  /** Another cast took the stage: its dots are written somewhere else. */
  follow(spots: Float32Array): void { this.at.array = spots; }
  /** `size`: how big people are on stage right now. */
  update(size: number): void { this.size.value = size * 0.55; this.at.needsUpdate = true; }
  dispose(): void { this.points.geometry.dispose(); this.points.material.dispose(); }
}
