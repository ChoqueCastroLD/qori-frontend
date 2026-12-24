// The live game, straight from the server. The server only tells the balls that
// are already out, so the page asks again right when the next one is due.
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { live } from "../../lib/live";
import { serverNow, syncClock } from "../../lib/time";
import { scaleFor, useBeat, type Beat, type Frame } from "./engine";
import { ballOf, type MyWin, type Room } from "./types";

interface Reply {
  status: "waiting" | "drawing" | "finished"; serverNow: number; drawnBalls: number[]; nextBallInMs: number;
  prize: { title: string; valueUsd: number }; meta: { intervalSec: number };
  participants: Frame["players"]; lettersDone: Frame["lettersDone"]; totalCards: number; cardsPerNumber: Record<number, number>;
  viewers: number; viewersTotal: number; winners?: Room["winners"];
  me: { userId: string; cards: Room["cards"]; win: MyWin | null } | null;
}
const visitorId = (): string => {
  try { let v = sessionStorage.getItem("qori_vid"); if (!v) { v = crypto.randomUUID().slice(0, 30); sessionStorage.setItem("qori_vid", v); } return v; } catch { return "anon"; }
};

export function useLive(slug: string): { room: Room | null; state: "loading" | "waiting" | "missing" | "ok"; /** It had already ended when we arrived. */ late: boolean } {
  const [d, setD] = useState<Reply | null>(null);
  const [state, setState] = useState<"loading" | "waiting" | "missing" | "ok">("loading");
  const [viewers, setViewers] = useState(0);
  const late = useRef<boolean | null>(null);
  const game = useRef<{ balls: number[]; lastOutAt: number; nextAt: number; over: boolean; gap: number } | null>(null);
  const frames = useRef(new Map<number, Frame>());

  useEffect(() => {
    let timer = 0, gone = false, goodbye = 0;
    const sync = async () => {
      const sent = Date.now(), r = await api<Reply>(`/raffles/${slug}/bingo?vid=${visitorId()}`);
      if (gone) return;
      // Only our own "it doesn't exist": a proxy can also say 404 during a deploy.
      if (r.status === 404 && r.error === "not_found") return setState("missing");
      let wait = 2000;
      if (r.ok) {
        const x = r.data, gap = x.meta.intervalSec * 1000, was = game.current;
        syncClock(x.serverNow, sent);
        if (x.status === "waiting") { setState("waiting"); wait = 2500; }
        else {
          const over = x.status === "finished", nextAt = x.serverNow + x.nextBallInMs;
          late.current ??= over;
          // The winning ball has no "next" to count back from: it came out when
          // the one we were waiting for was due.
          const lastOutAt = !over ? nextAt - gap : was && was.balls.length < x.drawnBalls.length ? Math.min(was.nextAt, x.serverNow) : (was?.lastOutAt ?? 0);
          game.current = { balls: x.drawnBalls, lastOutAt, nextAt, over, gap };
          frames.current.set(x.drawnBalls.length, { players: x.participants, lettersDone: x.lettersDone });
          setD(x); setState("ok");
          // Once it's over, look twice more: the prize code may take a moment.
          wait = over ? (++goodbye <= 2 ? 3000 : 0) : Math.min(9000, x.nextBallInMs + 90 + Math.random() * 200);
        }
      }
      if (wait) timer = window.setTimeout(sync, wait);
    };
    void sync();
    const hub = live();
    hub.join(slug);
    const off = hub.on((e) => { if ("t" in e && e.t === "viewers" && e.slug === slug) setViewers(e.count); });
    return () => { gone = true; window.clearTimeout(timer); off(); };
  }, [slug]);

  const read = (): Beat | null => { const g = game.current; return g ? { balls: g.balls, since: serverNow() - g.lastOutAt, scale: scaleFor(g.gap), over: g.over } : null; };
  const { now, subscribe } = useBeat(read, () => (d?.me?.win ? "you" : (d?.winners?.length ?? 0) > 1 ? "tie" : "single"));

  if (!d || !now) return { room: null, state, late: !!late.current };
  let k = now.official;
  while (k > 0 && !frames.current.has(k)) k--;
  const f = frames.current.get(k) ?? { players: d.participants, lettersDone: d.lettersDone };
  const winners = now.finished ? (d.winners ?? []) : [], ids = new Set(winners.map((w) => w.userId));
  return {
    state, late: !!late.current,
    room: {
      mode: "live", slug, status: now.finished ? "finished" : "drawing", title: d.prize.title, prizeUsd: d.prize.valueUsd,
      balls: d.drawnBalls.slice(0, now.official), ball: now.phase && now.out ? ballOf(d.drawnBalls[now.out - 1]) : null, phase: now.phase,
      intervalSec: d.meta.intervalSec, secondsLeft: () => Math.max(0, ((game.current?.nextAt ?? 0) - serverNow()) / 1000),
      players: ids.size ? f.players.map((p) => ({ ...p, won: ids.has(p.userId) })) : f.players, lettersDone: f.lettersDone,
      totalCards: d.totalCards, cardsPerNumber: d.cardsPerNumber, meId: d.me?.userId ?? null, cards: d.me?.cards ?? [],
      win: now.finished ? (d.me?.win ?? null) : null, winners, viewers: now.finished ? d.viewersTotal : Math.max(viewers, d.viewers), subscribe,
    },
  };
}
