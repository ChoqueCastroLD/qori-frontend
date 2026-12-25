// Camera direction: which shot each moment of the show asks for. The rig eases
// towards it and frames it in whatever the panels leave free.
import type { Vector3 } from "three";
import { shot, type Shot } from "../../hall/scene/camera";
import { inOut, lerp, ramp } from "../../hall/scene/kit";
import type { Now } from "./clock";
import { PARTY } from "./party";
import { boardGap, type Focus, type Play, type Span } from "./plays";

export interface Cue {
  /** The camera moves by itself. Off: one fixed shot per round. */
  drift: boolean;
  /** Where the eye should be on stage, if anywhere, and one of the visitor's tickets that is in danger or in the air. */
  focus: Focus | null; mine: Vector3 | null;
  /** How many won. */
  winners: number;
  /** What the free part of the screen shows (the rig's `view`). */
  view: View;
}
export interface View { h: number; v: number; }
const WIDE: Shot = { ...shot(), y: 2.9, dist: 14.2, phi: 0.24 }, span: Span = { w: 1, d: 1, back: 1 }, pts = new Float32Array(30);

/** What must be in the picture, as points (x, y, z): the floor in front (with the board that counts, or the cannon) and the heads at the back. */
function corners(p: Play, ms: number): number {
  const s = p.span(ms, span), tall = 1.85 * p.size, front = p.kind === "wheel" ? s.d : s.d + boardGap(p.kind, s) + 0.45, round = p.kind === "disc" ? 0.72 : 1;
  let n = 0;
  const put = (x: number, y: number, z: number) => { pts[n++] = x; pts[n++] = y; pts[n++] = z; };
  for (const side of [-1, 1]) { put(side * s.w * round, 0, front * round); put(side * s.w * round, tall, -s.back * round); put(side * s.w, tall * 0.5, 0); }
  put(0, 0, front); put(0, tall, -s.back);
  // The cannon is taller than the floor it stands on.
  if (p.kind === "wheel") put(s.w, 1.3 * p.size, front - 0.6);
  return n / 3;
}
/** The shot that holds a whole round: higher for a board of tiles, lower for the final. It backs off until every
 * corner is inside what the free part of the screen shows, and looks at their middle. */
function frame(out: Shot, p: Play, ms: number, view: View): Shot {
  const n = corners(p, ms), phi = p.kind === "wheel" ? 0.56 : p.kind === "board" ? 0.5 + 0.36 * ramp(0.6, 2.4, span.d) : 0.72, cos = Math.cos(phi), sin = Math.sin(phi);
  let lo = 2, hi = 40, up = 0, mid = 0;
  for (let i = 0; i < 12; i++) {
    const dist = (lo + hi) / 2;
    let top = -1e9, bottom = 1e9, wide = 0;
    for (let k = 0; k < n; k++) {
      // Seen from a camera `dist` away from the middle of the floor, looking down at `phi`.
      const x = pts[k * 3], y = pts[k * 3 + 1], z = pts[k * 3 + 2], depth = dist - (y * sin + z * cos), v = (y * cos - z * sin) / depth;
      top = Math.max(top, v); bottom = Math.min(bottom, v); wide = Math.max(wide, Math.abs(x) / depth);
    }
    if ((top - bottom) / 2 <= view.v * 0.96 && wide <= view.h * 0.96) { hi = dist; up = (top + bottom) / 2; mid = dist; } else lo = dist;
  }
  // Aim at the middle of what was measured: up the slope of the shot.
  out.x = 0; out.theta = 0; out.zoom = 1; out.phi = phi; out.dist = mid || hi; out.y = up * out.dist * cos; out.z = -up * out.dist * sin;
  return out;
}
const mix = (out: Shot, to: Shot, k: number): void => { out.x = lerp(out.x, to.x, k); out.y = lerp(out.y, to.y, k); out.z = lerp(out.z, to.z, k); out.theta = lerp(out.theta, to.theta, k); out.phi = lerp(out.phi, to.phi, k); out.dist = lerp(out.dist, to.dist, k); out.zoom = lerp(out.zoom, to.zoom, k); };
const tmp = shot();

export function direct(out: Shot, now: Now, plays: Play[], cue: Cue): void {
  const play = plays[now.stage], next = now.gap > 0 ? plays[now.stage + 1] : null, a = now.amb, still = !cue.drift || now.calm, P = now.party;
  frame(out, play, now.at, cue.view);
  if (P >= 0) {
    // The winners: wide while the lights go out and find them, then in on the podium and a slow turn around it.
    const k = still ? (P > PARTY.walk ? 1 : 0) : inOut((P - PARTY.walk) / 1400), far = cue.winners > 3 ? 12.6 : cue.winners > 1 ? 10.6 : 8.8;
    mix(out, { x: 0, y: cue.winners > 1 ? 1.5 : 1.8, z: 0.3, theta: still ? 0 : 0.2 * Math.sin(a * 0.1) * ramp(PARTY.crown, PARTY.crown + 4000, P), phi: 0.17, dist: far, zoom: 1 }, k);
    return;
  }
  if (still) { if (next && now.gap > 0.5) frame(out, next, 0, cue.view); return; }
  if (next) {
    // Between rounds: back and up to see the floor change and the sign turn, then down to the new round.
    mix(out, frame(tmp, next, 0, cue.view), inOut(now.gap));
    mix(out, WIDE, Math.sin(now.gap * Math.PI) * 0.6);
    return;
  }
  if (now.T < 0) {
    // Before the start: the whole studio, turning slowly; then down to the stage for the countdown.
    Object.assign(tmp, WIDE); tmp.theta = 0.3 * Math.sin(a * 0.09); tmp.dist = 15;
    mix(out, tmp, 1 - ramp(-6500, -1200, now.T));
    return;
  }
  out.theta = 0.07 * Math.sin(a * 0.13); out.phi += 0.012 * Math.sin(a * 0.19);
  const f = cue.focus, wide = play.kind !== "wheel";
  if (f) {
    // A nudge towards wherever it's about to hit, never so far that the stage is cut.
    const k = 0.1 * f.heat;
    out.x = lerp(out.x, f.x, k); out.z = lerp(out.z, f.z, k); out.dist *= 1 - 0.035 * f.heat;
  }
  if (cue.mine && wide) {
    // One of the visitor's own is in it: the frame leans their way.
    out.x = lerp(out.x, cue.mine.x, 0.14); out.z = lerp(out.z, Math.max(-3, cue.mine.z), 0.14); out.zoom = 1.05;
  }
}
