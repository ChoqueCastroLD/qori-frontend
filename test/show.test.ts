// The part of a raffle's show that can be reasoned about without a screen.
//   bun test
import { describe, expect, test } from "bun:test";
import { meteors, mines, partyAt, springs, wheel, type Spot } from "../src/components/show/arena/blocking";
import { podiumOf } from "../src/components/show/arena/party";
import { makePlays, turnFor, type Span } from "../src/components/show/arena/plays";
import { captionOf } from "../src/components/show/captions";
import { DEMO_ME, demoShow } from "../src/components/show/demo";
import { tell, toldBy } from "../src/components/show/facts";
import { endingOf, fatesOf } from "../src/components/show/fates";
import { wallFit } from "../src/components/show/hud/wall";
import { byeLine, clockOf, fateOf, finalLine, roundOf, ruleOf, safeLine, savedIn, tally, whereOf } from "../src/components/show/hud/words";
import { bombsPlan, GAP_MS, positionAt, rocketsPlan, roulettePlan, timelineOf } from "../src/components/show/timeline";
import { generateShowFor, type Show } from "../src/lib/fair/show";

const digest = (n: number) => new Bun.CryptoHasher("sha256").update(`show ${n}`).digest("hex");
const show = (tickets: number, winners = 1, seed = tickets, version = 3): Show => generateShowFor(version, { digest: digest(seed), ticketCount: tickets, winnersCount: winners, games: ["ROCKETS", "BOMBS", "ROULETTE"], finale: "ROULETTE" });
const SHOWS = [show(7), show(24, 3), show(31, 1, 5, 2), show(60, 1), show(92, 10, 4, 2), show(120, 5), show(300, 3), show(300, 40), show(900, 2)];
const each = (s: Show, game: string) => s.stages.map((stage, i) => ({ stage, i })).filter((x) => x.stage.game === game);
const p: Spot = { x: 0, z: 0 };

describe("meteor shower", () => {
  test("inside the circle at the moment of impact: whoever the draw says, and nobody else", () => {
    for (const s of SHOWS) for (const { stage, i } of each(s, "ROCKETS")) {
      const m = meteors(stage, i), plan = rocketsPlan(stage), out = new Set<number>();
      plan.waves.forEach((w, k) => {
        const z = m.zones[k], inside = stage.aliveBefore.filter((id) => !out.has(id) && Math.hypot(m.at(id, w.impactAt, p).x - z.x, p.z - z.z) < z.r);
        expect(inside.sort()).toEqual(w.victims.slice().sort());
        w.victims.forEach((id) => out.add(id));
      });
    }
  });
  test("nobody walks on top of anybody else in their ring, or off the stage", () => {
    for (const s of SHOWS) for (const { stage, i } of each(s, "ROCKETS")) {
      const m = meteors(stage, i), at = stage.aliveBefore.map((id) => ({ ...m.at(id, 5000, p) }));
      for (const a of at) expect(Math.hypot(a.x, a.z)).toBeLessThanOrEqual(1);
      const again = stage.aliveBefore.map((id) => ({ ...m.at(id, 5000, p) }));
      expect(again).toEqual(at);
      expect(m.pitch).toBeGreaterThan(0);
    }
  });
  test("the light ends where the meteor lands", () => {
    const { stage, i } = each(SHOWS[3], "ROCKETS")[0], m = meteors(stage, i);
    rocketsPlan(stage).waves.forEach((w, k) => { const a = m.aim(w.impactAt - 1)!; expect([a.x, a.z, a.part, a.wave]).toEqual([m.zones[k].x, m.zones[k].z, "fall", k]); expect(a.r).toBeCloseTo(m.zones[k].r); expect(m.aim(w.warnAt + 10)!.part).toBe("roam"); });
    expect(m.aim(-500)).toBeNull();
  });
});

describe("minefield", () => {
  test("a cross takes people from its row and its column only", () => {
    let crosses = 0;
    for (const s of SHOWS) for (const { stage, i } of each(s, "BOMBS")) {
      const m = mines(stage, i), plan = bombsPlan(stage);
      plan.evs.forEach((ev, k) => {
        if (ev.type !== "cross") return;
        crosses++;
        const lines = new Map(m.lines(ev.epoch, ev.target).map((l) => [l.slot, l.far]));
        for (const v of ev.victims) expect(lines.has(m.slotOf(ev.epoch, v))).toBe(true);
        expect(m.cross(k, ev.detAt - 1).over).toBe(ev.target);
        expect(m.cross(k, ev.detAt - 1).settled).toBe(true);
        // On its way it jumps from head to head: every jump runs from 0 to 1 and it ends sitting.
        for (let ms = ev.annEnd; ms < ev.detAt; ms += 37) { const c = m.cross(k, ms); expect(c.hop).toBeGreaterThanOrEqual(0); expect(c.hop).toBeLessThanOrEqual(1); if (c.settled) expect(c.hop).toBe(1); }
      });
    }
    expect(crosses).toBeGreaterThan(5);
  });
  test("one person per tile, turned or not, and nobody jumps between two instants", () => {
    for (const s of SHOWS) for (const { stage, i } of each(s, "BOMBS")) for (const turned of [false, true]) {
      const m = mines(stage, i, turned), plan = bombsPlan(stage), last = plan.epochs.length - 1, tiles = plan.epochs[last].ids.map((id) => { m.at(id, plan.ms, p); return `${p.x},${p.z}`; });
      expect(new Set(tiles).size).toBe(tiles.length);
      const id = plan.epochs[last].ids[0], a: Spot = { x: 0, z: 0 }, far = Math.max(m.size(0).wide, m.size(0).deep);
      for (let ms = 0; ms < plan.ms; ms += 40) { m.at(id, ms, a); m.at(id, ms + 10, p); expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeLessThan(far * 0.06); }
    }
  });
  test("boards turn to make people bigger, never into a queue", () => {
    let turned = 0;
    for (const s of SHOWS) for (const { stage, i } of each(s, "BOMBS")) for (const view of [0.6, 0.9, 1.2, 1.6, 2.2]) {
      const m = mines(stage, i, turnFor(view));
      bombsPlan(stage).epochs.forEach((_, e) => { const { wide, deep } = m.size(e); if (m.turned(e)) { turned++; expect(wide).toBeGreaterThan(2); expect(deep).toBeGreaterThanOrEqual(wide); } else if (view <= 0.6) expect(wide * 1.7).toBeGreaterThanOrEqual(deep); });
    }
    expect(turned).toBeGreaterThan(20);
  });
  test("the hopping one lands on who falls", () => {
    let n = 0;
    for (const s of SHOWS) for (const { stage, i } of each(s, "BOMBS")) bombsPlan(stage).evs.forEach((ev, k) => { if (ev.type !== "jump") return; n++; const h = mines(stage, i).hop(k, ev.detAt - 1); expect([h.from, h.left]).toEqual([ev.victims[0], 0]); });
    expect(n).toBeGreaterThan(0);
  });
});

describe("the games of old raffles", () => {
  test("the light stops on each one before they fall, in the published order", () => {
    const old = generateShowFor(null, { digest: digest(35), ticketCount: 35, winnersCount: 1, games: ["ELIMINATION", "DIGIT_REVEAL", "SQUID", "HORSE_RACE", "BOMBS"], finale: "BOMBS" });
    expect(old.stages.flatMap((s) => s.eliminated)).toHaveLength(34);
    old.stages.forEach((stage, i) => {
      if (stage.game === "BOMBS") return;
      const s = springs(stage, i), falls = timelineOf([stage]).stages[0].elims, where: Spot = { x: 0, z: 0 };
      stage.eliminated.forEach((id, k) => { const a = s.aim(falls[k] - 1)!; expect([a.id, a.settled]).toEqual([id, true]); s.at(id, falls[k] - 1, where); expect(a.x).toBeCloseTo(where.x); expect(a.z).toBeCloseTo(where.z); });
      expect(s.aim(falls.at(-1)! + 1)).toBeNull();
    });
  });
});

describe("the final", () => {
  test("whoever is aimed at is in front of the cannon when it fires", () => {
    for (const s of SHOWS) for (const { stage } of each(s, "ROULETTE")) {
      const w = wheel(stage);
      for (const it of roulettePlan(stage).items) {
        expect(Math.abs(w.angle(it.sh.aimedSlot, it.fireAt))).toBeLessThan(1e-6);
        expect(w.now(it.fireAt - 1).part).toBe("aim");
        expect(w.now(it.fireAt + 1)).toMatchObject({ part: "result", shot: it });
        expect(w.chambers(it, it.fireAt - 1)[it.sh.shot]).toBeNull();
        expect(w.chambers(it, it.fireAt)[it.sh.shot]).toBe(it.sh.hit);
      }
      expect(w.now(roulettePlan(stage).celebAt + 1).part).toBe("party");
    }
  });
  test("the party starts with the last shot", () => {
    for (const s of SHOWS) { const tl = timelineOf(s.stages), last = s.stages.at(-1)!, since = tl.stages.at(-1)!.start + (last.game === "ROULETTE" ? roulettePlan(last).celebAt : tl.stages.at(-1)!.ms); expect(partyAt(s.stages, since - tl.ms)).toBe(0); }
  });
});

describe("the rounds on the studio's floor", () => {
  const span: Span = { w: 0, d: 0, back: 0 };
  test("every ticket a round takes falls once, at a moment of the timeline", () => {
    for (const s of SHOWS) for (const tall of [false, true]) {
      const tl = timelineOf(s.stages), plays = makePlays(s.stages, tall ? 1.8 : 0.8);
      plays.forEach((play, i) => {
        expect([...play.fallAt.keys()].sort((a, b) => a - b)).toEqual(s.stages[i].eliminated.slice().sort((a, b) => a - b));
        expect([...play.fallAt.values()].sort((a, b) => a - b)).toEqual(tl.stages[i].elims);
        expect(play.hits.map((h) => h.t)).toEqual(play.hits.map((h) => h.t).sort((a, b) => a - b));
      });
    }
  });
  test("under the meteor's light, on the cross or by the piñata: only those who fall are shown in danger, until they do", () => {
    // The potato and the cannon are different: whoever holds it or faces it is in danger and may yet be spared.
    for (const s of SHOWS) for (const play of makePlays(s.stages, 1)) for (let ms = 0; ms < play.ms; ms += 173) {
      if (play.wheel || play.mines?.m.event(ms)?.ev.type === "jump") continue;
      for (const id of play.stage.aliveBefore) if (play.danger(id, ms) > 0) { expect(play.fallAt.has(id)).toBe(true); expect(ms).toBeLessThan(play.fallAt.get(id)!); }
    }
  });
  test("everybody stands inside what the camera is told to frame", () => {
    for (const s of SHOWS) for (const tall of [false, true]) for (const play of makePlays(s.stages, tall ? 1.8 : 0.8)) for (const ms of [0, play.ms / 2, play.ms]) {
      const { w, d, back } = play.span(ms, span);
      for (const id of play.stage.aliveBefore) { if ((play.fallAt.get(id) ?? Infinity) <= ms) continue; play.at(id, ms, p); expect(Math.abs(p.x)).toBeLessThanOrEqual(w + 0.01); expect(p.z).toBeLessThanOrEqual(d + 0.01); expect(p.z).toBeGreaterThanOrEqual(-back - 0.01); }
    }
  });
  test("every winner has a place of their own by the podium", () => {
    for (const n of [1, 2, 3, 5, 10, 40]) {
      const spots = Array.from({ length: n }, (_, k) => ({ ...podiumOf(k, n, { x: 0, y: 0, z: 0, size: 1 }) }));
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) expect(Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z)).toBeGreaterThan(0.6);
      expect(spots[0].y).toBeGreaterThan(spots[1]?.y ?? 0);
    }
  });
});

describe("the narrator", () => {
  const people = (s: Show) => Array.from({ length: s.ticketCount }, (_, i) => ({ number: i + 1, nickname: `P${i % 11}`, ownerId: `u${i % 11}`, avatarUrl: null, comment: null }));
  const told = (s: Show, upTo: number, mine: number[] = []) => { const all = tell({ stages: s.stages, timeline: timelineOf(s.stages), participants: people(s), mine: new Set(mine), winners: s.winners, startsAt: 0 }); return all.slice(0, toldBy(all, upTo)); };
  test("never says who wins before the end", () => {
    for (const s of SHOWS) { const ms = timelineOf(s.stages).ms; expect(told(s, ms - 1).some((f) => f.kind === "win")).toBe(false); expect(told(s, ms + 1).filter((f) => f.kind === "win")).toHaveLength(1); }
  });
  test("tells every fall once, in order, and only what has happened", () => {
    for (const s of SHOWS) {
      const tl = timelineOf(s.stages), all = told(s, tl.ms + 1), ids = all.map((f) => f.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(all.filter((f) => f.kind === "fall").flatMap((f) => f.tickets!).sort((a, b) => a - b)).toEqual(s.stages.flatMap((x) => x.eliminated).sort((a, b) => a - b));
      const half = tl.ms / 2, until = new Date(half).toISOString();
      expect(told(s, half)).toEqual(all.filter((f) => f.at <= until && f.id !== "end").slice(0, told(s, half).length));
      expect(told(s, half).every((f) => f.at <= until)).toBe(true);
    }
  });
  test("tells me about mine", () => {
    const s = SHOWS[3], mine = s.stages[0].eliminated.slice(0, 2), f = told(s, Infinity, mine).filter((x) => x.kind === "mine");
    expect(f.flatMap((x) => x.tickets!).sort()).toEqual(mine.slice().sort());
    expect(f.at(-1)!.text).toEndWith("Era el último.");
    expect(told(s, Infinity, s.winners).at(-1)!.text).toBe("Ganaste");
  });
  test("the pause between two rounds belongs to the one that ended", () => {
    const tl = timelineOf(SHOWS[3].stages), end = tl.stages[0].ms;
    expect(positionAt(tl, end + GAP_MS / 2)).toMatchObject({ stage: 0, step: SHOWS[3].stages[0].eliminated.length });
  });
});

describe("the demo", () => {
  test("a real draw where the visitor lives a bit of everything", () => {
    for (let seed = 1; seed < 40; seed++) {
      const d = demoShow(seed), mine = d.participants.flatMap((p, i) => (p.ownerId === DEMO_ME ? [i] : [])), final = d.show.stages.at(-1)!;
      expect(mine).toHaveLength(5);
      expect(mine.some((i) => final.aliveBefore.includes(i))).toBe(true);
      expect(mine.some((i) => d.show.stages[0].eliminated.includes(i))).toBe(true);
      expect(mine.includes(d.show.winners[0])).toBe(seed % 3 === 0);
    }
    expect(demoShow(4, { mine: 0 }).participants.some((p) => p.ownerId === DEMO_ME)).toBe(false);
    expect(demoShow(4, { tickets: 1, mine: 1 }).show.winners).toEqual([0]);
  });
});

describe("the line under the action", () => {
  const people = (s: Show) => Array.from({ length: s.ticketCount }, (_, i) => ({ number: i + 1, nickname: i % 9 ? `P${i}` : null, avatarUrl: null, comment: null }));
  test("never tells who falls before they do", () => {
    for (const s of [SHOWS[0], SHOWS[1], SHOWS[3], SHOWS[4], SHOWS[5]]) s.stages.forEach((stage, i) => {
      const t = timelineOf([stage]).stages[0], fallAt = new Map<number, number>();
      if (stage.game === "ROCKETS") rocketsPlan(stage).elims.forEach((e) => fallAt.set(e.id, rocketsPlan(stage).waves.find((w) => w.victims.includes(e.id))!.impactAt));
      if (stage.game === "BOMBS") bombsPlan(stage).elimAt.forEach((ms, id) => fallAt.set(id, ms));
      for (let ms = -500; ms < t.ms + 500; ms += 37) {
        const c = captionOf(stage, i, ms, people(s));
        if (!c) continue;
        expect(c.title.length + c.text.length).toBeLessThan(80);
        expect(c.text).not.toMatch(/undefined|NaN/);
        if (/^Sale|^Salen/.test(c.text)) for (const id of c.tickets ?? []) if (fallAt.has(id)) expect(fallAt.get(id)!).toBeLessThanOrEqual(ms);
      }
    });
  });
  test("tells the cannon's shots as they happen", () => {
    const s = SHOWS[3], i = s.stages.length - 1, stage = s.stages[i], ps = people(s);
    for (const it of roulettePlan(stage).items) {
      const who = ps[it.sh.aimed].nickname ?? `el ticket ${it.sh.aimed + 1}`;
      expect(captionOf(stage, i, it.fireAt - 1, ps)).toMatchObject({ text: `Apunta a ${who}`.replace("a el ", "al "), drum: { loaded: it.sh.bullets } });
      expect(captionOf(stage, i, it.fireAt + 1, ps)).toMatchObject({ title: it.sh.hit ? "Pum" : "Clic", text: it.sh.hit ? `Sale ${who}` : `${who} se salva` });
    }
    expect(captionOf(stage, i, roulettePlan(stage).celebAt + 1, ps)).toBeNull();
  });
});

describe("what became of each ticket", () => {
  test("everybody gets one place, and the last to fall is right behind the winners", () => {
    for (const s of SHOWS) {
      const fallen = s.stages.flatMap((x) => x.eliminated), all = fatesOf(Array.from({ length: s.ticketCount }, (_, i) => i), { stages: s.stages, fallen, winners: s.winners, total: s.ticketCount });
      expect(all.map((f) => f.place)).toEqual(Array.from({ length: s.ticketCount }, (_, i) => i + 1));
      expect(all.slice(0, s.winnersCount).map((f) => f.index)).toEqual(s.winners);
      for (const f of all) if (f.state === "out") expect(s.stages[f.stage].eliminated).toContain(f.index);
      if (fallen.length) expect(endingOf([all[s.winnersCount]], { stages: s.stages, total: s.ticketCount, winners: s.winnersCount, numberOf: (i) => i + 1 })).toContain(`quedó ${s.winnersCount + 1}.º de ${s.ticketCount}`);
    }
  });
  test("while it goes on, the ones still in come first and have no place", () => {
    const s = SHOWS[3], fallen = s.stages[0].eliminated.slice(0, 5), f = fatesOf([fallen[4], s.winners[0], fallen[0]], { stages: s.stages, fallen, winners: [], total: s.ticketCount });
    expect(f.map((x) => [x.index, x.state, x.place])).toEqual([[s.winners[0], "in", 0], [fallen[4], "out", s.ticketCount - 4], [fallen[0], "out", s.ticketCount]]);
    expect(endingOf([], { stages: s.stages, total: 1, winners: 1, numberOf: (i) => i })).toBeNull();
  });
});

describe("what the panels say", () => {
  const people = (s: Show) => Array.from({ length: s.ticketCount }, (_, i) => ({ number: i + 1, nickname: `P${i}`, avatarUrl: null, comment: null }));
  test("my tickets are called mine in the line under the action, and it always starts with a capital", () => {
    const s = SHOWS[3], i = s.stages.length - 1, stage = s.stages[i], ps = people(s);
    for (const it of roulettePlan(stage).items) {
      const mine = new Set([it.sh.aimed]), n = it.sh.aimed + 1;
      expect(captionOf(stage, i, it.fireAt - 1, ps, mine)!.text).toBe(`Apunta a tu ticket ${n}`);
      expect(captionOf(stage, i, it.fireAt + 1, ps, mine)!.text).toBe(it.sh.hit ? `Sale tu ticket ${n}` : `Tu ticket ${n} se salva`);
      expect(captionOf(stage, i, it.fireAt + 1, ps, new Set())!.text).toContain(`P${it.sh.aimed}`);
      // Getting away with it is told as such, and only then.
      expect(savedIn(captionOf(stage, i, it.fireAt + 1, ps, mine)!)).toBe(!it.sh.hit);
      expect(savedIn(captionOf(stage, i, it.fireAt - 1, ps, mine)!)).toBe(false);
    }
    for (const sh of SHOWS.slice(0, 5)) sh.stages.forEach((st, k) => { for (let ms = 0; ms < timelineOf([st]).ms; ms += 211) { const c = captionOf(st, k, ms, people(sh), new Set(st.aliveBefore)); if (c) expect(c.text[0]).toBe(c.text[0].toUpperCase()); } });
  });
  test("a round is named whole and explained in a line that fits a small phone", () => {
    const stages = SHOWS[3].stages;
    expect(roundOf(stages, 0)).toBe(`Ronda 1 de ${stages.length}`);
    expect(roundOf(stages, stages.length - 1)).toBe("La final");
    for (const g of ["ROCKETS", "BOMBS", "ROULETTE", "ELIMINATION", "SQUID", "otro"]) { expect(ruleOf(g).length).toBeLessThanOrEqual(42); expect(ruleOf(g)).toMatch(/^[A-ZÁÉÍÓÚ].*\.$/); }
    expect([clockOf(0), clockOf(83_400), clockOf(-5)]).toEqual(["0:00", "1:23", "0:00"]);
  });
  test("a ticket's fate in words: in, fallen where and in which place, or winner", () => {
    const s = SHOWS[1], fallen = s.stages.flatMap((x) => x.eliminated), o = { stages: s.stages, total: s.ticketCount, winners: s.winnersCount };
    const all = fatesOf(Array.from({ length: s.ticketCount }, (_, i) => i), { stages: s.stages, fallen, winners: s.winners, total: s.ticketCount }), first = all.at(-1)!, last = all[s.winnersCount];
    expect(fateOf(all[1], o)).toBe("Ganó, puesto 2");
    expect(fateOf(first, o)).toBe(`Cayó en la ronda 1, quedó ${s.ticketCount}.º de ${s.ticketCount}`);
    expect(fateOf(last, o)).toBe(`Cayó en la final, quedó ${s.winnersCount + 1}.º de ${s.ticketCount}`);
    expect([whereOf(first, o), whereOf(last, o), whereOf(all[0], o)]).toEqual([`Ronda 1, ${s.ticketCount}.º`, `Final, ${s.winnersCount + 1}.º`, "Puesto 1"]);
    const live = fatesOf([fallen[0], s.winners[0], fallen[1]], { stages: s.stages, fallen: fallen.slice(0, 1), winners: [], total: s.ticketCount });
    expect(fateOf(live[0], o)).toBe("En juego");
    expect([tally(live), tally(live.slice(2)), tally(live.slice(0, 1)), tally(all.slice(-2))]).toEqual(["2 de 3 en juego", "ya está en la tribuna", "en juego", "todos en la tribuna"]);
  });
  test("the goodbye says where it got and invites to stay; the final is celebrated", () => {
    expect(byeLine({ number: 45, lone: true, place: 12, total: 60 })).toBe("Tu ticket 45 ya está en la tribuna: quedó 12.º de 60. Quédate a ver quién gana.");
    expect(byeLine({ number: 45, lone: false, place: 12, total: 60 })).toStartWith("Tu último ticket, el 45,");
    expect([safeLine([17]), safeLine([17, 33])]).toEqual(["Uf. Tu ticket 17 se salvó", "Uf. Se salvaron 2 de tus tickets"]);
    expect([finalLine([17]), finalLine([17, 33])]).toEqual(["Tu ticket 17 está en la final", "Tienes 2 tickets en la final"]);
  });
  test("without 3D everybody fits on the wall, from one ticket to thousands", () => {
    for (const [n, w, h] of [[1, 300, 240], [60, 300, 240], [300, 340, 300], [3000, 300, 200], [3000, 900, 600], [20000, 300, 180]]) {
      const f = wallFit(n, w, h), rows = Math.ceil(n / f.cols);
      expect(f.cols * (f.cell + f.gap) - f.gap).toBeLessThanOrEqual(w);
      if (f.cell > 4) expect(rows * (f.cell + f.gap) - f.gap).toBeLessThanOrEqual(h);
    }
    expect(wallFit(60, 300, 240).cell).toBeGreaterThanOrEqual(24);
    expect(wallFit(1, 300, 240).cell).toBe(64);
  });
});
