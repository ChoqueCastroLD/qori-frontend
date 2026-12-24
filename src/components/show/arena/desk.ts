// The lighting desk of the arena. From the instant of the show it decides how
// lit the studio is, where the four follow spots point, what flashes, what the
// hits throw into the air and how hard the camera is shaken.
import { Color, Vector3 } from "three";
import type { Rig } from "../../hall/scene/camera";
import { damp, lerp, ramp, rgb, sat, type Shared } from "../../hall/scene/kit";
import type { Look } from "../../hall/scene/look";
import type { Particles } from "../../hall/scene/particles";
import type { Glows } from "../../hall/scene/sprites";
import { RIG, SIGN, type Stage } from "../../hall/scene/stage";
import type { Cast } from "./cast";
import type { Now } from "./clock";
import { CONFETTI, DEBRIS, DUST, SMOKE, SPARKS, type Fx } from "./fx";
import type { MineProps } from "./mineprops";
import { PARTY, podiumOf, type Podium } from "./party";
import type { People } from "./people";
import type { Focus, Hit, Play } from "./plays";
import type { Marquee } from "./signs";
import type { Sky } from "./sky";

const WARM = new Color(1, 0.74, 0.38), WHITE = new Color(1, 1, 1), GOLD = rgb("#ffc93c"), FIRE = rgb("#ff7a1a"), RED = rgb("#ff2a1a"), MINE = rgb("#5dffb4"), PINK = rgb("#ff4fa3");
export interface Parts { shared: Shared; look: Look; stage: Stage; marquee: Marquee; people: People; sky: Sky; mines: MineProps; glows: Glows; fx: Fx; particles: Particles; rig: Rig; }
/** What the rest of the frame brings to the desk. */
export interface Desk { /** Who is pointed out from the panels (a person, or -1). */ pointed: number; /** The countdown's beat, 0 to 1. */ tick: number; focus: Focus | null; }

export class Lights {
  private hall: Color; private beams: Color[]; private c = new Color(); private p = new Vector3(); private pod: Podium = { x: 0, y: 0, z: 0, size: 1 }; private mine = 0;
  constructor(private parts: Parts) { this.hall = rgb(parts.look.hall); this.beams = parts.look.beams.map((b) => rgb(b)); }

  update(now: Now, plays: Play[], cast: Cast, desk: Desk, winners: number[]): void {
    const { shared, look, stage, marquee, people, sky, mines, glows, fx, particles, rig } = this.parts, { amb, dt, calm } = now, P = now.party, ms = now.at;
    const play = plays[now.stage], lobby = now.T < 0, f = !now.gap && P < 0 ? desk.focus : null, heat = f ? f.heat : 0, final = play.kind === "wheel" && !lobby;
    // The two last hits: one may still be ringing when the next lands.
    let h0: Hit | null = null, h1: Hit | null = null;
    if (!lobby) for (const h of play.hits) { if (h.t > ms) break; h1 = h0; h0 = h; }
    const age = h0 ? ms - h0.t : 1e6, flash = h0 && age < 700 ? Math.exp(-age / 110) * h0.power : 0;

    // ---- the studio's own light: darker as something closes in, darkest before the winners are found
    const dark = P >= 0 ? ramp(0, PARTY.dark, P) * (1 - ramp(PARTY.walk, PARTY.walk + 700, P)) : 0, falling = sky.fallK >= 0 ? sky.fallK : 0;
    let level = lobby ? 0.8 : final ? 0.62 : 0.95;
    level *= 1 - (final ? 0.35 : 0.42) * heat;
    level = lerp(level, calm ? 0.5 : 0.07, dark);
    if (P > PARTY.crown) level *= 1.08;
    shared.uHall.value.copy(this.hall).multiplyScalar(level + (calm ? 0.12 : 0.4) * flash + 0.25 * falling * falling);
    // A meteor on its way paints everything orange; the cannon taking aim, a little red.
    const tone = falling > 0 || (flash > 0 && play.meteors) ? FIRE : RED;
    shared.uTint.value.set(tone.r, tone.g, tone.b, (calm ? 0.3 : 1) * Math.max(falling * 0.55, flash * 0.35, final ? heat * 0.18 : 0) * (1 - dark));

    // ---- the marquee, and its streak on the floor
    const turn = now.gap > 0 ? 1 - Math.min(1, Math.abs(now.gap - 0.5) / 0.3) : 0, partying = P >= 0 ? ramp(PARTY.walk, PARTY.walk + 400, P) : 0;
    let g = 0.85 + 0.12 * Math.sin(amb * 1.2);
    g = lerp(g, 0.55 + 0.6 * desk.tick, lobby ? sat(desk.tick * 3 + (now.T > -3000 ? 0.7 : 0)) : 0);
    g = lerp(lerp(g * (1 - 0.3 * heat), 1.6, turn), 0.12, dark); g = lerp(g, 1.3 + 0.5 * Math.sin(amb * 3.4), partying);
    marquee.glow.value = g; marquee.chase.value = Math.max(partying, turn, desk.tick);
    for (let i = 0; i < 5; i++) stage.u.uSign.value[i].copy(GOLD).multiplyScalar(g * 0.2);

    // ---- beams
    stage.u.uOn.value = (lobby ? 0.55 : 1) * (1 - dark) * (1 - 0.6 * heat) * (final ? 0.6 : 1) * (calm ? 0.6 : 1) * (P > PARTY.crown ? 1.25 : 1);
    stage.u.uWide.value = lerp(1.7, 1.0, heat);
    stage.u.uPhase.value += dt * (calm ? 0.05 : lobby ? 0.18 : P > PARTY.crown ? lerp(1.5, 0.6, ramp(PARTY.crown + 6000, PARTY.settle, P)) : 0.34 + 0.5 * turn);

    // ---- follow spots: 0 whoever is pointed out, 1 the hunt, 2 the visitor's own, 3 the hit (and the winners, at the end)
    const pos = shared.uSpotPos.value, col = shared.uSpotCol.value;
    if (desk.pointed >= 0) { people.head(desk.pointed, this.p); pos[0].set(this.p.x, this.p.y - 0.5, this.p.z, 1.45); }
    col[0].set(1.3, 1.24, 1.04, 0.9).multiplyScalar(desk.pointed >= 0 ? 1 : 0); col[0].w = 0.9;
    const hot = cast.hot >= 0 ? cast.hot : cast.flying;
    this.mine = damp(this.mine, hot >= 0 && P < 0 ? 1 : 0, 9, dt);
    if (hot >= 0) { people.head(hot, this.p); pos[2].set(this.p.x, this.p.y - 0.5, this.p.z, 1.3 + people.sizeOf(hot)); }
    col[2].set(MINE.r, MINE.g, MINE.b, 0).multiplyScalar(this.mine * 1.1); col[2].w = 0.9 * this.mine;
    if (P >= 0) {
      // Three spots come on with the fanfare's hits and close on the podium.
      for (let s = 0; s < 3; s++) {
        const k = ramp([0, PARTY.walk, PARTY.walk + 300][s], [0, PARTY.walk, PARTY.walk + 300][s] + 110, P) * (1.6 - 0.8 * ramp(PARTY.crown, PARTY.crown + 3000, P)), r = Math.min(s, winners.length - 1), i = cast.inst[winners[Math.max(0, r)] ?? -1] ?? -1;
        if (i >= 0) { people.head(i, this.p); pos[s + 1].set(this.p.x, this.p.y - 0.5 * people.sizeOf(i), this.p.z, 1.4 + people.sizeOf(i) * 0.8); } else pos[s + 1].set(0, 1, 0, 3);
        col[s + 1].set(k, 0.93 * k, 0.74 * k, 1.1 - 0.8 * ramp(PARTY.landed, PARTY.crown, P));
      }
    } else {
      // The hunt: white while it looks, red and tight once it has chosen. In the final it holds whoever faces the cannon.
      if (f) pos[1].set(f.x, 0.4, f.z, Math.max(1.2, f.r * 1.5) + (final ? 0.6 : 0));
      const k = f ? (final ? 0.5 + 1.1 * heat : 0.9 + 0.5 * heat) : 0, red = final ? 0 : ramp(0, 0.4, heat);
      col[1].set(k, k * lerp(0.95, 0.35, red), k * lerp(0.85, 0.25, red), f ? 0.3 : 0);
      if (h0) pos[3].set(h0.x, 0.6, h0.z, 7 * h0.power + age * 0.012);
      const tint = play.mines && h0 && play.mines.plan.evs[play.hits.indexOf(h0)]?.type === "pine" ? PINK : WARM;
      col[3].set(tint.r, tint.g, tint.b, 0).multiplyScalar(flash * (calm ? 0.5 : 1.7));
    }

    // ---- glows: the bloom we can afford (the props added theirs before this)
    for (let i = -1; i <= 1; i++) glows.add(this.p.set(i * 2.6, SIGN.y, SIGN.z - 0.4), 2.4 + g * 0.6, GOLD, 0.05 * g + Math.max(0, g - 1) * 0.3);
    for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2 + 0.4; glows.add(this.p.set(Math.sin(a) * RIG.radius, RIG.y - 0.6, Math.cos(a) * RIG.radius), 1.3, this.beams[j % 4], 0.5 * ramp(j / 8, j / 8 + 0.12, stage.u.uOn.value * 1.12), 0.5); }
    if (h0 && flash > 0.01) glows.add(this.p.set(h0.x, 0.7, h0.z), (2.2 + age * 0.012) * (0.6 + h0.power), play.meteors ? FIRE : WARM, flash * (calm ? 0.4 : 1.1), calm ? 0 : 0.7);
    if (mines.heat > 0) glows.add(mines.hot, 1.2 + mines.heat, RED, 0.25 * mines.heat * (0.6 + 0.4 * Math.sin(amb * 12)));
    if (hot >= 0 && this.mine > 0.05) { people.head(hot, this.p); glows.add(this.p, 1.3 * people.sizeOf(hot), MINE, 0.3 * this.mine, 0.4); }
    if (desk.pointed >= 0) { people.head(desk.pointed, this.p); glows.add(this.p, 1.5, WHITE, 0.35, 0.4); }
    for (let k = 0; P > PARTY.landed - 300 && k < Math.min(3, winners.length); k++) {
      // Light behind the winners, a flare as the crown lands.
      const crowned = P - PARTY.crown, flare = k === 0 && crowned > 0 && crowned < 900 ? Math.sin((crowned / 900) * Math.PI) : 0;
      podiumOf(k, winners.length, this.pod);
      glows.add(this.p.set(this.pod.x, this.pod.y + this.pod.size * 0.9, this.pod.z - 0.5), this.pod.size * (1.7 + 0.5 * flare), GOLD, 0.24 * ramp(PARTY.landed - 300, PARTY.landed, P) * (0.85 + 0.15 * Math.sin(amb * 2)) + flare * (calm ? 0.15 : 0.4), calm ? 0 : 0.5 + 0.4 * flare);
    }

    // ---- what the hits throw up
    for (const h of [h0, h1]) {
      if (!h || play.kind === "wheel") continue;
      const t = (ms - h.t) / 1000, ev = play.mines?.plan.evs[play.hits.indexOf(h)];
      if (play.meteors) { fx.add(DEBRIS, h.x, 0.15, h.z, t, FIRE, 1.15, 0, 1, 0, 0.75); fx.add(DUST, h.x, 0.1, h.z, t, this.c.setRGB(0.8, 0.7, 0.6), 1.3); fx.add(SPARKS, h.x, 0.3, h.z, t, FIRE, 1.3); }
      else if (ev?.type === "pine") { fx.add(CONFETTI, h.x, play.size * 1.6, h.z, t, GOLD, 0.6, 0, 1, 0, 0.8); fx.add(SPARKS, h.x, play.size * 1.6, h.z, t, PINK, 0.8); }
      else if (ev) { fx.add(SPARKS, h.x, play.size, h.z, t, FIRE, 1.2); fx.add(ev.type === "cross" ? DUST : SMOKE, h.x, ev.type === "cross" ? 0.1 : play.size * 1.4, h.z, t, this.c.setRGB(0.75, 0.7, 0.68), 1); fx.add(DEBRIS, h.x, 0.2, h.z, t, FIRE, 0.7, 0, 1, 0, 0.8); }
      else { fx.add(DUST, h.x, 0.1, h.z, t, this.c.setRGB(0.8, 0.8, 0.8), 0.6); fx.add(SPARKS, h.x, 0.3, h.z, t, GOLD, 0.7); }
    }

    // ---- the party: confetti, fireworks and balloons, on the fanfare's clock
    const late = P >= 0 ? ramp(PARTY.settle - 3000, PARTY.settle + 3000, P) : 0, mineWon = P >= 0 && cast.mineLeft > 0;
    particles.shot.value.set(P >= PARTY.crownFalls && !calm ? (P - PARTY.crownFalls) / 1000 : -1, P >= PARTY.volley && !calm ? (P - PARTY.volley) / 1000 : -1);
    particles.partyAt.value = P >= 0 && !calm ? P / 1000 : -1;
    particles.rain.value = partying * lerp(1, 0.45, late);
    particles.fireworks.value = Math.max(look.sparks * (1 - dark) * (lobby ? 0.6 : final ? 0.3 : 0.8), partying * lerp(1, mineWon ? 0.75 : 0.5, late));
    particles.balloons.value = Math.max(look.sparks > 0 ? 0.25 : 0, (P >= 0 ? ramp(PARTY.crown, PARTY.crown + 5000, P) : 0) * (mineWon ? 1 : 0.7));
    particles.update(amb);
    people.update(dt, partying * lerp(1, 0.5, late), desk.pointed);

    // ---- a hit shakes the camera for a moment
    const shake = calm || !h0 || age > 500 ? 0 : Math.exp(-age / 140) * 0.22 * h0.power;
    rig.nudge.set(Math.sin(age * 0.09) * shake, Math.cos(age * 0.13) * shake, 0);
  }
}
