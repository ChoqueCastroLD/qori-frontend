// Camera direction: which shot the game asks for at each moment. A function of
// the clock and of who is close to winning; the rig eases towards it.
import type { Vector3 } from "three";
import { REVEAL } from "../clock";
import { shot, type Shot } from "../../hall/scene/camera";
import { PARTY } from "./finale";
import { inOut, lerp, ramp } from "../../hall/scene/kit";
import type { Now } from "./now";

export interface Cue {
  /** The camera moves by itself. Off: one fixed shot of the stage. */
  drift: boolean;
  /** The visitor has the camera: no glances away. */
  held: boolean;
  /** Head of whoever is closest to winning, or null. */
  leader: Vector3 | null;
  /** The winners on stage: where to look, how far they are on their way (0 to 1), and whether the visitor is one. */
  focus: Vector3; lift: number; mine: boolean;
  /** 0 to 1: how close somebody is (3, 2, 1 missing). */
  tension: number;
  /** 0 to 1: how few people there are. The camera comes closer. */
  cosy: number;
}
const BASE = shot();

/** How much the camera looks at the leader right now: a glance between two balls, back before the next. */
export function glance(now: Now, cue: Cue): number {
  if (!cue.drift || now.calm || cue.held || !cue.leader || now.stage !== "playing" || now.over || now.n % 2 === 0) return 0;
  return ramp(250, 1400, now.rest) * ramp(2000, 3100, now.left);
}

export function direct(out: Shot, now: Now, cue: Cue): void {
  Object.assign(out, BASE);
  const near = 1 - 0.1 * cue.cosy;
  out.dist *= near;
  if (!cue.drift || now.calm) return;
  const a = now.amb;
  if (now.stage === "lobby") { out.y = 3.1; out.dist = 13.4 * near; out.phi = 0.19; out.theta = 0.32 * Math.sin(a * 0.08); return; }
  if (now.party >= 0) {
    // Wide while the spots search, then in on the winners and a slow orbit for as long as the party lasts.
    const wide = ramp(0, 600, now.party) * (1 - cue.lift), w = cue.lift;
    out.x = cue.focus.x * w; out.y = lerp(lerp(BASE.y, 3.5, wide), cue.focus.y, w); out.z = lerp(lerp(0, -1.5, wide), cue.focus.z, w);
    out.dist = lerp(lerp(BASE.dist, 14.6, wide), (cue.focus.x ? 12 : 14.5) - (cue.mine ? 0.8 : 0), w); out.phi = lerp(BASE.phi, 0.15, wide);
    out.theta = 0.22 * Math.sin(a * 0.1) * ramp(PARTY.crown, PARTY.crown + 4000, now.party);
    return;
  }
  if (now.entrance < 1) {
    // A crane shot: from high over the right wing of the crowd, round and down to the machine as the lights come on.
    const u = inOut(now.entrance / 0.84);
    out.theta = lerp(0.85, 0, u) - Math.sin(u * Math.PI) * 0.25; out.phi = lerp(0.62, BASE.phi, u); out.dist = lerp(15.5, BASE.dist * near, u); out.y = lerp(2.4, BASE.y, u);
    return;
  }
  // A game in play: the faintest sway, a push in as the ball shows itself.
  const push = now.t < REVEAL.end ? ramp(300, REVEAL.letter, now.t) * (1 - ramp(REVEAL.call, REVEAL.end, now.t)) : 0, g = glance(now, cue);
  out.theta = 0.1 * Math.sin(a * 0.13); out.phi = BASE.phi + 0.014 * Math.sin(a * 0.19);
  out.dist = BASE.dist * near * (1 - 0.06 * push - 0.035 * cue.tension); out.y = BASE.y + 0.15 * push;
  if (g > 0 && cue.leader) {
    const L = cue.leader;
    // The camera stays on its side of the machine: it turns a little their way and the lens does the rest.
    out.x = lerp(out.x, L.x * 0.6, g); out.y = lerp(out.y, L.y * 0.75 + 0.5, g); out.z = lerp(out.z, L.z * 0.6, g);
    out.theta = lerp(out.theta, Math.atan2(L.x, 6 - L.z) * 0.7, g); out.phi = lerp(out.phi, 0.2, g); out.zoom = lerp(1, 1.4, g);
  }
}
