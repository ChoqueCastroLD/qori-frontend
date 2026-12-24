// The draw algorithms live in qori-api and are mirrored here so the verifier can
// run them in the browser, and both sides compute how long a show lasts. Fails
// if the copies drift apart. Needs bun (it imports TypeScript):
//   bun scripts/check-mirror.mjs [path to qori-api]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const api = resolve(process.argv[2] ?? "../qori-api");
let bad = 0;
const report = (ok, what) => { console.log(`${ok ? "igual   " : "DISTINTO"} ${what}`); if (!ok) bad++; };

for (const [mine, theirs] of [["src/lib/fair/show.ts", "src/show.ts"], ["src/lib/fair/bingo.ts", "src/lib/bingo.ts"]]) {
  report(readFileSync(mine, "utf8").endsWith(readFileSync(`${api}/${theirs}`, "utf8")), `${mine} <-> ${theirs}`);
}

const { generateShowFor } = await import(`${api}/src/show.ts`);
const { bingoLetterMs, stageMs, showDurationMs } = await import(`${api}/src/lib/showTiming.ts`);
const { stagePlan, timelineOf } = await import(resolve("src/components/show/timeline.ts"));
const hex = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
let shows = 0, off = 0;
for (const N of [1, 2, 3, 5, 9, 16, 19, 20, 33, 77, 250, 900]) for (const W of [1, 3, 12]) for (const version of [1, 2, 3]) for (let k = 0; k < 4; k++) {
  const show = generateShowFor(version, { digest: await hex(`${N}/${W}/${k}`), ticketCount: N, winnersCount: W, games: ["ROCKETS", "BOMBS", "ROULETTE"], finale: "ROULETTE" });
  shows++;
  if (show.stages.some((s) => Math.abs(stagePlan(s).ms - stageMs(s)) > 0.001 || stagePlan(s).elims.length !== s.eliminated.length)) off++;
  else if (Math.abs(showDurationMs(show) - 1500 - timelineOf(show.stages).ms) > 0.001) off++;
}
report(off === 0, `duración de ${shows} shows (${off} distintos)`);
const { REVEAL, scaleFor } = await import(resolve("src/components/bingo/clock.ts"));
report([6, 8, 10, 18, 60].every((s) => Math.abs(bingoLetterMs(s * 1000) - REVEAL.letter * scaleFor(s * 1000)) < 0.001), "cuándo se ve la letra de una bola de bingo");
process.exit(bad ? 1 : 0);
