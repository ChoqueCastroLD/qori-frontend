// What is happening right now, in a few words: the line under the action. A pure
// function of the published show and the clock, that never says a thing before
// it can be seen on the stage.
import type { ShowStage } from "../../lib/fair/show";
import { meteors, mines, springs, wheel, type Meteors, type Mines, type Springs, type Wheel } from "./arena/blocking";
import type { Participant } from "./shared";
import { BOMBS, rocketsPlan, stagePlan } from "./timeline";

export interface Caption {
  /** Changes when the line does: something to animate by. */
  key: string;
  title: string; text: string;
  /** Tickets it's about, when they can already be told. */
  tickets?: number[];
  /** 3, 2, 1 before it goes off. */
  count?: number;
  /** It's about to happen, or happening. */
  hot?: boolean;
  /** The cannon: how many of its six chambers carry confetti and what came out of the ones used. */
  drum?: { loaded: number; seen: (boolean | null)[] };
}

const cache = new WeakMap<ShowStage, Meteors | Mines | Springs | Wheel>();
function of<T extends Meteors | Mines | Springs | Wheel>(stage: ShowStage, make: () => T): T { let v = cache.get(stage) as T | undefined; if (!v) { v = make(); cache.set(stage, v); } return v; }
const many = (n: number, one: string, more: string) => (n === 1 ? one : more.replace("%", String(n)));
/** How long the news of a hit stays. */
const NEWS_MS = 1500;

/** `at`: ms into the stage. Null when there is nothing to say (a pause, the party). `mine`: tickets of whoever
 * is looking, called "tu ticket 45" instead of by their own name. */
export function captionOf(stage: ShowStage, stageIdx: number, at: number, participants: Participant[], mine?: ReadonlySet<number>): Caption | null {
  const c = lineOf(stage, stageIdx, at, participants, mine);
  if (c) c.text = c.text[0].toUpperCase() + c.text.slice(1);
  return c;
}
function lineOf(stage: ShowStage, stageIdx: number, at: number, participants: Participant[], mine?: ReadonlySet<number>): Caption | null {
  const name = (id: number) => (mine?.has(id) ? `tu ticket ${participants[id]?.number ?? id + 1}` : participants[id]?.nickname || `el ticket ${participants[id]?.number ?? id + 1}`);
  const to = (id: number) => `a ${name(id)}`.replace(/^a el /, "al ");
  if (at < 0) return null;
  if (stage.game === "ROCKETS") {
    const { waves } = rocketsPlan(stage), hit = waves.findLastIndex((w) => at >= w.impactAt), last = waves[hit];
    if (last && at < last.impactAt + NEWS_MS) return { key: `m${hit}x`, title: "Meteorito", text: many(last.victims.length, `Sale ${name(last.victims[0])}`, "Salen %"), tickets: last.victims, hot: true };
    const aim = of(stage, () => meteors(stage, stageIdx)).aim(at);
    if (!aim) return null;
    const turn = `Meteorito ${aim.wave + 1} de ${waves.length}`;
    return aim.part === "roam" ? { key: `m${aim.wave}`, title: turn, text: "La luz busca dónde caerá" } : { key: `m${aim.wave}f`, title: turn, text: "Sale quien quede dentro del círculo", hot: true };
  }
  if (stage.game === "BOMBS") {
    const m = of(stage, () => mines(stage, stageIdx)), now = m.event(at);
    if (!now) return null;
    const { ev, i, announcing } = now, out = ev.victims.filter((v) => at >= (ev.elimAt.get(v) ?? Infinity));
    if (ev.type === "cross") {
      const title = "Bomba en cruz", c = m.cross(i, at);
      if (at >= ev.detAt) return { key: `b${i}x`, title, text: many(out.length, "Sale 1", "Salen %"), tickets: out, hot: true };
      return announcing || !c.settled ? { key: `b${i}`, title, text: "Se lleva toda la fila y toda la columna" } : { key: `b${i}f`, title, text: "Se lleva toda la fila y toda la columna", count: at >= ev.detAt - BOMBS.COUNT_EACH * 3 ? c.beat : undefined, hot: true };
    }
    if (ev.type === "pine") {
      const title = "Piñata", landed = at >= ev.annEnd + BOMBS.DROP;
      if (at >= ev.detAt) return { key: `b${i}x`, title, text: `Se salva ${name(ev.host)}. Sus vecinos, no`, tickets: out, hot: true };
      return landed ? { key: `b${i}f`, title, text: `Le cayó ${to(ev.host)}: se salva, sus vecinos no`, tickets: [ev.host], hot: true } : { key: `b${i}`, title, text: "Quien la recibe se salva, sus vecinos no" };
    }
    const title = "Papa caliente", h = m.hop(i, at);
    if (at >= ev.detAt) return { key: `b${i}x`, title, text: `Le reventó ${to(ev.victims[0])}`, tickets: out, hot: true };
    return announcing || !h.landed ? { key: `b${i}`, title, text: "Sale quien la tenga cuando reviente" } : { key: `b${i}h${h.left}`, title, text: `La tiene ${name(h.from)}`, tickets: [h.from], hot: h.left === 0 };
  }
  if (stage.game === "ROULETTE") {
    const w = of(stage, () => wheel(stage)), { part, k, shot } = w.now(at);
    if (part === "party" || !shot) return null;
    const { bullets: loaded, aimed, cycle, hit, shot: nth } = shot.sh, seen = w.chambers(shot, at), who = name(aimed), key = `c${cycle}`;
    if (part === "wait" || part === "open") return { key: `${key}a`, title: "El cañón se abre", text: "Tiene seis cámaras" };
    if (part === "load") { const n = Math.min(loaded, Math.floor(k * loaded) + 1); return { key: `${key}l${n}`, title: "Se carga el cañón", text: many(n, "1 cámara de 6 con confeti", "% cámaras de 6 con confeti"), drum: { loaded: n, seen } }; }
    const drum = { loaded, seen };
    if (part === "close" || part === "whirl") return { key: `${key}g`, title: "Gira el tambor", text: `${many(loaded, "1 cámara cargada", "% cámaras cargadas")}, nadie sabe cuál${loaded === 1 ? "" : "es"}`, drum };
    if (part === "turn") return { key: `${key}t${nth}`, title: `Tiro ${nth + 1} de 6`, text: "La rueda elige", drum };
    if (part === "aim") return { key: `${key}p${nth}`, title: `Tiro ${nth + 1} de 6`, text: `Apunta ${to(aimed)}`, tickets: [aimed], hot: true, drum };
    return { key: `${key}r${nth}`, title: hit ? "Pum" : "Clic", text: hit ? `Sale ${who}` : `${who} se salva`, tickets: [aimed], hot: hit, drum };
  }
  const falls = stagePlan(stage).elims, i = falls.findLastIndex((t) => at >= t), aim = of(stage, () => springs(stage, stageIdx)).aim(at);
  if (aim?.settled) return { key: `r${i + 1}f`, title: "La luz se detiene", text: `Le toca ${to(aim.id)}`, tickets: [aim.id], hot: true };
  return i >= 0 ? { key: `r${i}x`, title: "La luz elige", text: `Sale ${name(stage.eliminated[i])}`, tickets: [stage.eliminated[i]] } : { key: "r", title: "La luz elige", text: "Uno por uno" };
}
