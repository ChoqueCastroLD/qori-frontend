// The 3D arena where a raffle is drawn. `createArena` builds it on a canvas, in
// the bingo's studio, and returns what the panels can ask of it; on every frame
// it reads the clock and shows exactly that instant of the published show.
import { Color, Scene, Vector3, WebGLRenderer } from "three";
import { Rig, shot } from "../../hall/scene/camera";
import { Faces } from "../../hall/scene/faces";
import { Governor } from "../../hall/scene/govern";
import { inOut, lerp, makeShared, rgb } from "../../hall/scene/kit";
import { GOLD, LOOKS } from "../../hall/scene/look";
import { Particles } from "../../hall/scene/particles";
import { Props } from "../../hall/scene/props";
import { SEATS } from "../../hall/scene/seats";
import { Countdown, Emojis, Glows, THROW } from "../../hall/scene/sprites";
import { Stage } from "../../hall/scene/stage";
import { watchFonts } from "../../hall/scene/text";
import { Cannon } from "./cannon";
import { Cast } from "./cast";
import { Clock } from "./clock";
import { Lights, type Desk } from "./desk";
import { direct, type Cue } from "./direct";
import { Extras } from "./extras";
import { Floor } from "./floor";
import { Fx } from "./fx";
import { MineProps } from "./mineprops";
import { Party, PARTY } from "./party";
import { People } from "./people";
import { boardGap, makePlays, turnsIn, type Focus, type Play, type Span } from "./plays";
import { Marquee, Scoreboard } from "./signs";
import { Sky } from "./sky";
import type { Arena, ArenaOptions, Insets } from "./types";

export { webglAvailable } from "../../hall/scene/govern";

/** What the lab reads to print the cost of a frame. */
export interface ArenaInfo { calls: number; triangles: number; points: number; programs: number; textures: number; geometries: number; rung: number; level: number; ratio: number; people: number; }
const LANDINGS = 16, LOST_AFTER = 4000;
/** The seconds of the fanfare that carry a firework, and the two the party adds after it. */
const FIREWORKS = [1.6, 2.4, 3.2, 4.4, 5.4];
/** The trees, balloons or pumpkins of the date stand at the open ends of the stands: the middle belongs to the show. */
const SIDES: [number, number][] = [[-6.4, 2.9], [6.4, 2.9]];

export function createArena(canvas: HTMLCanvasElement, o: ArenaOptions): Arena & { _info: () => ArenaInfo } {
  const look = LOOKS[o.theme] ?? LOOKS.clasico, calm = o.calm, stages = o.stages, winners = o.winners;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
  renderer.setClearColor(new Color(look.sky[0]));
  const phone = Math.min(window.screen.width, window.screen.height) < 640 || window.matchMedia("(pointer: coarse)").matches;
  const governor = new Governor(window.devicePixelRatio || 1, phone);

  const shared = makeShared(), fonts = watchFonts(), scene = new Scene(), clock = new Clock(stages, calm), now = clock.now;
  const capacity = Math.min(o.participants.length, SEATS.length), faces = new Faces(fonts), people = new People(shared, faces, fonts, calm, capacity);
  let shape = 1, turns = turnsIn(stages, shape), plays = makePlays(stages, shape), mine = o.mine, cast = new Cast(o.participants, stages, winners, mine, clock.tl, plays, faces, people, capacity);
  const stage = new Stage(shared, look, true), floor = new Floor(shared, look), marquee = new Marquee(shared, fonts, stages, calm), board = new Scoreboard(shared, fonts);
  const sky = new Sky(shared), mines = new MineProps(shared), cannon = new Cannon(shared), party = new Party(shared, fonts), extras = cast.rest.length ? new Extras(shared, cast.dots) : null;
  const glows = new Glows(shared, true), fx = new Fx(shared, look, calm), particles = new Particles(shared, look, calm, FIREWORKS), emojis = new Emojis(shared), props = new Props(shared, look, o.theme, fonts, o.year, SIDES);
  const countdown = new Countdown(shared, fonts, new Vector3(), calm);
  scene.add(stage.group, props.group, floor.mesh, marquee.group, board.group, people.mesh, sky.group, mines.group, cannon.group, party.group, ...particles.list, fx.points, glows.mesh, emojis.points, countdown.mesh);
  if (extras) scene.add(extras.points);
  stage.setRows(cast.rows);

  const pick = (x: number, y: number): void => {
    if (!o.onPick) return;
    let best = -1, near = Infinity;
    for (let i = 0; i < people.count; i++) {
      if (people.sizeOf(i) <= 0) continue;
      people.head(i, v); v.y -= people.headRadius(i) * 1.3;
      if (!rig.toScreen(v, px)) continue;
      const d = Math.hypot(px.x - x, px.y - y), reach = Math.max(20, rig.pxAt(v, people.headRadius(i)) * 1.5);
      if (d < reach && d < near) { near = d; best = i; }
    }
    if (best >= 0) o.onPick(cast.shown[best]);
  };
  const rig = new Rig(canvas, pick), want = shot(), v = new Vector3(), px = { x: 0, y: 0 }, mineAt = new Vector3(), gold = rgb(GOLD);
  const focus: Focus = { x: 0, z: 0, r: 1, heat: 0 }, span: Span = { w: 1, d: 1, back: 1 };
  const cue: Cue = { drift: true, focus: null, mine: null, winners: winners.length, view: rig.view }, desk: Desk = { pointed: -1, tick: 0, focus: null };
  const lights = new Lights({ shared, look, stage, marquee, people, sky, mines, glows, fx, particles, rig });
  const pins = new Map<HTMLElement, string>();
  // Sparks owed to emojis still in the air.
  const landings = Array.from({ length: LANDINGS }, () => ({ at: -1, x: 0, y: 0, z: 0 }));
  let pointed = -1, level = -1, ratio = 0, width = 0, height = 0, raf = 0, last = 0, first = true, lost = false, lostTimer = 0, gone = false;

  const fit = (): void => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, q = governor.quality;
    if (w === width && h === height && q.ratio === ratio) return;
    width = w; height = h; ratio = q.ratio;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    rig.resize(w, h, ratio);
  };
  const tune = (): void => {
    const q = governor.quality;
    // Many people or a struggling phone: simpler bodies.
    if (q.level !== level) { level = q.level; people.setDetail(level > 0 && capacity <= 160); stage.setLevel(level); particles.setLevel(level); props.setLevel(level); }
    fit();
  };
  const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
  watcher?.observe(canvas);
  window.addEventListener("resize", fit);
  /** Where the board that counts stands in front of a round (x, z), and how big (in y). */
  const boardAt = (p: Play, ms: number, out: Vector3): Vector3 => { const s = p.span(ms, span); return p.kind === "wheel" ? out.set(-1.6, 0.8, p.R + 1.85) : out.set(0, Math.max(0.55, Math.min(1, s.w / 3.4)), s.d + boardGap(p.kind, s)); };

  /** Everything in its place for the instant the clock gives. */
  const compose = (dt: number): void => {
    clock.read(o.read(), dt);
    shared.uTime.value = now.amb;
    // What the panels leave free changed shape: the boards may lie better the other way.
    const view = rig.view.v / rig.view.h;
    if (Math.abs(view - shape) > 0.04) { shape = view; const t = turnsIn(stages, view); if (t !== turns) { turns = t; plays = makePlays(stages, view); cast.setPlays(plays); } }
    const play = plays[now.stage], next = now.gap > 0 ? plays[now.stage + 1] : null, on = !now.gap && now.party < 0 && now.T >= 0;
    cast.frame(now, people); people.commit(ratio);
    const hot = cast.hot >= 0 ? cast.hot : cast.flying;
    cue.focus = desk.focus = on && play.focus(now.at, focus) ? focus : null;
    cue.mine = hot >= 0 && now.party < 0 ? people.head(hot, mineAt) : null;
    desk.pointed = pointed < 0 ? -1 : cast.inst[pointed];
    direct(want, now, plays, cue);
    rig.update(want, now.amb, now.dt, first || calm || now.jumped);
    shared.uScale.value = rig.scale;

    glows.begin(); fx.begin();
    countdown.mesh.position.set(0, 2.2 + 1.6 * play.size, 0);
    desk.tick = countdown.update(now.T < 0 && now.T > -3000 ? -now.T : -1);
    floor.update(now, plays); sky.update(now, play, desk.focus, glows); mines.update(now, play, glows, countdown); cannon.update(now, play, next, rig.camera.position, glows, fx);
    party.update(now, winners.length, cast.inst[winners[0]] ?? -1, people); marquee.update(now, plays.length);
    boardAt(play, now.at, v);
    if (next) v.lerp(boardAt(next, 0, mineAt), inOut(now.gap));
    const shown = plays[Math.min(plays.length - 1, now.stage + (now.gap > 0.5 ? 1 : 0))];
    board.update(now, cast.left(now.T), shown.stage.isFinale ? 0 : shown.idx + 1, v.x, v.z, v.y * (now.party > PARTY.walk ? Math.max(0, 1 - (now.party - PARTY.walk) / 300) : 1));
    lights.update(now, plays, cast, desk, winners);
    glows.end(); fx.end();
    extras?.update(lerp(play.size, (next ?? play).size, now.gap));
    for (const l of landings) if (l.at >= 0 && now.amb >= l.at) { particles.burst(l.x, l.y, l.z, gold, 1.1, now.amb); l.at = -1; }
  };

  const frame = (time: number): void => {
    raf = requestAnimationFrame(frame);
    const ms = first ? 16 : time - last;
    last = time;
    if (lost) return;
    if (governor.frame(ms, time)) tune();
    compose(Math.min(0.1, Math.max(0, ms / 1000)));
    renderer.render(scene, rig.camera);
    for (const [el, id] of pins) {
      const i = cast.actor(id, now.T, people);
      const seen = i >= 0 && rig.toScreen(people.head(i, v), px) && px.x > -20 && px.x < width + 20 && px.y > -20 && px.y < height + 20;
      el.style.visibility = seen ? "visible" : "hidden";
      // --x lets whatever hangs from it stay inside the screen.
      if (seen) { el.style.transform = `translate(${px.x.toFixed(1)}px, ${px.y.toFixed(1)}px)`; el.style.setProperty("--x", `${px.x.toFixed(1)}px`); }
    }
    first = false;
  };

  const onLost = (e: Event): void => {
    // Asking to keep it is what lets the browser give it back.
    e.preventDefault(); lost = true;
    lostTimer = window.setTimeout(() => { if (lost && !gone) o.onLost?.(); }, LOST_AFTER);
  };
  const onRestored = (): void => { window.clearTimeout(lostTimer); lost = false; };
  canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onRestored);

  tune();
  raf = requestAnimationFrame(frame);

  /** Where something thrown starts or ends when nobody in the arena is named. */
  const offstage = (out: Vector3, toStage: boolean): Vector3 => (toStage ? out.set((Math.random() - 0.5) * 3, 2.6 + Math.random() * 1.4, (Math.random() - 0.5) * 2) : out.set((Math.random() - 0.5) * 6, 0.4, 8.5));
  const from = new Vector3(), to = new Vector3(), who = (userId: string | null): number => cast.actor(userId, now.T, people);

  return {
    setInsets: (i: Insets) => rig.setInsets(i),
    setMine(next) {
      if (next.size === mine.size && [...next].every((i) => mine.has(i))) return;
      mine = next; cast = new Cast(o.participants, stages, winners, mine, clock.tl, plays, faces, people, capacity);
      extras?.follow(cast.dots);
    },
    say: (userId) => people.say(who(userId), now.amb),
    react(emoji, sender, target) {
      const a = who(sender), b = who(target);
      if (a >= 0) { people.head(a, from); people.hit(a, now.amb); } else offstage(from, false);
      if (b >= 0) { people.head(b, to); people.hit(b, now.amb + THROW); } else offstage(to, true);
      emojis.fly(emoji, from, to, now.amb, Math.random());
      const l = landings.find((x) => x.at < 0);
      if (l) { l.at = now.amb + THROW; l.x = to.x; l.y = to.y; l.z = to.z; }
    },
    wave(userId) { const i = who(userId); if (i >= 0) people.feet(i, v); people.startWave(i >= 0 ? Math.atan2(v.x, -v.z) : -2.2, now.amb); },
    highlight: (index) => { pointed = index ?? -1; },
    follow(userId, el) { pins.set(el, userId); return () => { pins.delete(el); }; },
    setDrift: (on) => { cue.drift = on; },
    photo(w, h) {
      return new Promise((resolve) => {
        if (lost || gone || w < 1 || h < 1) return resolve(null);
        try {
          // All in one task: the picture is drawn at its own size, taken, and the arena is back before the screen is painted.
          const back = rig.pose(want, w, h), keep = { ...want }, drift = cue.drift;
          // Framed again for the picture's own shape: the winners on their podium, or the stage as it is.
          cue.drift = false; direct(want, now, plays, cue); cue.drift = drift;
          rig.update(want, now.amb, 0, true);
          renderer.setPixelRatio(1); renderer.setSize(w, h, false);
          shared.uScale.value = rig.scale; people.commit(1);
          renderer.render(scene, rig.camera);
          canvas.toBlob(resolve, "image/jpeg", 0.9);
          Object.assign(want, keep); back();
          renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
          shared.uScale.value = rig.scale; people.commit(ratio);
          renderer.render(scene, rig.camera);
        } catch { resolve(null); }
      });
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(raf); window.clearTimeout(lostTimer);
      watcher?.disconnect(); window.removeEventListener("resize", fit);
      canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onRestored);
      rig.dispose(); fonts.dispose(); pins.clear();
      for (const part of [faces, people, stage, floor, marquee, board, sky, mines, cannon, party, glows, fx, particles, emojis, props, countdown, extras]) part?.dispose();
      // The context stays: the same canvas gets the next arena when the theme changes.
      renderer.dispose();
    },
    _info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, programs: renderer.info.programs?.length ?? 0, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, rung: governor.rung, level, ratio, people: people.count }),
  };
}
