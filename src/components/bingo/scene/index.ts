// The 3D hall of the live bingo. `createHall` builds it on a canvas and returns
// what the panels can ask of it; on every frame it reads the clock and shows
// exactly that instant, so pausing, fast-forwarding or jumping just works.
import { Color, Scene, Vector3, WebGLRenderer } from "three";
import type { Hall, HallOptions, Insets, Participant } from "../types";
import { Rig, shot } from "./camera";
import { Crowd, type Change } from "./crowd";
import { direct, glance, type Cue } from "./direct";
import { Faces } from "./faces";
import { Finale } from "./finale";
import { Governor } from "./govern";
import { makeShared, rgb } from "./kit";
import { GOLD, LOOKS } from "./look";
import { Machine } from "./machine";
import { Mood, type Desk } from "./mood";
import { makeNow, readNow } from "./now";
import { Particles } from "./particles";
import { Props } from "./props";
import { crowdSize, ROWS } from "./seats";
import { Sign } from "./sign";
import { Countdown, Emojis, Glows, Ring, THROW } from "./sprites";
import { SIGN, Stage } from "./stage";
import { watchFonts } from "./text";

export function webglAvailable(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // The probe's context is given back at once: browsers only allow a handful.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}

/** What the lab reads to print the cost of a frame. */
export interface HallInfo { calls: number; triangles: number; points: number; programs: number; textures: number; geometries: number; rung: number; level: number; ratio: number; people: number; }
const LANDINGS = 16, LOST_AFTER = 4000;

export function createHall(canvas: HTMLCanvasElement, o: HallOptions): Hall & { _info: () => HallInfo } {
  const look = LOOKS[o.theme] ?? LOOKS.clasico, calm = o.calm;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
  renderer.setClearColor(new Color(look.sky[0]));
  const phone = Math.min(window.screen.width, window.screen.height) < 640 || window.matchMedia("(pointer: coarse)").matches;
  const governor = new Governor(window.devicePixelRatio || 1, phone);

  const shared = makeShared(), fonts = watchFonts(), scene = new Scene(), now = makeNow(calm);
  const faces = new Faces(fonts), crowd = new Crowd(shared, faces, calm), stage = new Stage(shared, look), machine = new Machine(shared, fonts), sign = new Sign(shared, fonts, calm);
  const finale = new Finale(shared), glows = new Glows(shared), particles = new Particles(shared, look, calm), emojis = new Emojis(shared), ring = new Ring(shared), props = new Props(shared, look, o.theme, fonts, o.year);
  const countdown = new Countdown(shared, fonts, new Vector3(0, SIGN.y - 0.1, SIGN.z + 2.6), calm);
  const mood = new Mood({ shared, look, stage, sign, machine, crowd, finale, glows, ring, particles });
  scene.add(stage.group, props.group, machine.group, sign.group, crowd.mesh, finale.group, ...particles.list, glows.mesh, ring.mesh, emojis.points, countdown.mesh);

  const pick = (x: number, y: number): void => {
    if (!o.onPick) return;
    let best = "", near = Infinity;
    crowd.forEach((i, id) => {
      crowd.head(i, v); v.y -= crowd.headRadius(i) * 1.3;
      if (!rig.toScreen(v, px)) return;
      const d = Math.hypot(px.x - x, px.y - y), reach = Math.max(20, rig.pxAt(v, crowd.headRadius(i)) * 1.5);
      if (d < reach && d < near) { near = d; best = id; }
    });
    if (best) o.onPick(best);
  };
  const rig = new Rig(canvas, pick), want = shot(), v = new Vector3(), px = { x: 0, y: 0 };
  const cue: Cue = { drift: true, held: false, leader: null, focus: finale.focus, lift: 0, mine: false, tension: 0, cosy: 0 }, leaderHead = new Vector3();
  const desk: Desk = { pointed: -1, newcomer: -1, newcomerAt: -100, glance: 0, leader: -1, missing: 24, tick: 0 };
  const change: Change = { helped: 0, total: 0, arrived: [] };
  const pins = new Map<HTMLElement, string>();
  // Sparks owed to emojis still in the air.
  const landings = Array.from({ length: LANDINGS }, () => ({ at: -1, x: 0, y: 0, z: 0 }));
  let pointed: string | null = null, listedAt = -1, level = -1, ratio = 0, width = 0, height = 0, raf = 0, last = 0, first = true, lost = false, lostTimer = 0, gone = false;

  const fit = (): void => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, q = governor.quality;
    if (w === width && h === height && q.ratio === ratio) return;
    width = w; height = h; ratio = q.ratio;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    rig.resize(w, h, ratio);
  };
  const tune = (): void => {
    const q = governor.quality;
    if (q.level !== level) { level = q.level; crowd.setDetail(level > 0); stage.setLevel(level); particles.setLevel(level); props.setLevel(level); }
    fit();
  };
  const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
  watcher?.observe(canvas);
  window.addEventListener("resize", fit);

  const frame = (time: number): void => {
    raf = requestAnimationFrame(frame);
    const ms = first ? 16 : time - last;
    last = time;
    if (lost) return;
    if (governor.frame(ms, time)) tune();
    readNow(now, o.read(), Math.min(0.1, Math.max(0, ms / 1000)));
    shared.uTime.value = now.amb;
    stage.setRows(Math.min(ROWS, Math.max(3, crowd.seating.top + 1)));

    desk.pointed = crowd.indexOf(pointed);
    const playing = now.stage === "playing" && now.party < 0;
    cue.held = rig.held; cue.tension = mood.tension; cue.lift = finale.lift; cue.mine = finale.mine;
    cue.leader = playing && desk.leader >= 0 && desk.missing <= 6 ? crowd.head(desk.leader, leaderHead) : null;
    desk.glance = glance(now, cue);
    direct(want, now, cue);
    rig.update(want, now.amb, now.dt, first || calm);
    shared.uScale.value = rig.scale;

    machine.update(now, rig);
    desk.tick = countdown.update(now.stage === "lobby" ? now.left : -1);
    mood.update(now, desk);
    for (const l of landings) if (l.at >= 0 && now.amb >= l.at) { particles.burst(l.x, l.y, l.z, gold, 1.1, now.amb); l.at = -1; }
    renderer.render(scene, rig.camera);

    for (const [el, id] of pins) {
      const i = crowd.indexOf(id);
      const on = i >= 0 && rig.toScreen(crowd.head(i, v), px) && px.x > -20 && px.x < width + 20 && px.y > -20 && px.y < height + 20;
      el.style.visibility = on ? "visible" : "hidden";
      // --x lets whatever hangs from it stay inside the screen.
      if (on) { el.style.transform = `translate(${px.x.toFixed(1)}px, ${px.y.toFixed(1)}px)`; el.style.setProperty("--x", `${px.x.toFixed(1)}px`); }
    }
    first = false;
  };
  const gold = rgb(GOLD);

  const onLost = (e: Event): void => {
    // Asking to keep it is what lets the browser give it back.
    e.preventDefault(); lost = true;
    lostTimer = window.setTimeout(() => { if (lost && !gone) o.onLost?.(); }, LOST_AFTER);
  };
  const onRestored = (): void => { window.clearTimeout(lostTimer); lost = false; };
  canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onRestored);

  tune();
  raf = requestAnimationFrame(frame);

  /** Where something thrown starts or ends when nobody in the stands is named. */
  const offstage = (out: Vector3, toStage: boolean): Vector3 => (toStage ? out.set((Math.random() - 0.5) * 3, 4.3 + Math.random() * 1.4, 1.4 + Math.random()) : out.set((Math.random() - 0.5) * 6, 0.4, 8.5));
  const from = new Vector3(), to = new Vector3();

  return {
    setPlayers(players: Participant[], meId: string | null) {
      // One more ball than the last list: what changed is acted out. Anything else is just shown.
      const live = listedAt >= 0 && now.n - listedAt === 1 && now.stage === "playing" && now.party < 0;
      listedAt = now.n;
      crowd.setPlayers(players, meId, now.amb, live, change);
      if (live && change.helped) crowd.roar(now.amb + 0.1, Math.min(1, 0.2 + (change.helped / Math.max(1, change.total)) * 2.6));
      if (change.arrived.length) { desk.newcomer = change.arrived[change.arrived.length - 1]; desk.newcomerAt = now.amb + ((change.arrived.length - 1) % 8) * 0.12; }
      cue.cosy = (crowdSize(players.length) - 1) / (crowdSize(0) - 1);
      const c = crowd.closest();
      desk.leader = c.i; desk.missing = c.missing;
    },
    setInsets: (i: Insets) => rig.setInsets(i),
    say: (userId) => crowd.say(crowd.indexOf(userId), now.amb),
    react(emoji, sender, target) {
      const a = crowd.indexOf(sender), b = crowd.indexOf(target);
      if (a >= 0) { crowd.head(a, from); crowd.hit(a, now.amb); } else offstage(from, false);
      if (b >= 0) { crowd.head(b, to); crowd.hit(b, now.amb + THROW); } else offstage(to, true);
      emojis.fly(emoji, from, to, now.amb, Math.random());
      const l = landings.find((x) => x.at < 0);
      if (l) { l.at = now.amb + THROW; l.x = to.x; l.y = to.y; l.z = to.z; }
    },
    wave: (userId) => crowd.startWave(crowd.indexOf(userId), now.amb),
    cheer(userIds) {
      userIds.forEach((id, k) => {
        const i = crowd.indexOf(id);
        if (i < 0) return;
        crowd.cheer(i, now.amb + (k % 10) * 0.04);
        if (k < 5) { crowd.head(i, v); particles.burst(v.x, v.y, v.z, gold, 0.9, now.amb); }
      });
    },
    highlight: (userId) => { pointed = userId; crowd.highlight(userId); },
    follow(userId, el) { pins.set(el, userId); return () => { pins.delete(el); }; },
    setDrift: (on) => { cue.drift = on; },
    photo(w, h) {
      return new Promise((resolve) => {
        if (lost || gone || w < 1 || h < 1) return resolve(null);
        try {
          // All in one task: the picture is drawn at its own size, taken, and the hall is back before the screen is painted.
          const winners = finale.count > 0 && finale.lift > 0.9;
          Object.assign(want, shot(), winners ? { x: finale.focus.x, y: 2, z: finale.focus.z, dist: 11.5 } : { y: 2.4 });
          const back = rig.pose(want, w, h);
          renderer.setPixelRatio(1); renderer.setSize(w, h, false);
          shared.uScale.value = rig.scale;
          renderer.render(scene, rig.camera);
          canvas.toBlob(resolve, "image/jpeg", 0.9);
          back();
          renderer.setPixelRatio(ratio); renderer.setSize(width, height, false);
          shared.uScale.value = rig.scale;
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
      for (const part of [faces, crowd, stage, machine, sign, finale, glows, ring, particles, emojis, props, countdown]) part.dispose();
      // The context stays: the same canvas gets the next hall when the theme changes.
      renderer.dispose();
    },
    _info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, programs: renderer.info.programs?.length ?? 0, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, rung: governor.rung, level, ratio, people: crowd.size }),
  };
}
