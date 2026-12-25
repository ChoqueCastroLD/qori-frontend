// The part of the bingo hall that can be reasoned about without a screen.
//   bun test
import { describe, expect, test } from "bun:test";
import { finaleAt, phaseAt, REVEAL, scaleFor, type Pulse } from "../src/components/bingo/clock";
import { DEMO_ME, demoGame } from "../src/components/bingo/demo";
import { framesOf, winningCard } from "../src/components/bingo/engine";
import { phrasesFor } from "../src/components/bingo/phrases";
import { endMoment, momentsOf, names } from "../src/components/bingo/moments";
import { feedOf, mentions, splitMentions } from "../src/components/hall/chat/story";
import { magicOf } from "../src/components/hall/magic";
import { themeOf, yearOf } from "../src/components/hall/theme";
import { lettersLeft } from "../src/components/bingo/useGuess";

const at = "2026-12-31T01:50:00.000Z";
const { game, winners } = demoGame(20260905), frame = framesOf(game);

describe("the clock", () => {
  test("a reveal always fits between two balls", () => {
    for (const s of [6, 8, 10, 18, 60]) expect(REVEAL.end * scaleFor(s * 1000)).toBeLessThanOrEqual(s * 1000 * 0.781);
    expect([0, 1350, 2600, 3700, 5300].map((t) => phaseAt(t, 1))).toEqual(["flight", "letter", "number", "call", null]);
    expect(phaseAt(-1, 1)).toBeNull();
  });
  test("the party starts when the winning ball has been called", () => {
    const p: Pulse = { stage: "playing", balls: [1], since: 5300, scale: 1, gap: 10_000, left: Infinity, over: true, speed: 1 };
    expect(finaleAt(p)).toBe(0);
    expect(finaleAt({ ...p, since: 5000 })).toBeLessThan(0);
    expect(finaleAt({ ...p, over: false })).toBeLessThan(0);
  });
});

describe("the narrator", () => {
  const scene = (n: number) => ({ players: frame(n).players, meId: DEMO_ME });
  const all = Array.from({ length: game.last + 1 }, (_, i) => momentsOf({ balls: game.balls.slice(0, i + 1), at, had: 3, before: scene(i), after: scene(i + 1) }));
  test("tells every ball once, and never the winner before time", () => {
    expect(all.map((l) => l[0].ball!.number)).toEqual(game.balls.slice(0, game.last + 1));
    const ids = all.flat().map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(all.flat().some((m) => m.kind === "win")).toBe(false);
  });
  test("each person is one number away only once", () => {
    const near = all.flat().filter((m) => m.kind === "near").flatMap((m) => m.userIds!);
    expect(new Set(near).size).toBe(near.length);
    expect(near).toContain(winners[0].userId!);
  });
  test("tells streaks and milestones", () => {
    const say = (balls: number[]) => momentsOf({ balls, at, had: 0, before: null, after: scene(0) }).map((m) => m.text);
    expect(say([1, 2, 3])).toEqual(["Salió B 3", "3 bolas seguidas con B"]);
    expect(say(game.balls.slice(0, 25)).at(-1)).toBe("Van 25 bolas, quedan 50 en la máquina");
  });
  test("names people the way one would", () => {
    const p = (...n: string[]) => n.map((nickname) => ({ nickname }));
    expect([p("Ana"), p("Ana", "Luis"), p("Ana", "Luis", "Eva"), p("Ana", "Luis", "Eva", "Leo", "Paz")].map(names)).toEqual(["Ana", "Ana y Luis", "Ana, Luis y Eva", "Ana, Luis y 3 más"]);
    const w = (userId: string, nickname: string, shareUsd: number) => ({ ...winners[0], userId, nickname, shareUsd });
    expect(endMoment(at, [w("a", "Ana", 25), w("b", "Luis", 25)], "me").text).toBe("Bingo de Ana y Luis. Se reparten $25 cada uno.");
    expect(endMoment(at, [w("a", "Ana", 50)], null).text).toBe("Bingo de Ana. Se lleva $50.");
    expect(endMoment(at, [w("me", "Yo", 50)], "me").text).toBe("Bingo. Ganaste $50.");
    expect(endMoment(at, [w("a", "Ana", 25), w("me", "Yo", 25)], "me").text).toBe("Bingo tuyo y de Ana. Se reparten $25 cada uno.");
  });
});

test("the winning card is full exactly at the winning ball", () => {
  for (const seed of [2, 4, 26, 20260905]) {
    const g = demoGame(seed);
    for (const w of g.winners) {
      const card = winningCard(g.game, w.userId)!, nums = [card.B, card.I, card.N, card.G, card.O].flat().filter((n) => n !== null);
      expect(nums).toHaveLength(24);
      expect(nums.every((n) => g.game.balls.indexOf(n!) <= g.game.last)).toBe(true);
      expect(nums).toContain(g.game.balls[g.game.last]);
    }
    expect(winningCard(g.game, g.game.players.find((p) => !g.winners.some((w) => w.userId === p.userId))!.userId)).toBeNull();
  }
});

describe("the chat", () => {
  const msg = (id: string, s: number, text = "hola") => ({ id, userId: "u", nickname: "Ana", avatarUrl: null, text, createdAt: new Date(Date.parse(at) + s * 1000).toISOString() });
  const ball = (n: number, s: number) => ({ id: `b${n}`, at: new Date(Date.parse(at) + s * 1000).toISOString(), kind: "ball" as const, text: "" });
  test("mixes what's said with what happens, and keeps quiet balls together", () => {
    const feed = feedOf([msg("1", 15), msg("2", 16), msg("3", 99)], [ball(1, 10), ball(2, 14), ball(3, 20), { ...ball(4, 20), id: "x", kind: "near" }, ball(5, 30)]);
    expect(feed.map((f) => (f.type === "run" ? f.moments.map((b) => b.id).join("+") : f.type === "message" ? f.message.id : "suceso"))).toEqual(["b1+b2", "1", "2", "b3", "suceso", "b5", "3"]);
  });
  test("finds who is being called, spaces and accents included", () => {
    expect(splitMentions("oye @Ana María, y @ana también. @nadie", ["Ana", "Ana María"]).filter((p) => p.name).map((p) => p.name)).toEqual(["Ana María", "Ana"]);
    expect(splitMentions("sin nadie", ["Ana"])).toEqual([{ text: "sin nadie" }]);
    expect(splitMentions("a@b", ["Ana"]).map((p) => p.text).join("")).toBe("a@b");
    expect([mentions("hola @JOSÉ!", "José"), mentions("hola José", "José"), mentions("x", null)]).toEqual([true, false, false]);
  });
  test("some words do something, but only as words", () => {
    expect(["hagan la ola", "Olaaa!", "hola", "mucha SUERTE", "Vamos!", "bingo", "un bingote", "consuelo"].map(magicOf)).toEqual(["wave", "wave", null, "luck", "party", "party", null, null]);
  });
  test("suggests what one would say at that point", () => {
    const base = { status: "drawing", balls: [1, 2], cards: [], winners: [], meId: "me" } as any, card = { seq: 1, B: [1, 2, 3, 4, 5], I: [16, 17, 18, 19, 20], N: [31, 32, null, 33, 34], G: [46, 47, 48, 49, 50], O: [61, 62, 63, 64, 65] };
    const but = (...out: number[]) => new Set(Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => !out.includes(n)));
    expect(phrasesFor({ ...base, cards: [card] }, but(45, 64))[0]).toBe("Me falta el 64");
    expect(phrasesFor({ ...base, cards: [card] }, but(64, 65))[0]).toBe("Me faltan 2");
    expect(phrasesFor({ ...base, status: "finished", winners: [{ userId: "x", nickname: "Ana María" }] }, but())[0]).toBe("Felicidades, Ana");
    expect(phrasesFor({ ...base, status: "finished", winners: [{ userId: "me", nickname: "Yo" }] }, but())[0]).toBe("Gracias a todos");
  });
});

test("the clue for guessing is what's left in the machine", () => {
  expect(lettersLeft([])).toEqual({ B: 15, I: 15, N: 15, G: 15, O: 15 });
  expect(lettersLeft([1, 15, 16, 75])).toEqual({ B: 13, I: 14, N: 15, G: 15, O: 14 });
});

test("the hall dresses for the title or, failing that, for the date in Peru", () => {
  expect(themeOf("Bingo Navideño 2026", "2026-07-01")).toBe("navidad");
  expect(themeOf("Bingo de Año Nuevo", null)).toBe("ano-nuevo");
  expect(themeOf("Bingo Halloween 2026", null)).toBe("halloween");
  expect(themeOf("Bingo", "2026-12-15T04:00:00Z")).toBe("clasico"); // still the 14th in Lima
  expect(themeOf("Bingo", "2026-12-15T06:00:00Z")).toBe("navidad");
  expect(themeOf("Bingo", "2027-01-02T20:00:00Z")).toBe("ano-nuevo");
  expect([yearOf("Bingo de Año Nuevo 2027", null), yearOf("Fin de año", "2026-12-31T01:50:00Z"), yearOf("Año nuevo", "2027-01-01T20:00:00Z")]).toEqual([2027, 2027, 2027]);
});
