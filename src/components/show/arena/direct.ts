// Camera direction: which shot each moment of the show asks for. The rig eases
// towards it and frames it in whatever the panels leave free.
import type { Vector3 } from "three";
import { shot, type Shot } from "../../hall/scene/camera";
import { inOut, lerp, ramp } from "../../hall/scene/kit";
import type { Now } from "./clock";
import { PARTY } from "./party";
import type { Focus, Play, Span } from "./plays";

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
const WIDE: Shot = { ...shot(), y: 2.9, dist: 14.2, phi: 0.24 }, span: Span = { w: 1, d: 1, back: 1 };

/** The shot that holds a whole round and the board at its foot: higher for a board of tiles, low and close for the final. */
function frame(out: Shot, p: Play, ms: number, view: View): Shot {
  const s = p.span(ms, span), front = p.kind === "wheel" ? s.d : s.d + 0.75, tall = 1.75 * p.size, deep = (front + s.back) / 2;
  out.x = 0; out.theta = 0; out.zoom = 1; out.z = (front - s.back) / 2; out.y = tall / 2;
  out.phi = p.kind === "wheel" ? 0.56 : p.kind === "board" ? 0.86 : 0.72;
  // Far enough for its width (the front edge is nearer, so it looks wider) and for its depth and the people on it.
  out.dist = Math.max(s.w / view.h + (p.kind === "disc" ? 0.3 : deep * Math.cos(out.phi) * 0.85), ((tall / 2) * Math.cos(out.phi) + deep * Math.sin(out.phi)) / view.v) * 1.03;
  return out;
}
const mix = (out: Shot, to: Shot, k: number): void => { out.x = lerp(out.x, to.x, k); out.y = lerp(out.y, to.y, k); out.z = lerp(out.z, to.z, k); out.theta = lerp(out.theta, to.theta, k); out.phi = lerp(out.phi, to.phi, k); out.dist = lerp(out.dist, to.dist, k); out.zoom = lerp(out.zoom, to.zoom, k); };
const tmp = shot();

export function direct(out: Shot, now: Now, plays: Play[], cue: Cue): void {
  const play = plays[now.stage], next = now.gap > 0 ? plays[now.stage + 1] : null, a = now.amb, still = !cue.drift || now.calm, P = now.party;
  frame(out, play, now.at, cue.view);
  if (P >= 0) {
    // The winners: wide while the lights go out and find them, then in on the podium and a slow turn around it.
    const k = still ? 1 : inOut((P - PARTY.walk) / 1400), far = cue.winners > 3 ? 12.6 : cue.winners > 1 ? 10.6 : 8.8;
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
    // A push towards wherever it's about to hit: more the closer it is.
    const k = (play.kind === "disc" ? 0.3 : 0.1) * f.heat;
    out.x = lerp(out.x, f.x, k); out.z = lerp(out.z, f.z, k); out.dist *= 1 - (play.kind === "disc" ? 0.1 : 0.04) * f.heat;
  }
  if (cue.mine && wide) {
    // One of the visitor's own is in it: the frame leans their way.
    out.x = lerp(out.x, cue.mine.x, 0.35); out.z = lerp(out.z, Math.max(-3, cue.mine.z), 0.35); out.y = lerp(out.y, Math.min(2.2, cue.mine.y * 0.5), 0.35); out.zoom = 1.12;
  }
}
