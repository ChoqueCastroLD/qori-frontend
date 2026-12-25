// The end of the game. Darkness, spotlights that search the stands and find
// whoever won, who is then carried to the stage, grows, and gets a crown. All
// of it a function of the ms since the party started, so arriving late simply
// shows the after-party.
import { CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3, type ShaderMaterial, type Vector4 } from "three";
import type { Crowd } from "./crowd";
import { at, inOut, lerp, ramp, sat, solid, Weld, type Shared } from "../../hall/scene/kit";
import type { Now } from "./now";

/** When things happen, in ms of party. They follow the music: its three opening accents switch the spots on, and
 * its fireworks land on the winner found, on stage, crowned, and on the second volley. */
export const PARTY = { dark: 220, accents: [0, 480, 1020], found: 1700, lift: 1750, landed: 3100, crownFalls: 3650, crown: 4300, volley: 5200, settle: 14000 };
const ON_STAGE = 4, PODIUM = 0.62;
/** Where the winners stand, by how many they are: beside the machine, their co-star; a third and fourth in front, smaller. */
const SPOTS: [number, number, number][][] = [
  [[3.25, 1.5, 2.4]],
  [[3.25, 1.5, 2.4], [-3.25, 1.5, 2.4]],
  [[3.4, 1.2, 2.4], [-3.4, 1.2, 2.4], [0, 3.8, 1.8]],
  [[3.5, 1.0, 2.3], [-3.5, 1.0, 2.3], [1.35, 3.8, 1.75], [-1.35, 3.8, 1.75]],
];
const Y = new Vector3(0, 1, 0);

export class Finale {
  readonly group = new Group();
  /** Where the winners stand, for the camera; how far they are on their way (0 to 1); whether the visitor is one. */
  readonly focus = new Vector3(0, 2.8, 0.8); lift = 0; mine = false; count = 0;
  /** Each winner on stage: where their head is and how big they are. */
  readonly stars: { pos: Vector3; size: number }[] = Array.from({ length: ON_STAGE }, () => ({ pos: new Vector3(), size: 1 }));
  private podium: InstancedMesh; private crown: InstancedMesh; private paint: ShaderMaterial;
  private ids: number[] = []; private away: number[] = [];
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private head = new Vector3();

  constructor(shared: Shared) {
    this.paint = solid(shared);
    const GOLD = "#f5b301", CREAM = "#fff3d2";
    const podium = new Weld().add(new CylinderGeometry(1.15, 1.32, PODIUM, 32), at(0, PODIUM / 2, 0), GOLD).add(new CylinderGeometry(1.0, 1.0, 0.03, 32), at(0, PODIUM + 0.012, 0), "#0a7f5a")
      .add(new TorusGeometry(1.24, 0.045, 6, 32), at(0, PODIUM * 0.45, 0, { rx: Math.PI / 2 }), CREAM, 0.8).build();
    const crown = new Weld().add(new CylinderGeometry(0.31, 0.27, 0.15, 20, 1, true), at(0, 0.075, 0), GOLD, 0.25);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; crown.add(new CylinderGeometry(0, 0.085, 0.22, 6), at(Math.sin(a) * 0.27, 0.25, Math.cos(a) * 0.27), GOLD, 0.25).add(new SphereGeometry(0.045, 8, 6), at(Math.sin(a) * 0.27, 0.38, Math.cos(a) * 0.27), CREAM, 0.6); }
    crown.add(new SphereGeometry(0.055, 8, 6), at(0, 0.08, 0.29), "#ef4444", 0.5);
    this.podium = new InstancedMesh(podium, this.paint, ON_STAGE); this.crown = new InstancedMesh(crown.build(), this.paint, ON_STAGE);
    for (const mesh of [this.podium, this.crown]) { mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); }
  }

  /** Moves the winners and aims the three follow spots (slots 1 to 3) for this instant. */
  update(now: Now, crowd: Crowd, spotPos: Vector4[], spotCol: Vector4[], move: number): void {
    const F = now.party, on = F >= 0;
    crowd.winners(this.ids);
    for (const i of this.away) { const j = this.ids.indexOf(i); if (!on || j < 0 || j >= ON_STAGE) crowd.home(i); }
    this.away.length = 0;
    this.podium.visible = this.crown.visible = on && this.ids.length > 0 && F > PARTY.found;
    this.count = on ? this.ids.length : 0; this.mine = on && this.ids.length > 0 && crowd.isMe(this.ids[0]);
    if (!on) { this.lift = 0; return; }
    const m = Math.min(ON_STAGE, this.ids.length), W = inOut((F - PARTY.lift) / (PARTY.landed - PARTY.lift)), rise = ramp(PARTY.found, PARTY.landed - 300, F);
    this.lift = m ? W : 0;
    this.focus.set(m === 1 ? 1.45 : 0, 2.8, 0.8);
    for (let j = 0; j < m; j++) {
      const i = this.ids[j], seat = crowd.seatOf(i)!, [x, z, scale] = SPOTS[m - 1][j], big = scale * (crowd.isMe(i) ? 1.1 : 1), size = lerp(crowd.isMe(i) ? 1.18 : 1, big, W);
      this.p.set(lerp(seat.x, x, W), lerp(seat.y, PODIUM + 0.03, W) + Math.sin(W * Math.PI) * 3.4, lerp(seat.z, z, W));
      crowd.place(i, this.p.x, this.p.y, this.p.z, size, W);
      this.away.push(i);
      const star = this.stars[j]; star.size = size; crowd.head(i, star.pos);
      const k = big / 2.6;
      this.m.compose(this.s.set(x, -(PODIUM + 0.1) * (1 - rise), z), this.q.identity(), this.head.set(k, 1, k)).toArray(this.podium.instanceMatrix.array, j * 16);
      // The crown comes down from above and lands with a bounce; then it rides the winner's little hops.
      const d = sat((F - PARTY.crownFalls) / (PARTY.crown - PARTY.crownFalls)), fall = (1 - d) * (1 - d) * 5 + (d >= 1 ? Math.abs(Math.sin(Math.min(1, (F - PARTY.crown) / 500) * Math.PI * 2)) * 0.12 * (1 - Math.min(1, (F - PARTY.crown) / 500)) : 0);
      const hop = Math.abs(Math.sin(now.amb * 3.2)) * 0.1 * move * size;
      this.m.compose(this.s.set(this.p.x, this.p.y + (1.13 + fall) * size + hop, this.p.z + 0.3 * size), this.q.setFromAxisAngle(Y, now.amb * 0.7), this.head.setScalar(F > PARTY.crownFalls ? size * 1.05 : 0)).toArray(this.crown.instanceMatrix.array, j * 16);
    }
    this.podium.count = this.crown.count = m;
    this.podium.instanceMatrix.needsUpdate = this.crown.instanceMatrix.needsUpdate = true;

    // The spots: they roam the stands, then close on the winners and stay on them.
    const find = m ? ramp(PARTY.found - 500, PARTY.found, F) : 0;
    for (let s = 0; s < 3; s++) {
      // Each one hops from somebody to somebody else, so there is always a face in the light.
      const hop = F / 430 + s * 0.37, n = Math.floor(hop), a = crowd.anySeat(n * 37 + s * 101), b = crowd.anySeat((n + 1) * 37 + s * 101), pos = spotPos[s + 1], e = inOut((hop - n) * 1.6);
      if (a && b) this.p.set(lerp(a.x, b.x, e), lerp(a.y, b.y, e) + 0.6, lerp(a.z, b.z, e)); else this.p.set((s - 1) * 4, 1.2, -6);
      let radius = 2.7;
      if (m) { const star = this.stars[s % m]; this.head.copy(star.pos); this.head.y -= 0.5 * star.size; this.p.lerp(this.head, find); radius = lerp(2.7, 1.5 + star.size * 0.75, find); }
      pos.set(this.p.x, this.p.y, this.p.z, radius);
      const k = ramp(PARTY.accents[s], PARTY.accents[s] + 110, F) * (s < Math.max(1, m) || F < PARTY.found ? 1 : 1 - ramp(PARTY.found, PARTY.lift + 300, F)) * (1.7 - 0.9 * ramp(PARTY.crown, PARTY.crown + 3000, F));
      // Once the winners are crowned the light stays on them but its beam thins out: it would cover half the picture.
      spotCol[s + 1].set(1.0 * k, 0.93 * k, 0.74 * k, 1.1 - 0.8 * ramp(PARTY.landed, PARTY.crown, F));
    }
  }
  dispose(): void { this.podium.geometry.dispose(); this.crown.geometry.dispose(); this.paint.dispose(); }
}
