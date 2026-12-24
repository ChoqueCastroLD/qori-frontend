// The camera. It frames the action in the part of the canvas the panels leave
// free, follows the shot it is asked for, and lets the visitor orbit and zoom
// on top of it: when they do, the direction waits for them.
import { Matrix4, PerspectiveCamera, Vector3, type Quaternion } from "three";
import type { Insets } from "../types";
import { damp } from "./kit";

/** A shot: what to look at, from which side (theta, around), how high (phi), how far, and how long the lens is. */
export interface Shot { x: number; y: number; z: number; theta: number; phi: number; dist: number; zoom: number; }
export const shot = (): Shot => ({ x: 0, y: 3.25, z: 0, theta: 0, phi: 0.1, dist: 13, zoom: 1 });
const KEYS: (keyof Shot)[] = ["x", "y", "z", "theta", "phi", "dist", "zoom"];
/** Seconds the direction waits after the visitor lets go. */
const HOLD = 6;
const NEAR = 0.3, FAR = 240, TAN_V = Math.tan((20 * Math.PI) / 180), TAN_H = Math.tan((24 * Math.PI) / 180);
/** How far in front of the lens the ball is held up to be read. */
const ARM = 3.4;

export class Rig {
  readonly camera = new PerspectiveCamera();
  /** Where the ball being revealed is held, and the radius that makes it the right size on screen. */
  readonly anchor = new Vector3(); anchorR = 0.4;
  /** Added to where the camera stands, as it is: a hit shakes it now, not eased in over a second. */
  readonly nudge = new Vector3();
  /** How much the free area shows to each side and up and down, as tangents of half its angle. */
  readonly view = { h: TAN_H, v: TAN_V };
  /** Device pixels a unit takes at distance 1. */
  scale = 800;
  private w = 1; private h = 1; private ratio = 1;
  private insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  // The free area, eased so a panel opening doesn't make the picture jump.
  private cx = 0; private cy = 0; private tan = 0; private fresh = true;
  private cur = shot(); private user = { theta: 0, phi: 0, zoom: 1 }; private touched = -100; private amb = 0;
  private pointers = new Map<number, { x: number; y: number }>(); private down = { x: 0, y: 0, at: 0, moved: false }; private pinch = 0;
  private proj = new Matrix4(); private v = new Vector3();

  constructor(private el: HTMLCanvasElement, private tap: (x: number, y: number) => void) {
    this.camera.matrixAutoUpdate = false;
    el.style.touchAction = "none";
    el.addEventListener("pointerdown", this.onDown); el.addEventListener("pointermove", this.onMove); el.addEventListener("pointerup", this.onUp); el.addEventListener("pointercancel", this.onUp);
    el.addEventListener("wheel", this.onWheel, { passive: false });
  }
  get quaternion(): Quaternion { return this.camera.quaternion; }
  /** The visitor is moving the camera, or just did. */
  get held(): boolean { return this.pointers.size > 0 || this.amb - this.touched < HOLD; }

  private onDown = (e: PointerEvent): void => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.down = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false };
    else { this.down.moved = true; this.pinch = this.spread(); }
    this.el.setPointerCapture?.(e.pointerId);
  };
  private onMove = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size >= 2) {
      const s = this.spread();
      if (this.pinch > 0 && s > 0) this.zoom(this.pinch / s);
      this.pinch = s;
      return;
    }
    if (!this.down.moved && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) < 7) return;
    this.down.moved = true; this.touched = this.amb;
    // Never round the back: the hall is a set, built to be seen from the open side.
    this.user.theta = Math.max(-0.8, Math.min(0.8, this.user.theta - dx * 0.006));
    this.user.phi = Math.max(-0.3, Math.min(0.9, this.user.phi + dy * 0.004));
  };
  private onUp = (e: PointerEvent): void => {
    if (!this.pointers.delete(e.pointerId)) return;
    this.pinch = 0;
    if (e.type === "pointerup" && !this.down.moved && this.pointers.size === 0 && performance.now() - this.down.at < 450) { const r = this.el.getBoundingClientRect(); this.tap(e.clientX - r.left, e.clientY - r.top); }
  };
  private onWheel = (e: WheelEvent): void => { e.preventDefault(); this.zoom(Math.exp(Math.max(-80, Math.min(80, e.deltaY)) * 0.0022)); };
  private spread(): number { const [a, b] = [...this.pointers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  private zoom(k: number): void { this.user.zoom = Math.max(0.42, Math.min(1.7, this.user.zoom * k)); this.touched = this.amb; }

  resize(w: number, h: number, ratio: number): void { this.w = Math.max(1, w); this.h = Math.max(1, h); this.ratio = ratio; }
  setInsets(i: Insets): void { this.insets = i; }

  /** Moves towards `want` and builds the projection. `still` cuts straight to it. */
  update(want: Shot, amb: number, dt: number, still: boolean): void {
    this.amb = amb;
    const { w, h } = this, i = this.insets;
    // Panels that leave almost nothing are ignored: better a covered hall than a keyhole.
    let fw = w - i.left - i.right, fh = h - i.top - i.bottom, l = i.left, t = i.top;
    if (fw < 140 || fh < 140) { fw = w; fh = h; l = 0; t = 0; }
    const cx = l + fw / 2, cy = t + fh / 2, tan = Math.max(TAN_V / (fh / 2), TAN_H / (fw / 2)), k = this.fresh ? 1 : 1 - Math.exp(-dt * 7);
    this.cx += (cx - this.cx) * k; this.cy += (cy - this.cy) * k; this.tan += (tan - this.tan) * k; this.fresh = false;
    this.view.h = (this.tan * fw) / 2; this.view.v = (this.tan * fh) / 2;
    const c = this.cur, u = this.user;
    for (const key of KEYS) c[key] = still ? want[key] : damp(c[key], want[key], 2.6, dt);
    if (!this.held) { const back = Math.exp(-dt * 1.6); u.theta *= back; u.phi *= back; u.zoom = 1 + (u.zoom - 1) * back; }
    const lens = this.tan / c.zoom, s = lens * NEAR;
    this.proj.makePerspective(-this.cx * s, (w - this.cx) * s, this.cy * s, -(h - this.cy) * s, NEAR, FAR);
    this.camera.projectionMatrix.copy(this.proj); this.camera.projectionMatrixInverse.copy(this.proj).invert();
    this.scale = this.ratio / lens;
    const phi = Math.max(0.05, Math.min(1.3, c.phi + u.phi)), theta = c.theta + u.theta, d = c.dist * u.zoom;
    this.camera.position.set(c.x + d * Math.sin(theta) * Math.cos(phi), c.y + d * Math.sin(phi), c.z + d * Math.cos(theta) * Math.cos(phi)).add(this.nudge);
    this.camera.lookAt(c.x + this.nudge.x, c.y + this.nudge.y, c.z + this.nudge.z);
    this.camera.updateMatrix(); this.camera.updateMatrixWorld(true);

    // The ball is held a little under the middle of the free area: the smaller the area, the more of it.
    const half = (fh / 2) * lens * ARM, share = fh < 430 ? 0.46 : 0.3;
    this.anchorR = Math.min(share * half, 0.42 * (fw / 2) * lens * ARM);
    this.anchor.set(0, -0.14 * half, -ARM).applyMatrix4(this.camera.matrixWorld);
  }

  /** Frames `want` for a picture of `w` x `h` px with nothing covered. Returns how to put everything back. */
  pose(want: Shot, w: number, h: number): () => void {
    const keep = { w: this.w, h: this.h, ratio: this.ratio, insets: this.insets, cx: this.cx, cy: this.cy, tan: this.tan, cur: { ...this.cur }, user: { ...this.user } };
    this.w = w; this.h = h; this.ratio = 1; this.insets = { top: 0, right: 0, bottom: 0, left: 0 }; this.fresh = true; this.user = { theta: 0, phi: 0, zoom: 1 };
    this.update(want, this.amb, 0, true);
    return () => {
      this.w = keep.w; this.h = keep.h; this.ratio = keep.ratio; this.insets = keep.insets; this.cx = keep.cx; this.cy = keep.cy; this.tan = keep.tan; this.user = keep.user;
      this.update(keep.cur, this.amb, 0, true);
    };
  }

  /** Canvas px of a point of the hall. False when it's behind the camera. */
  toScreen(p: Vector3, out: { x: number; y: number }): boolean {
    this.v.copy(p).applyMatrix4(this.camera.matrixWorldInverse);
    if (this.v.z > -NEAR) return false;
    this.v.applyMatrix4(this.camera.projectionMatrix);
    out.x = (this.v.x * 0.5 + 0.5) * this.w; out.y = (0.5 - this.v.y * 0.5) * this.h;
    return true;
  }
  /** Px that a length takes on screen at the distance of `p`. */
  pxAt(p: Vector3, length: number): number { return (length * this.scale) / this.ratio / Math.max(0.1, this.v.copy(p).applyMatrix4(this.camera.matrixWorldInverse).z * -1); }

  dispose(): void {
    const el = this.el;
    el.removeEventListener("pointerdown", this.onDown); el.removeEventListener("pointermove", this.onMove); el.removeEventListener("pointerup", this.onUp); el.removeEventListener("pointercancel", this.onUp);
    el.removeEventListener("wheel", this.onWheel);
    el.style.touchAction = "";
  }
}
