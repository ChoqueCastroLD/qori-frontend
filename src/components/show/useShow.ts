// The show of a raffle, live or played back, as plain facts: which stage, who's
// still in, what just happened. It draws nothing.
import { useEffect, useMemo, useRef, useState } from "react";
import { api, refreshMe, type Me } from "../../lib/api";
import type { Show, ShowStage } from "../../lib/fair/show";
import { live } from "../../lib/live";
import { syncClock } from "../../lib/time";
import { hush, mood } from "../hall/sound/desk";
import { themeOf, yearOf } from "../hall/theme";
import type { Theme } from "../hall/types";
import type { Instant } from "./arena/types";
import { WARM_UP_MS } from "./demo";
import { tell, toldBy, type Fact } from "./facts";
import { Playhead } from "./playhead";
import type { Participant } from "./shared";
import { playCue } from "./sounds";
import { positionAt, timelineOf, type Cue, type Timeline } from "./timeline";

export interface ShowData { raffle: { slug: string; title: string; winnersCount: number; ticketPrice: number; prizeValue: number; image: string | null }; show: Show; participants: Participant[]; startsAt: string; serverNow: number; }
/** The party goes on for a while after the last ticket falls; a replay starts with everybody warming up. */
export const PARTY_MS = 45_000, WARM_MS = 3200;

/** The show, asked for until it arrives: everybody asks in the same second, and the raffle says it's being drawn a
 * moment before its show is written. `problem`: it's taking long, and whether it's the show or the connection. */
export function useShowData(slug: string): { data: ShowData | null; problem: "" | "none" | "network"; retry: () => void } {
  const [data, setData] = useState<ShowData | null>(null), [problem, setProblem] = useState<"" | "none" | "network">(""), [round, setRound] = useState(0);
  useEffect(() => {
    let gone = false, timer = 0, misses = 0;
    const ask = async () => {
      const sent = Date.now(), r = await api<ShowData>(`/raffles/${slug}/show`);
      if (gone) return;
      if (r.ok) { syncClock(r.data.serverNow, sent); return setData(r.data); }
      if (++misses > 2) setProblem(r.status === 404 ? "none" : "network");
      timer = window.setTimeout(ask, Math.min(8000, 500 * 2 ** misses) * (0.8 + Math.random() * 0.4));
    };
    setProblem("");
    void ask();
    return () => { gone = true; window.clearTimeout(timer); };
  }, [slug, round]);
  return { data, problem, retry: () => setRound((n) => n + 1) };
}

/** Controls of a replay. */
export interface ShowTape { playing: boolean; speed: number; /** Ms, of `length`. */ at: number; length: number; toggle: () => void; seek: (ms: number) => void; setSpeed: (x: number) => void; }
export interface ShowRoom {
  slug: string; title: string; image: string | null; prizeUsd: number; paid: boolean; theme: Theme; year: number;
  mode: "live" | "replay" | "demo"; status: "waiting" | "playing" | "finished";
  /** Seconds until the first frame, right now. */
  startsIn: () => number;
  stages: ShowStage[]; timeline: Timeline; stage: number;
  /** Between two stages: the one that comes next. */
  next: ShowStage | null;
  participants: Participant[];
  /** Everybody who has fallen, in order, and how many are left. */
  fallen: number[]; out: ReadonlySet<number>; left: number;
  mine: ReadonlySet<number>; alive: number[];
  /** Empty until the end. */
  winners: number[];
  /** Who wins, known since the start: only for the arena, that never hints at it. */
  results: number[];
  facts: Fact[];
  viewers: number;
  /** The clock, for whatever moves on every frame. */
  read: () => Instant;
  /** The moment of the original show on screen (ms), to replay its chat in time. */
  playedAt: () => number;
  tape?: ShowTape;
  /** Watch it again, from the start or from the final. Only once it's over. */
  again?: (final?: boolean) => void;
}

/** `demo`: an invented raffle that starts from its waiting room. Nothing about it is asked or told to the server. */
export function useShow(d: ShowData, me: Pick<Me, "id"> | null | undefined, demo = false): ShowRoom {
  const { raffle, participants } = d, stages = d.show.stages as ShowStage[], startsAt = Date.parse(d.startsAt);
  const tl = useMemo(() => timelineOf(stages), [stages]);
  const head = useMemo(() => { const h = new Playhead(startsAt, tl.ms + PARTY_MS, -(demo ? WARM_UP_MS : WARM_MS)); h.goLive(); if (demo || h.now() > tl.ms + 1500) h.seek(h.first); return h; }, [d, tl]);
  const [at, setAt] = useState(() => ({ ms: head.now(), ...positionAt(tl, head.now()) })), [, redraw] = useState(0), [viewers, setViewers] = useState(0);
  const wasLive = useRef(head.live);

  // Every sound of the show, on one clock.
  const cues = useMemo(() => [...[-3000, -2000, -1000].map((t): Cue => ({ t, s: "tick" })), ...stages.flatMap((s, i) => [...(i ? [{ t: tl.stages[i].start - 900, s: s.isFinale ? "riser" : "whoosh" } as Cue] : []), ...tl.stages[i].cues.map((c) => ({ ...c, t: c.t + tl.stages[i].start }))])].sort((a, b) => a.t - b.t), [stages, tl]);
  const cued = useRef(at.ms);
  useEffect(() => {
    const tick = () => {
      const ms = head.now(), p = positionAt(tl, Math.min(ms, tl.ms)), ahead = ms + 130 * head.speed;
      setAt((w) => (w.stage === p.stage && w.step === p.step && Math.floor(w.ms / 250) === Math.floor(ms / 250) && w.ms < tl.ms === ms < tl.ms ? w : { ms, ...p }));
      if (head.live || head.playing) {
        // Slightly ahead, so they land exactly on time.
        if (ahead > cued.current && ahead - cued.current < 1500 && head.speed <= 2) for (const c of cues) if (c.t > cued.current && c.t <= ahead) playCue(c.s, (c.t - ms) / 1000 / head.speed);
        cued.current = ahead;
      }
      if (ms >= tl.ms + PARTY_MS && head.playing) { head.pause(); redraw((n) => n + 1); }
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [head, tl, cues]);
  const over = at.ms >= tl.ms;
  // The server counts the prize once the result screen is up, a bit later.
  useEffect(() => { if (!over || !wasLive.current) return; const id = window.setTimeout(refreshMe, 2500 + Math.random() * 1500); return () => window.clearTimeout(id); }, [over]);
  // The end is to be enjoyed, not fast-forwarded.
  useEffect(() => { if (over && head.speed !== 1) { head.setSpeed(1); redraw((n) => n + 1); } }, [over]);
  // The band: calm while people arrive, a heartbeat in the final, a party at the end.
  const tune = !head.live && !head.playing ? null : at.ms < 0 ? "lobby" : over ? "party" : stages[at.stage]?.isFinale ? "tense" : "play";
  useEffect(() => mood(tune), [tune]);
  useEffect(() => hush, []);
  useEffect(() => { if (demo) return; const hub = live(); hub.join(raffle.slug); return hub.on((e) => { if ("t" in e && e.t === "viewers" && e.slug === raffle.slug) setViewers(e.count); }); }, [raffle.slug]);

  const fallen = useMemo(() => stages.flatMap((s, i) => (over || i < at.stage ? s.eliminated : i === at.stage ? s.eliminated.slice(0, at.step) : [])), [stages, at.stage, at.step, over]);
  const out = useMemo(() => new Set(fallen), [fallen]);
  const mine = useMemo(() => new Set(participants.flatMap((p, i) => (me && p.ownerId === me.id ? [i] : []))), [participants, me?.id]);
  const alive = useMemo(() => [...mine].filter((i) => !out.has(i)), [mine, out]);
  // Written once; what has been told so far is the start of it, and the same list until there's something new.
  const story = useMemo(() => tell({ stages, timeline: tl, participants, mine, winners: d.show.winners, startsAt }), [stages, tl, participants, mine]), told = toldBy(story, at.ms), facts = useMemo(() => story.slice(0, told), [story, told]);
  const here = tl.stages[at.stage], act = (fn: () => void) => { fn(); cued.current = head.now(); redraw((n) => n + 1); };
  return {
    slug: raffle.slug, title: raffle.title, image: raffle.image, prizeUsd: raffle.prizeValue / 100, paid: raffle.ticketPrice > 0, theme: themeOf(raffle.title, startsAt), year: yearOf(raffle.title, startsAt),
    mode: demo ? "demo" : head.live ? "live" : "replay", status: at.ms < 0 ? "waiting" : over ? "finished" : "playing",
    startsIn: () => Math.max(0, -head.now() / 1000),
    stages, timeline: tl, stage: at.stage, next: !over && at.at >= here.ms ? (stages[at.stage + 1] ?? null) : null,
    participants, fallen, out, left: participants.length - fallen.length, mine, alive, winners: over ? d.show.winners : [], results: d.show.winners, facts, viewers,
    read: () => { const ms = head.now(), p = positionAt(tl, Math.min(ms, tl.ms)); return { stage: p.stage, at: ms < tl.ms ? p.at : here.ms, over: ms - tl.ms, speed: head.live ? 1 : head.playing ? head.speed : 0 }; },
    playedAt: () => startsAt + head.now(),
    again: over ? (final) => act(() => { head.seek(final ? tl.stages.at(-1)!.start : head.first); head.play(); }) : undefined,
    tape: head.live ? undefined : {
      playing: head.playing && !over, speed: head.speed, at: Math.max(0, Math.min(tl.ms, at.ms)), length: tl.ms,
      toggle: () => act(() => { if (over) { head.seek(head.first); head.play(); } else if (head.playing) head.pause(); else head.play(); }),
      seek: (ms) => act(() => { const on = head.playing; head.pause(); head.seek(ms); if (on || ms >= tl.ms) head.play(); }),
      setSpeed: (x) => act(() => head.setSpeed(x)),
    },
  };
}
