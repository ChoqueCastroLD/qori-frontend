// The lighting desk. From the clock and the state of the stands it decides, on
// every frame, how lit the hall is, what the sign, the beams and the follow
// spots do, where a glow is needed and what is in the air.
import { Color, Vector3 } from "three";
import { REVEAL } from "../clock";
import { letterOf, LETTERS } from "../types";
import type { Crowd } from "./crowd";
import { Finale, PARTY } from "./finale";
import { damp, lerp, ramp, rgb, sat, type Shared } from "../../hall/scene/kit";
import type { Look } from "../../hall/scene/look";
import { Machine, OUTLET, POP } from "./machine";
import type { Now } from "./now";
import type { Particles } from "../../hall/scene/particles";
import { Sign } from "./sign";
import type { Glows, Ring } from "../../hall/scene/sprites";
import { RIG, SIGN, type Stage } from "../../hall/scene/stage";

const WARM = new Color(1, 0.74, 0.38), WHITE = new Color(1, 1, 1), GOLD = rgb("#ffc93c");
const LETTER = LETTERS.map((_, i) => Sign.color(i));
const NUMBER_HIT = REVEAL.number + 40;

export interface Parts { shared: Shared; look: Look; stage: Stage; sign: Sign; machine: Machine; crowd: Crowd; finale: Finale; glows: Glows; ring: Ring; particles: Particles; }
/** What the rest of the frame brings to the desk. */
export interface Desk {
  /** Who is pointed out from the panels (index in the crowd, or -1), who just sat down and when. */
  pointed: number; newcomer: number; newcomerAt: number;
  /** How much the camera is glancing at the leader, and who that is (index or -1). */
  glance: number; leader: number; missing: number;
  /** The countdown's beat, 0 to 1. */
  tick: number;
}

export class Mood {
  /** 0 to 1: somebody is 3, 2 or 1 away. Eased, so the hall changes gradually. */
  tension = 0;
  private hall = rgb("#ffffff"); private beams: Color[]; private c = new Color(); private p = new Vector3(); private beat = 0;
  constructor(private parts: Parts) { this.hall = rgb(parts.look.hall); this.beams = parts.look.beams.map((b) => rgb(b)); }

  update(now: Now, desk: Desk): void {
    const { shared, look, stage, sign, machine, crowd, finale, glows, ring, particles } = this.parts, { amb, dt, t, calm } = now, F = now.party, E = now.entrance;
    const lobby = now.stage === "lobby", playing = !lobby && F < 0, revealing = t < REVEAL.end, li = now.n ? LETTERS.indexOf(letterOf(now.balls[now.n - 1])) : 0;

    // ---- how tense it is
    const close = playing && E >= 1 && desk.missing <= 3 ? (4 - desk.missing) / 3 : 0;
    this.tension = damp(this.tension, close, 1.4, dt);
    const T = this.tension;
    // A slow heartbeat, quicker the closer it gets. Its phase is kept here so a change of pace never jumps.
    this.beat += dt * (0.55 + 0.45 * T);
    const pulse = calm ? 0 : T * (0.5 + 0.5 * Math.sin(this.beat * Math.PI * 2)) ** 2;

    // ---- the hall's own light
    const dark = F >= 0 ? ramp(0, PARTY.dark, F) * (1 - ramp(PARTY.found, PARTY.found + 700, F)) : 0;
    const opening = !lobby && E < 1 ? ramp(0, 0.07, E) * (1 - ramp(0.42, 0.86, E)) : 0;
    let level = lobby ? 0.8 : 1;
    level = lerp(level, calm ? 0.55 : 0.2, opening);
    level *= 1 - 0.5 * T + 0.1 * pulse;
    level = lerp(level, calm ? 0.5 : 0.07, dark);
    if (F > PARTY.crown) level *= 1.08;
    shared.uHall.value.copy(this.hall).multiplyScalar(level);
    shared.uHall.value.g *= 1 - 0.1 * T; shared.uHall.value.b *= 1 - 0.28 * T;

    // ---- the letter in the air
    const blaze = revealing ? ramp(REVEAL.letter, REVEAL.letter + 220, t) * (1 - ramp(REVEAL.end - 700, REVEAL.end, t)) : 0;
    const tint = LETTER[li];
    shared.uTint.value.set(tint.r, tint.g, tint.b, blaze * (calm ? 0.25 : 0.5) * (1 - dark));

    // ---- the sign
    const partying = F >= 0 ? ramp(PARTY.found, PARTY.found + 400, F) : 0, cheer = !lobby && E < 1 ? ramp(0.82, 0.9, E) * (1 - ramp(0.95, 1, E)) : 0;
    for (let i = 0; i < 5; i++) {
      let g = 0.82 + 0.16 * Math.sin(amb * 1.2 - i * 0.9);
      if (!lobby && E < 1) g *= ramp(0.3 + i * 0.09, 0.36 + i * 0.09, E);
      if (lobby) g = lerp(g, 0.55 + 0.6 * desk.tick, sat(desk.tick * 3 + (Number.isFinite(now.left) && now.left < 10000 ? 0.7 : 0)));
      g = lerp(g, i === li ? 2 : 0.4, blaze);
      g = lerp(g, 0.1, dark);
      g = lerp(g, 1.25 + 0.6 * Math.sin(amb * 3.4 - i * 1.3), partying);
      g *= 1 - 0.25 * T;
      sign.glow.value[i] = g;
      stage.u.uSign.value[i].copy(LETTER[i]).multiplyScalar(g * 0.55);
    }
    sign.chase.value = Math.max(partying, cheer, desk.tick);

    // ---- beams
    const on = lobby ? 0.55 : E < 1 ? ramp(0.1, 0.75, E) : 1;
    stage.u.uOn.value = on * (1 - dark) * (1 - 0.45 * T) * (calm ? 0.6 : 1) * (F > PARTY.crown ? 1.25 : 1);
    stage.u.uWide.value = lerp(1.7, 1.0, T);
    stage.u.uPhase.value += dt * (calm ? 0.05 : lobby ? 0.18 : F > PARTY.crown ? lerp(1.5, 0.6, ramp(PARTY.crown + 6000, PARTY.settle, F)) : 0.34 + 0.3 * cheer);

    // ---- follow spots: 0 for whoever is pointed out or just sat down, 1 to 3 for the finale or the tension
    const pos = shared.uSpotPos.value, col = shared.uSpotCol.value;
    const pop = desk.newcomer >= 0 ? ramp(0, 0.2, amb - desk.newcomerAt) * (1 - ramp(1.3, 2, amb - desk.newcomerAt)) : 0;
    const who = desk.pointed >= 0 ? desk.pointed : pop > 0 ? desk.newcomer : -1, k0 = desk.pointed >= 0 ? 1.3 : pop * 1.1;
    if (who >= 0) { crowd.head(who, this.p); pos[0].set(this.p.x, this.p.y - 0.5, this.p.z, 1.45); }
    col[0].set(k0, k0 * 0.95, k0 * 0.8, 1).multiplyScalar(who >= 0 ? 1 : 0); col[0].w = 0.9;
    finale.update(now, crowd, pos, col, calm ? 0.35 : 1);
    if (F < 0) {
      // Tension: one warm spot on whoever is closest, another holding the machine while the rest dims.
      const lead = desk.leader >= 0 ? Math.max(T, desk.glance * 0.7) : 0;
      if (desk.leader >= 0) { crowd.head(desk.leader, this.p); pos[1].set(this.p.x, this.p.y - 0.5, this.p.z, 1.5); }
      col[1].set(WARM.r, WARM.g, WARM.b, 0).multiplyScalar(lead * 1.25); col[1].w = 0.8;
      pos[2].set(0, 2.4, 0.4, 4.4); col[2].set(WARM.r, WARM.g, WARM.b, 0).multiplyScalar(T * 0.55); col[2].w = 0.5;
      col[3].set(0, 0, 0, 0);
    }

    // ---- glows: the bloom we can afford
    glows.begin();
    for (let i = 0; i < 5; i++) { const g = sign.glow.value[i]; glows.add(this.p.set((i - 2) * SIGN.pitch, SIGN.y, SIGN.z - 0.4), 1.9 + g * 0.6, LETTER[i], 0.06 * g + Math.max(0, g - 1) * 0.45); }
    for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2 + 0.4; glows.add(this.p.set(Math.sin(a) * RIG.radius, RIG.y - 0.6, Math.cos(a) * RIG.radius), 1.3, this.beams[j % 4], 0.5 * ramp(j / 8, j / 8 + 0.12, stage.u.uOn.value * 1.12), 0.5); }
    // The globe is lit from inside: brighter when the air blows.
    glows.add(this.p.set(0, 3.3, 0), 1.9, this.c.setRGB(1, 0.92, 0.7), (0.04 + 0.07 * machine.air) * (0.4 + 0.6 * Math.min(1, level)));
    if (revealing) {
      const hero = machine.hero, shotK = ramp(POP - 40, POP + 30, t) * (1 - ramp(POP + 30, POP + 330, t));
      glows.add(OUTLET, 1.8, WHITE, shotK * 0.55, 0.6);
      // A halo in its letter's colour while it is held up, and the hit of light when the number shows.
      const held = ramp(REVEAL.letter - 200, REVEAL.letter + 100, t) * (1 - ramp(REVEAL.call + 100, REVEAL.call + 500, t)), hit = Math.sin(sat((t - NUMBER_HIT) / 600) ** 0.6 * Math.PI);
      // Both in the letter's colour and no wider than a halo: the hall stays readable behind.
      // One sprite for both, close to the lens as it is: every extra layer there is paid in pixels.
      glows.add(hero.pos, hero.r * 2.4, this.c.copy(tint).lerp(WHITE, 0.3 * hit), held * 0.4 + hit * (calm ? 0.15 : 0.45), calm ? 0 : hit * 0.8);
      const open = (t - NUMBER_HIT) / 600;
      ring.set(hero.pos, hero.r * (1.4 + 2.4 * open), tint, calm || open < 0 || open > 1 ? 0 : 0.6 * (1 - open));
      particles.hold(0, hero.pos.x, hero.pos.y, hero.pos.z, t >= NUMBER_HIT ? (t - NUMBER_HIT) / 1000 : -1, tint, hero.r * (calm ? 0.9 : 1.5));
    } else { particles.hold(0, 0, 0, 0, -1, WHITE, 1); ring.set(OUTLET, 1, WHITE, 0); }
    if (who >= 0) { crowd.head(who, this.p); glows.add(this.p, 1.5, WHITE, 0.35 * Math.min(1, k0), 0.4); }
    // The winners: light behind them, a flare as the crown lands.
    for (let j = 0; j < Math.min(4, finale.count); j++) {
      const star = finale.stars[j], crowned = F - PARTY.crown;
      this.p.copy(star.pos); this.p.y -= 0.45 * star.size; this.p.z -= 0.5;
      const flare = crowned > 0 && crowned < 900 ? Math.sin((crowned / 900) * Math.PI) : 0;
      glows.add(this.p, star.size * (0.8 + 0.25 * flare), GOLD, 0.26 * finale.lift * (0.85 + 0.15 * Math.sin(amb * 2)) + flare * (calm ? 0.15 : 0.4), calm ? 0 : 0.5 + 0.4 * flare);
      if (j === 0) particles.hold(1, star.pos.x, star.pos.y, star.pos.z, crowned >= 0 ? crowned / 1000 : -1, GOLD, calm ? 1.2 : 2.2);
    }
    if (!finale.count) particles.hold(1, 0, 0, 0, -1, GOLD, 1);
    glows.end();

    // ---- what is in the air
    const crown = F >= 0 ? ramp(PARTY.found, PARTY.found + 400, F) : 0, late = F >= 0 ? ramp(PARTY.settle - 3000, PARTY.settle + 3000, F) : 0;
    particles.shot.value.set(F >= PARTY.crown && !calm ? (F - PARTY.crown) / 1000 : -1, F >= PARTY.volley && !calm ? (F - PARTY.volley) / 1000 : -1);
    particles.partyAt.value = F >= 0 && !calm ? F / 1000 : -1;
    particles.rain.value = crown * lerp(1, 0.45, late);
    particles.fireworks.value = Math.max(look.sparks * (1 - dark) * (lobby ? 0.6 : 1), crown * lerp(1, finale.mine ? 0.75 : 0.5, late));
    particles.balloons.value = Math.max(look.sparks > 0 ? 0.25 : 0, (F >= 0 ? ramp(PARTY.crown, PARTY.crown + 5000, F) : 0) * (finale.mine ? 1 : 0.7));
    particles.update(amb);

    crowd.update(dt, { party: Math.max(crown * lerp(1, 0.5, late), cheer * 0.6), signs: playing && E >= 1 ? 1 : 0, tense: T });
  }
}
