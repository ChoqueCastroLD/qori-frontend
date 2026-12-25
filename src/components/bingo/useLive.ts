// The live game, straight from the server, from the lobby to the party. The
// server only tells the balls that are already out, so the page asks again
// right when the next one is due.
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api";
import { live } from "../../lib/live";
import { serverNow, syncClock } from "../../lib/time";
import { scaleFor, type Pulse } from "./clock";
import { useBeat, type Frame } from "./engine";
import { useMoments } from "./moments";
import { themeOf, yearOf } from "../hall/theme";
import { ballOf, perLetter, type MyWin, type Room } from "./types";
import { useGuess, type GuessState } from "./useGuess";

interface Reply {
  status: "waiting" | "drawing" | "finished"; serverNow: number; drawnBalls: number[]; nextBallInMs: number; /** When the last ball came out; before the first, when the game started. */ lastBallAt?: number;
  prize: { title: string; valueUsd: number };
  meta: { intervalSec: number; closesAt: string | null; raffleStatus: string; blocked: boolean; ticketPrice: number; totalCards: number; soldCards: number };
  participants: Frame["players"]; lettersDone: Frame["lettersDone"]; totalCards: number; cardsPerNumber: Record<number, number>;
  viewers: number; viewersTotal: number; winners?: Room["winners"]; guess?: GuessState | null;
  me: { userId: string; cards: Room["cards"]; win: MyWin | null } | null;
}
const visitorId = (): string => {
  try { let v = sessionStorage.getItem("qori_vid"); if (!v) { v = crypto.randomUUID().slice(0, 30); sessionStorage.setItem("qori_vid", v); } return v; } catch { return "anon"; }
};
type Clock = Pick<Pulse, "balls" | "gap" | "over"> & { lastOutAt: number; nextAt: number };

export function useLive(slug: string): { room: Room | null; state: "loading" | "missing" | "ok"; /** It had already ended when we arrived. */ late: boolean } {
  const [d, setD] = useState<Reply | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "ok">("loading");
  const [viewers, setViewers] = useState(0);
  const late = useRef<boolean | null>(null);
  const game = useRef<Clock | null>(null), lobby = useRef<{ gap: number; startsAt: number | null } | null>(null);
  const frames = useRef(new Map<number, Frame>());

  useEffect(() => {
    let timer = 0, gone = false, goodbye = 0, busy = false, again = false;
    const later = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(sync, ms); };
    const sync = async () => {
      if (busy) { again = true; return; }
      busy = true;
      const sent = Date.now(), r = await api<Reply>(`/raffles/${slug}/bingo?vid=${visitorId()}`);
      busy = false;
      if (gone) return;
      // Only our own "it doesn't exist": a proxy can also say 404 during a deploy.
      if (r.status === 404 && r.error === "not_found") return setState("missing");
      let wait = 2000;
      if (r.ok) {
        const x = r.data, gap = x.meta.intervalSec * 1000, was = game.current;
        syncClock(x.serverNow, sent);
        if (x.status === "waiting") {
          if (x.meta.raffleStatus === "CANCELLED" || x.meta.blocked) return setState("missing");
          const startsAt = ["OPEN", "DRAFT"].includes(x.meta.raffleStatus) && x.meta.closesAt ? Date.parse(x.meta.closesAt) : null, left = startsAt ? startsAt - x.serverNow : 0;
          lobby.current = { gap, startsAt };
          late.current = false;
          wait = left > 30_000 ? 8000 : 1500;
        } else {
          const over = x.status === "finished", nextAt = x.serverNow + x.nextBallInMs;
          late.current ??= over;
          const lastOutAt = x.lastBallAt ?? (!over ? nextAt - gap : was && was.balls.length < x.drawnBalls.length ? Math.min(was.nextAt, x.serverNow) : (was?.lastOutAt ?? 0));
          game.current = { balls: was && was.balls.length === x.drawnBalls.length ? was.balls : x.drawnBalls, lastOutAt, nextAt, over, gap };
          frames.current.set(x.drawnBalls.length, { players: x.participants, lettersDone: x.lettersDone });
          // Once it's over, look twice more: the prize code may take a moment.
          wait = over ? (++goodbye <= 2 ? 3000 : 0) : Math.min(9000, x.nextBallInMs + 90 + Math.random() * 200);
        }
        setD(x); setState("ok");
      }
      if (again) { again = false; wait = 300; }
      if (wait) later(wait);
    };
    void sync();
    const hub = live();
    hub.join(slug);
    const off = hub.on((e) => {
      if ("t" in e) { if (e.t === "viewers" && e.slug === slug) setViewers(e.count); else if (e.t === "raffles" && !game.current) later(Math.random() * 800); }
      // Somebody got in, or it's starting: only matters while we wait.
      else if (e.slug === slug && !game.current) later(Math.random() * ("draw" in e ? 400 : 1200));
    });
    // Back to the tab, or to the network: a phone may have been asleep for ten balls.
    const back = () => { if (!document.hidden && !(game.current?.over && goodbye > 2)) later(0); };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => { gone = true; window.clearTimeout(timer); off(); document.removeEventListener("visibilitychange", back); window.removeEventListener("online", back); };
  }, [slug]);

  const read = (): Pulse | null => {
    const g = game.current, w = lobby.current, t = serverNow();
    if (g) return { stage: "playing", balls: g.balls, since: t - g.lastOutAt, scale: scaleFor(g.gap), gap: g.gap, left: g.over ? Infinity : g.nextAt - t, over: g.over, speed: 1 };
    return w && { stage: "lobby", balls: [], since: 0, scale: scaleFor(w.gap), gap: w.gap, left: w.startsAt ? Math.max(0, w.startsAt - t) : Infinity, over: false, speed: 1 };
  };
  const now = useBeat(read, {
    endLine: () => (d?.me?.win ? "you" : (d?.winners?.length ?? 0) > 1 ? "tie" : "single"),
    share: (n) => (d?.cardsPerNumber[n] ?? 0) / Math.max(1, d?.totalCards ?? 1),
    closest: () => 25 - (frames.current.get((game.current?.balls.length ?? 0) - 1)?.players[0]?.marks ?? 1),
  });

  const waiting = !d || d.status === "waiting", k = (() => { let k = now?.official ?? 0; while (k > 0 && !frames.current.has(k)) k--; return k; })();
  const f = useMemo<Frame>(() => (waiting ? null : frames.current.get(k)) ?? { players: d?.participants ?? [], lettersDone: d?.lettersDone ?? perLetter() }, [waiting, k, waiting ? d : null]);
  const winners = useMemo(() => (now?.finished ? (d?.winners ?? []) : []), [now?.finished, d?.winners?.length]);
  const players = useMemo(() => { const ids = new Set(winners.map((w) => w.userId)); return ids.size ? f.players.map((p) => ({ ...p, won: ids.has(p.userId) })) : f.players; }, [f, winners]);
  const balls = useMemo(() => d?.drawnBalls.slice(0, now?.official ?? 0) ?? [], [d?.drawnBalls.length, now?.official]);
  const meId = d?.me?.userId ?? null;
  const moments = useMoments({ key: slug, balls, scene: d && now ? { players: f.players, meId } : null, had: d?.cardsPerNumber ?? {}, lobby: waiting, winners, totalCards: d?.totalCards ?? 0, now: () => new Date(serverNow()).toISOString() });
  const guess = useGuess({ slug, pulse: read, now, start: d?.guess, meId });

  if (!d || !now) return { room: null, state, late: !!late.current };
  return {
    state, late: !!late.current,
    room: {
      mode: "live", slug, status: waiting ? "lobby" : now.finished ? "finished" : "drawing", title: d.prize.title, prizeUsd: d.prize.valueUsd, theme: themeOf(d.prize.title, d.meta.closesAt), year: yearOf(d.prize.title, d.meta.closesAt), pulse: () => read()!,
      lobby: waiting ? { closesAt: d.meta.closesAt, open: ["OPEN", "DRAFT"].includes(d.meta.raffleStatus), free: d.meta.ticketPrice === 0, sold: d.meta.soldCards, total: d.meta.totalCards } : null,
      balls, ball: now.phase && now.out ? ballOf(d.drawnBalls[now.out - 1]) : null, phase: now.phase,
      intervalSec: d.meta.intervalSec, secondsLeft: () => { const left = read()?.left ?? 0; return Number.isFinite(left) ? Math.max(0, left / 1000) : 0; },
      players, lettersDone: f.lettersDone, totalCards: d.totalCards, cardsPerNumber: d.cardsPerNumber, meId, cards: d.me?.cards ?? [],
      win: now.finished ? (d.me?.win ?? null) : null, winners, viewers: now.finished ? d.viewersTotal : Math.max(viewers, d.viewers), moments, guess,
    },
  };
}
