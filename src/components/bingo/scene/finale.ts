// The end of the game. Darkness, spotlights that search the stands and find
// whoever won, who is then carried to the stage, grows, and gets a crown. All
// of it a function of the ms since the party started, so arriving late simply
// shows the after-party.
import { CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3, type ShaderMaterial, type Vector4 } from "three";
import type { Crowd } from "./crowd";
import { at, inOut, lerp, ramp, sat, solid, Weld, type Shared } from "./kit";
import type { Now } from "./now";
import { rowHeight } from "./seats";

/** When things happen, in ms of party. */
export const PARTY = { dark: 350, search: 450, found: 3000, lift: 3400, landed: 4700, crown: 5300, settle: 15000 };
const ON_STAGE = 4, STAGE_Z = 3.35, PODIUM = 0.62;
const Y = new Vector3(0, 1, 0);

export class Finale {
  readonly group = new Group();
  /** Where the winners stand, for the camera; how far they are on their way (0 to 1); whether the visitor is one. */
  readonly focus = new Vector3(0, 2.6, STAGE_Z); lift = 0; mine = false; count = 0;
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
    for (const i of this.away) if (!on || !this.ids.slice(0, ON_STAGE).includes(i)) crowd.home(i);
    this.away.length = 0;
    this.podium.visible = this.crown.visible = on && this.ids.length > 0 && F > PARTY.found;
    this.count = on ? this.ids.length : 0; this.mine = on && this.ids.length > 0 && crowd.isMe(this.ids[0]);
    if (!on) { this.lift = 0; return; }
    const m = Math.min(ON_STAGE, this.ids.length), W = inOut((F - PARTY.lift) / (PARTY.landed - PARTY.lift)), rise = ramp(PARTY.found, PARTY.lift + 700, F);
    this.lift = m ? W : 0;
    this.focus.set(0, 2.5, STAGE_Z);
    for (let j = 0; j < m; j++) {
      const i = this.ids[j], seat = crowd.seatOf(i)!, big = (crowd.isMe(i) ? 3.3 : 2.9) * (m > 2 ? 0.78 : 1), size = lerp(crowd.isMe(i) ? 1.18 : 1, big, W);
      const x = (j - (m - 1) / 2) * (m > 2 ? 2.15 : 2.7);
      this.p.set(lerp(seat.x, x, W), lerp(seat.y, PODIUM + 0.03, W) + Math.sin(W * Math.PI) * 3.4, lerp(seat.z, STAGE_Z, W));
      crowd.place(i, this.p.x, this.p.y, this.p.z, size, W);
      this.away.push(i);
      const star = this.stars[j]; star.size = size; crowd.head(i, star.pos);
      const k = big / 2.9;
      this.m.compose(this.s.set(x, -(PODIUM + 0.1) * (1 - rise), STAGE_Z), this.q.identity(), this.head.set(k, 1, k)).toArray(this.podium.instanceMatrix.array, j * 16);
      // The crown comes down from above and lands with a bounce; then it rides the winner's little hops.
      const d = sat((F - PARTY.landed) / (PARTY.crown - PARTY.landed)), fall = (1 - d) * (1 - d) * 5 + (d >= 1 ? Math.abs(Math.sin(Math.min(1, (F - PARTY.crown) / 500) * Math.PI * 2)) * 0.12 * (1 - Math.min(1, (F - PARTY.crown) / 500)) : 0);
      const hop = Math.abs(Math.sin(now.amb * 3.2)) * 0.1 * move * size;
      this.m.compose(this.s.set(this.p.x, this.p.y + (1.3 + fall) * size + hop, this.p.z), this.q.setFromAxisAngle(Y, now.amb * 0.7), this.head.setScalar(F > PARTY.landed ? size * 1.05 : 0)).toArray(this.crown.instanceMatrix.array, j * 16);
    }
    this.podium.count = this.crown.count = m;
    this.podium.instanceMatrix.needsUpdate = this.crown.instanceMatrix.needsUpdate = true;

    // The spots: they roam the stands, then close on the winners and stay on them.
    const lit = ramp(PARTY.search, PARTY.search + 400, F), find = m ? ramp(2200, PARTY.found, F) : 0;
    for (let s = 0; s < 3; s++) {
      const a = Math.sin(F * 0.0019 * (1 + s * 0.27) + s * 2.1) * 1.9, r = 8 + 2.6 * Math.sin(F * 0.0015 + s * 1.7), pos = spotPos[s + 1];
      this.p.set(r * Math.sin(a), rowHeight(2) + 0.6, -r * Math.cos(a));
      let radius = 1.9;
      if (m) { const star = this.stars[s % m]; this.head.copy(star.pos); this.head.y -= 0.5 * star.size; this.p.lerp(this.head, find); radius = lerp(1.9, 1.5 + star.size * 0.75, find); }
      pos.set(this.p.x, this.p.y, this.p.z, radius);
      const k = lit * (s < Math.max(1, m) || F < PARTY.found ? 1 : 1 - ramp(PARTY.found, PARTY.lift, F)) * (1.5 - 0.6 * ramp(PARTY.crown, PARTY.crown + 3000, F));
      spotCol[s + 1].set(1.0 * k, 0.93 * k, 0.74 * k, 0);
    }
  }
  dispose(): void { this.podium.geometry.dispose(); this.crown.geometry.dispose(); this.paint.dispose(); }
}
