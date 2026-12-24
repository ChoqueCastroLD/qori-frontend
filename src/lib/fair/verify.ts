// Re-runs a finished draw from its published data, inside the visitor's own
// browser. Nothing here asks our server "is this right?": it recomputes every
// step and fetches the random value straight from drand.
import type { Fairness, Winner } from "../api";
import { ballOrder, colsToCard, completionIndex, type BingoCols } from "./bingo";
import { generateShowFor, type GameType, type Show } from "./show";

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(key: string, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}

// drand's default chain: round 1 was emitted at GENESIS and one follows every 30 s.
const GENESIS = 1595431050, PERIOD = 30;
const roundAt = (ms: number) => Math.floor((Math.floor(ms / 1000) - GENESIS) / PERIOD) + 1;
const RELAYS = ["https://api.drand.sh", "https://api2.drand.sh", "https://drand.cloudflare.com"];

async function drandValue(round: string): Promise<string | null> {
  for (const base of RELAYS) {
    try {
      const res = await fetch(`${base}/public/${round}`, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const j = await res.json();
      // On this chain the random value is the hash of the signature.
      const sig = Uint8Array.from(j.signature.match(/../g).map((x: string) => parseInt(x, 16)));
      return hex(await crypto.subtle.digest("SHA-256", sig));
    } catch { /* next relay */ }
  }
  return null;
}

export type CheckId = "seed" | "list" | "drand" | "result";
export interface Check {
  id: CheckId;
  /** null = it couldn't be checked (drand unreachable), which is not a failure. */
  ok: boolean | null;
  title: string;
  detail: string;
}
export interface Participant { number: number; ownerId: string | null; nickname: string | null; avatarUrl: string | null; username?: string | null; boughtAt?: string | null; }
export interface AuditCard { seq: number; key: string; ownerId: string; cols: BingoCols; won: boolean; }
export interface Outcome {
  ok: boolean;
  checks: Check[];
  show?: { result: Show; participants: Participant[] };
  bingo?: { balls: number[]; lastBall: number; cards: AuditCard[]; players: Map<string, { nickname: string; avatarUrl: string | null }>; winningSeqs: number[] };
}

export class NotVerifiable extends Error {}

const get = async (path: string) => {
  const res = await fetch(`/api${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/** Verify one raffle, reporting each check as soon as it is known. */
export async function verifyRaffle(slug: string, onCheck: (c: Check) => void = () => {}): Promise<Outcome> {
  const raffle = await get(`/raffles/${encodeURIComponent(slug)}`);
  if (raffle.legacy) throw new NotVerifiable("Este sorteo se hizo a mano antes de que existiera la plataforma, así que no tiene datos para verificarlo.");
  if (raffle.status !== "DRAWN") throw new NotVerifiable(raffle.status === "DRAWING" ? "El sorteo todavía está en vivo. Podrás verificarlo en cuanto termine." : "Este sorteo todavía no se ha realizado.");
  const f = raffle.fairness as Fairness, published = raffle.winners as Winner[];
  const data = await get(raffle.kind === "BINGO" ? `/raffles/${slug}/bingo/audit` : `/raffles/${slug}/show`);

  const checks: Check[] = [];
  const add = (c: Check) => { checks.push(c); onCheck(c); };

  add({
    id: "seed", ok: (await sha256(f.serverSeed!)) === f.commitment,
    title: "La semilla es la que se comprometió al abrir",
    detail: `Publicamos su huella antes de vender ${raffle.kind === "BINGO" ? "la primera tarjeta" : "el primer ticket"}. La semilla revelada da exactamente esa huella.`,
  });

  const list = raffle.kind === "BINGO"
    ? (data.cards as AuditCard[]).map((c) => `${c.seq}:${c.key}:${c.ownerId}`).join("|")
    : (data.participants as Participant[]).map((p) => `${p.number}:${p.ownerId ?? ""}`).join("|");
  add({
    id: "list", ok: (await sha256(list)) === f.ticketsRoot,
    title: "La lista de participantes no cambió",
    detail: raffle.kind === "BINGO" ? `Las ${data.cards.length} tarjetas en juego dan la huella publicada al cierre.` : `Los ${data.participants.length} tickets dan la huella publicada al cierre.`,
  });

  const value = await drandValue(f.drandRound!);
  const sealedFirst = (f.version ?? 1) >= 2 && !!f.frozenAt;
  const expected = sealedFirst ? roundAt(new Date(f.frozenAt!).getTime()) + 1 : roundAt(new Date(raffle.closesAt).getTime());
  const rightRound = Number(f.drandRound) === expected;
  add({
    id: "drand", ok: value === null ? null : value === f.drandValue && rightRound,
    title: value === null ? "No pudimos consultar drand desde aquí" : "El azar salió de drand",
    detail: value === null
      ? "Tu conexión no llega a sus servidores ahora mismo. El resto de la comprobación sigue siendo válida."
      : `Tu navegador pidió la ronda ${f.drandRound} directamente a drand y coincide. ${sealedFirst ? "Se emitió después de cerrar la lista, así que nadie pudo conocerla antes." : "Es la que correspondía a la hora de cierre."}`,
  });

  const digest = await hmac(f.serverSeed!, `${f.drandRound}:${f.drandValue}:${f.ticketsRoot}`);
  let ok: boolean, detail: string;
  const extra: Partial<Outcome> = {};
  if (raffle.kind === "BINGO") {
    const cards = data.cards as AuditCard[], balls = ballOrder(digest);
    const done = cards.map((c) => completionIndex(colsToCard(c.cols), balls));
    const last = Math.min(...done);
    const seqs = cards.filter((_, i) => done[i] === last).map((c) => c.seq);
    const owners = new Set(cards.filter((c) => seqs.includes(c.seq)).map((c) => c.ownerId));
    ok = JSON.stringify(seqs) === JSON.stringify(cards.filter((c) => c.won).map((c) => c.seq)) && published.length === owners.size && published.every((w) => !w.userId || owners.has(w.userId));
    detail = `Repetimos el orden de las 75 bolas: la bola ${last + 1} completa ${seqs.length > 1 ? `las tarjetas ${seqs.join(" y ")}` : `la tarjeta ${seqs[0]}`}, igual que en vivo.`;
    extra.bingo = { balls, lastBall: last, cards, winningSeqs: seqs, players: new Map(data.players.map((p: any) => [p.userId, p])) };
  } else {
    const participants = data.participants as Participant[];
    const result = generateShowFor(f.showVersion, { digest, ticketCount: participants.length, winnersCount: raffle.winnersCount, games: raffle.games as GameType[], finale: raffle.finale as GameType | null });
    const mine = result.winners.map((i) => participants[i].number);
    ok = JSON.stringify(mine) === JSON.stringify(published.map((w) => w.ticketNumber));
    detail = `Repetimos el sorteo completo y vuelve a ganar ${mine.length > 1 ? `la misma lista: ${mine.map((n) => `#${n}`).join(", ")}` : `el ticket #${mine[0]}`}.`;
    extra.show = { result, participants };
  }
  add({ id: "result", ok, title: published.length > 1 ? "Los ganadores son los mismos" : "El ganador es el mismo", detail });

  return { ok: checks.every((c) => c.ok !== false), checks, ...extra };
}
